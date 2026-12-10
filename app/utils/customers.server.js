// Data for the Customers page (/app/customers): signed-in shoppers who have a wishlist.
// The list comes from the app database (only customers with a wishlist), so paging,
// sorting and the shopper-group filter work without walking every Shopify customer.
// Names and emails are read from Shopify only for the 25 rows on screen.
import { GET_CUSTOMERS_BY_IDS, SEARCH_CUSTOMERS } from "../graphQl/query";
import { SEGMENTS, segmentWishlists } from "./segments";

export const PAGE_SIZE = 25;
const OWNER_LIMIT = 5000, EVENT_LIMIT = 20000, DAY = 86400000;
export const CUSTOMER_GROUPS = [
  { key: "all", label: "All" },
  { key: "high-intent", label: "Ready to buy", hint: "3+ saved items, or a saved item added to cart" },
  { key: "without-purchase", label: "Saved, not bought", hint: "Has saved items and no purchase in 90 days" },
  { key: "recent", label: "Active this week", hint: "Wishlist activity in the last 7 days" },
  { key: "repeat", label: "Came back", hint: "Active on 2 or more days" },
  { key: "vip", label: "VIP", hint: "3 or more paid purchases in 90 days" },
];
const SORTS = new Set(["saved", "bought", "recent"]);
const rawId = value => String(value || "").replace("gid://shopify/Customer/", "");

function readParams(params) {
  const group = params.get("group") || "all";
  const sort = params.get("sort") || "saved";
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.get("page") || "1", 10) || 1));
  const search = (params.get("search") || "").trim().slice(0, 100);
  const customer = (params.get("customer") || "").trim();
  if (group !== "all" && !SEGMENTS.includes(group)) throw new Response("Unknown customer group", { status: 400 });
  if (!SORTS.has(sort)) throw new Response("Unknown sort", { status: 400 });
  if (customer && !/^\d{1,20}$/.test(customer)) throw new Response("Invalid customer", { status: 400 });
  return { group, sort, page, search, customer };
}

async function graphql(admin, query, variables) {
  const response = await admin.graphql(query, { variables });
  const json = await response.json();
  if (json.errors?.length) throw new Error("Shopify customer lookup failed");
  return json.data;
}

// Shopify search by name/email (or an exact customer ID) -> customer IDs.
async function searchIds(admin, search) {
  if (/^\d{1,20}$/.test(search)) return new Set([search]);
  const data = await graphql(admin, SEARCH_CUSTOMERS, { first: 50, query: search });
  return new Set((data?.customers?.edges || []).map(edge => rawId(edge.node.id)));
}

async function contactsFor(admin, ids) {
  if (!ids.length) return {};
  const data = await graphql(admin, GET_CUSTOMERS_BY_IDS, { ids: ids.map(id => `gid://shopify/Customer/${id}`) });
  const contacts = {};
  for (const node of data?.nodes || []) {
    if (!node?.id) continue;
    contacts[rawId(node.id)] = { name: `${node.firstName || ""} ${node.lastName || ""}`.trim() || null, email: node.defaultEmailAddress?.emailAddress || null };
  }
  return contacts;
}

// Saved items that were bought after they were saved (same wishlist and variant). The admin
// shows these under Bought, not Saved; the shopper's own wishlist on the store keeps them.
export function boughtAfterSaving(items, purchases) {
  const lastBought = new Map();
  for (const row of purchases) {
    if (!row?.wishlistId || !row?.variantId) continue;
    const key = `${row.wishlistId}:${row.variantId}`, time = new Date(row.createdAt).getTime();
    if (!(lastBought.get(key) >= time)) lastBought.set(key, time);
  }
  return new Set(items.filter(item => lastBought.get(`${item.wishlistId}:${item.variantId}`) >= new Date(item.createdAt).getTime()).map(item => `${item.wishlistId}:${item.variantId}`));
}

export async function loadCustomers(db, admin, shop, params, { groupsEnabled = true, now = new Date() } = {}) {
  const query = readParams(params);
  const [owners, events, bought] = await Promise.all([
    db.wishlist.findMany({ where: { shop, customerId: { not: null } }, orderBy: { id: "asc" }, take: OWNER_LIMIT + 1, select: { id: true, customerId: true, updatedAt: true, _count: { select: { items: true } } } }),
    db.analytics.findMany({ where: { shop, wishlist: { customerId: { not: null } }, createdAt: { gte: new Date(now.getTime() - 90 * DAY), lte: now } }, orderBy: { createdAt: "desc" }, take: EVENT_LIMIT + 1, select: { wishlistId: true, eventType: true, createdAt: true, netRevenue: true } }),
    db.analytics.groupBy({ by: ["wishlistId"], where: { shop, eventType: "PURCHASE", wishlist: { customerId: { not: null } } }, _count: { _all: true } }),
  ]);
  // Saved items already bought leave the Saved count (see boughtAfterSaving).
  const purchaseRows = await db.analytics.findMany({ where: { shop, eventType: "PURCHASE", wishlist: { customerId: { not: null } } }, orderBy: { createdAt: "desc" }, take: EVENT_LIMIT, select: { wishlistId: true, variantId: true, createdAt: true } });
  const buyerIds = [...new Set(purchaseRows.map(row => row.wishlistId).filter(Boolean))];
  const boughtItems = buyerIds.length ? boughtAfterSaving(await db.wishlistItem.findMany({ where: { wishlistId: { in: buyerIds }, variantId: { in: [...new Set(purchaseRows.map(row => row.variantId).filter(Boolean))] } }, select: { wishlistId: true, variantId: true, createdAt: true } }), purchaseRows) : new Set();
  const boughtSaved = new Map();
  for (const key of boughtItems) { const id = key.slice(0, key.indexOf(":")); boughtSaved.set(id, (boughtSaved.get(id) || 0) + 1); }
  const truncated = owners.length > OWNER_LIMIT || events.length > EVENT_LIMIT;
  const ownerRows = owners.slice(0, OWNER_LIMIT).map(row => boughtSaved.has(row.id) ? { ...row, _count: { ...row._count, items: Math.max(0, row._count.items - boughtSaved.get(row.id)) } } : row);
  const eventRows = events.slice(0, EVENT_LIMIT);
  const lastActive = new Map(), boughtBy = new Map(bought.map(row => [row.wishlistId, row._count._all]));
  for (const event of eventRows) if (!lastActive.has(event.wishlistId)) lastActive.set(event.wishlistId, new Date(event.createdAt).toISOString());
  const updated = new Map(ownerRows.map(row => [row.id, row.updatedAt]));

  const all = segmentWishlists(ownerRows, eventRows, now).map(row => ({
    customerId: rawId(row.customerId),
    saved: row.saved,
    bought: boughtBy.get(row.wishlistId) || 0,
    carts: row.carts,
    paidEvents: row.paidEvents,
    activeDays: row.activeDays,
    groups: row.segments,
    lastActive: lastActive.get(row.wishlistId) || (updated.get(row.wishlistId) ? new Date(updated.get(row.wishlistId)).toISOString() : null),
  })).filter(row => /^\d+$/.test(row.customerId));

  const counts = Object.fromEntries(CUSTOMER_GROUPS.map(({ key }) => [key, key === "all" ? all.length : all.filter(row => row.groups.includes(key)).length]));
  const totals = { customers: all.length, saved: all.reduce((sum, row) => sum + row.saved, 0), buyers: all.filter(row => row.bought > 0).length, readyToBuy: counts["high-intent"] };

  let searchError = false, matches = null;
  if (query.search) {
    try { matches = await searchIds(admin, query.search); } catch { searchError = true; matches = new Set(); }
  }
  const group = groupsEnabled ? query.group : "all";
  const filtered = all
    .filter(row => group === "all" || row.groups.includes(group))
    .filter(row => !matches || matches.has(row.customerId))
    .sort((a, b) => query.sort === "bought" ? b.bought - a.bought || b.saved - a.saved
      : query.sort === "recent" ? String(b.lastActive || "").localeCompare(String(a.lastActive || "")) || b.saved - a.saved
        : b.saved - a.saved || b.bought - a.bought);

  if (params.has("download")) {
    if (truncated) throw new Response("This store has more wishlists than one export can read. Narrow the group or try again later.", { status: 409 });
    return { download: [["Shopify customer ID", "Saved items", "Bought from wishlist (all time)", "Cart events (90 days)", "Paid purchases (90 days)", "Active days (90 days)", "Last activity (UTC)", "Groups"], ...filtered.map(row => [row.customerId, row.saved, row.bought, row.carts, row.paidEvents, row.activeDays, row.lastActive || "", row.groups.join("; ")])] };
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)), page = Math.min(query.page, pages);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  let contacts = {}, contactsUnavailable = false;
  try { contacts = await contactsFor(admin, [...new Set([...rows.map(row => row.customerId), ...(query.customer ? [query.customer] : [])])]); } catch { contactsUnavailable = true; }

  return {
    ...query, group, page, pages, total: filtered.length, truncated, searchError, contactsUnavailable, groupsEnabled,
    totals, counts, groups: groupsEnabled ? CUSTOMER_GROUPS : [],
    rows: rows.map(row => ({ ...row, ...(contacts[row.customerId] || {}) })),
    detail: query.customer ? await customerDetail(db, admin, shop, query.customer, contacts[query.customer], all.find(row => row.customerId === query.customer)) : null,
  };
}

// One customer's saved items and wishlist purchases (opened from the list).
async function customerDetail(db, admin, shop, customerId, contact, summary) {
  const wishlist = await db.wishlist.findFirst({ where: { shop, customerId: { in: [customerId, `gid://shopify/Customer/${customerId}`] } }, select: { id: true } });
  if (!wishlist) return { customerId, missing: true, items: [], purchases: [] };
  const [items, purchases] = await Promise.all([
    db.wishlistItem.findMany({ where: { wishlistId: wishlist.id }, orderBy: { createdAt: "desc" }, take: 100, select: { variantId: true, variantItem: true, createdAt: true } }),
    db.analytics.findMany({ where: { shop, wishlistId: wishlist.id, eventType: "PURCHASE" }, orderBy: { createdAt: "desc" }, take: 100, select: { variantId: true, createdAt: true, netRevenue: true, currency: true } }),
  ]);
  const snapshot = new Map(items.map(item => [item.variantId, item.variantItem || {}]));
  // An item bought after it was saved shows under Bought only.
  const stillSaved = items.filter(item => !purchases.some(row => row.variantId === item.variantId && new Date(row.createdAt).getTime() >= new Date(item.createdAt).getTime()));
  const product = (variantId, item = snapshot.get(variantId) || {}) => ({
    title: typeof item.product_title === "string" ? item.product_title : typeof item.title === "string" ? item.title : null,
    variant: item.variant_title && item.variant_title !== "Default Title" ? String(item.variant_title) : null,
    image: [item.product_image, item.featured_image, item.image].find(value => typeof value === "string") || null,
    price: Number.isFinite(Number(item.price)) && item.price !== null && item.price !== "" ? Number(item.price) / 100 : null,
  });
  // Current prices from Shopify for the saved items (snapshot price is the fallback).
  const live = {};
  try {
    const data = await graphql(admin, "#graphql\n query wishlistVariantPrices($ids: [ID!]!) { shop { currencyCode } nodes(ids: $ids) { ... on ProductVariant { id price } } }", { ids: items.map(item => `gid://shopify/ProductVariant/${item.variantId}`) });
    for (const node of data?.nodes || []) if (node?.id) live[node.id.split("/").pop()] = Number(node.price);
    live.currency = data?.shop?.currencyCode || null;
  } catch { /* snapshot prices stay */ }
  return {
    customerId, name: contact?.name || null, email: contact?.email || null, summary: summary || null, currency: live.currency || null,
    items: stillSaved.map(item => ({ variantId: item.variantId, savedAt: new Date(item.createdAt).toISOString(), ...product(item.variantId), ...(Number.isFinite(live[item.variantId]) ? { price: live[item.variantId] } : {}) })),
    purchases: purchases.map(row => ({ variantId: row.variantId, at: new Date(row.createdAt).toISOString(), amount: row.netRevenue == null ? null : String(row.netRevenue), currency: row.currency || null, ...product(row.variantId) })),
  };
}
