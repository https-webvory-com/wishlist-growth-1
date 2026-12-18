/* global BigInt */
import { summarizeCohorts, cohortRows } from "./cohorts.js";
import { storeViews, storeViewsByDay, variantViews, variantViewsKeptFrom, viewDayRange, utcDay } from "./product-views.js";
export function reportWindow(params, now = new Date()) {
  const raw = params.get("days") || "30";
  if (!/^(7|30|90|365)$/.test(raw)) throw new Response("Choose 7, 30, 90 or 365 days", { status: 400 });
  const asOf = params.get("asOf");
  const end = asOf ? new Date(asOf) : now;
  if (!Number.isFinite(end.getTime()) || end > now || end.getTime() < now.getTime() - 366 * 86400000) throw new Response("Invalid reporting end date.", { status: 400 });
  return { days: Number(raw), from: new Date(end.getTime() - Number(raw) * 86400000), to: end };
}

export function csv(rows) {
  return "\uFEFF" + rows.map(row => row.map(value => {
    const text = String(value ?? "");
    // Prevent spreadsheet formula execution, including whitespace-prefixed formulas.
    const safe = /^[\s]*[=+\-@]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}

function amount(value) {
  const [whole, fraction = ""] = String(value ?? "0").split(".");
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, "0").slice(0, 6));
}
function decimal(value) { return `${value / 1000000n}.${String(value % 1000000n).padStart(6, "0")}`; }
function rate(n, d) { return d ? Math.round(n / d * 10000) / 100 : 0; }

// `events` are grouped per product/variant. Customer rows come from `customerEvents`, grouped
// per wishlist; without it they are derived from `events` (older callers and tests). Headline
// totals come from `eventTotals` (grouped by event type) when given, because `events` may cover
// only the most active variants of a large catalog.
export function summarizeReports(events, stock, days, customerEvents = null, eventTotals = null) {
  const totals = { VIEW: 0, ADD: 0, REMOVE: 0, ADD_TO_CART: 0, PURCHASE: 0 };
  const products = new Map();
  const customers = new Map();
  const optionDemand = new Map();
  let unclassifiedDemand = 0;
  for (const row of stock) {
    const options = Array.isArray(row.options) ? row.options.filter(option => typeof option.name === "string" && typeof option.value === "string" && !(option.name === "Title" && option.value === "Default Title")) : [];
    if (!options.length) unclassifiedDemand += row.count;
    const distinct = new Set();
    for (const option of options) {
      const key = JSON.stringify([option.name, option.value]);
      if (distinct.has(key)) continue;
      distinct.add(key);
      const demand = optionDemand.get(key) || { option: option.name, value: option.value, saved: 0, outOfStock: 0, variants: new Set() };
      demand.saved += row.count; if (row.inventory !== null && row.inventory <= 0) demand.outOfStock += row.count; demand.variants.add(row.variantId);
      optionDemand.set(key, demand);
    }
  }
  for (const event of events) {
    const count = event._count._all;
    if (!eventTotals && Object.hasOwn(totals, event.eventType)) totals[event.eventType] += count;
    const key = event.variantId;
    const product = products.get(key) || { productId: event.productId, variantId: key, views: 0, adds: 0, carts: 0, purchases: 0, unreconciled: 0, revenue: new Map(), netRevenue: new Map(), refunds: new Map() };
    const field = { VIEW: "views", ADD: "adds", ADD_TO_CART: "carts", PURCHASE: "purchases" }[event.eventType];
    if (field) product[field] += count;
    const unknown = event.eventType === "PURCHASE" ? count - (event.currency ? event._count.netRevenue || 0 : 0) : 0;
    product.unreconciled += unknown;
    if (event.eventType === "PURCHASE" && event.currency && event._sum.revenue != null) product.revenue.set(event.currency, (product.revenue.get(event.currency) || 0n) + amount(event._sum.revenue));
    for (const [source, target] of [["netRevenue", "netRevenue"], ["refundedRevenue", "refunds"]]) if (event.eventType === "PURCHASE" && event.currency && event._sum[source] != null) product[target].set(event.currency, (product[target].get(event.currency) || 0n) + amount(event._sum[source]));
    products.set(key, product);
  }
  for (const row of eventTotals || []) if (Object.hasOwn(totals, row.eventType)) totals[row.eventType] += row._count._all;
  for (const event of customerEvents || events) {
    if (!event.wishlistId) continue;
    const count = event._count._all;
    const field = { ADD: "adds", ADD_TO_CART: "carts", PURCHASE: "purchases" }[event.eventType];
    const unknown = event.eventType === "PURCHASE" ? count - (event.currency ? event._count.netRevenue || 0 : 0) : 0;
    const customer = customers.get(event.wishlistId) || { wishlistId: event.wishlistId, adds: 0, purchases: 0, carts: 0, unreconciled: 0, revenue: new Map(), netRevenue: new Map(), refunds: new Map() };
    customer.unreconciled += unknown;
    if (field) customer[field] += count;
    if (event.eventType === "PURCHASE" && event.currency && event._sum.revenue != null) customer.revenue.set(event.currency, (customer.revenue.get(event.currency) || 0n) + amount(event._sum.revenue));
    for (const [source, target] of [["netRevenue", "netRevenue"], ["refundedRevenue", "refunds"]]) if (event.eventType === "PURCHASE" && event.currency && event._sum[source] != null) customer[target].set(event.currency, (customer[target].get(event.currency) || 0n) + amount(event._sum[source]));
    customers.set(event.wishlistId, customer);
  }
  const serialize = row => {
    const totals = key => [...row[key]].sort(([a], [b]) => a.localeCompare(b)).map(([currency, value]) => ({ currency, amount: decimal(value) }));
    return { ...row, conversion: rate(row.purchases, row.adds), revenue: totals("revenue"), netRevenue: totals("netRevenue"), refunds: totals("refunds") };
  };
  return {
    totals,
    optionDemand: [...optionDemand.values()].map(row => ({ ...row, variants: row.variants.size })).sort((a, b) => a.option.localeCompare(b.option) || b.saved - a.saved || a.value.localeCompare(b.value)),
    unclassifiedDemand,
    funnel: { viewToSave: rate(totals.ADD, totals.VIEW), saveToCart: rate(totals.ADD_TO_CART, totals.ADD), saveToPurchase: rate(totals.PURCHASE, totals.ADD) },
    products: [...products.values()].map(serialize).sort((a, b) => b.adds - a.adds || a.variantId.localeCompare(b.variantId)),
    customers: [...customers.values()].map(serialize).map(row => ({ ...row, segment: row.purchases ? "Purchaser" : row.carts ? "High intent" : row.adds >= 3 ? "Multiple saved products" : "Wishlist without purchase" })).sort((a, b) => b.adds - a.adds || a.wishlistId.localeCompare(b.wishlistId)),
    inventory: stock.map(row => ({ variantId: row.variantId, productId: row.productId, title: row.title, demand: row.count, inventory: row.inventory, outOfStock: row.inventory !== null && row.inventory <= 0, dailySaveRate: Math.round((products.get(row.variantId)?.adds || 0) / days * 100) / 100, savedCoverageGap: Number.isFinite(row.inventory) ? Math.max(0, row.count - Math.max(0, row.inventory)) : null, restockReview: !Number.isFinite(row.inventory) ? "Check inventory" : row.count > 0 && row.inventory <= 0 ? "Review restocking" : row.count > row.inventory ? "Review saved demand" : "Monitor" })),
  };
}

// One stored product snapshot (name, photo, options, stock) per saved variant. Reading every
// saved item with `distinct` made Prisma load all of them, product data included, into memory
// before de-duplicating; on a large store that crashed the server. The newest item id per
// variant comes from the stock groupBy, and only those rows are read, in batches.
const SNAPSHOT_BATCH = 500;
export const STOCK_LIMIT = 5000;
// Product rows: the most-saved variants plus the most-bought ones in the period. A catalog of
// 100,000 products has far more viewed variants than a screen or a server should hold at once.
export const PRODUCT_LIMIT = 2000;
export const PURCHASED_LIMIT = 500;
const ID_BATCH = 1000;
async function topVariants(db, where, eventType, take) {
  return db.analytics.groupBy({ by: ["variantId"], where: { ...where, eventType }, _count: { variantId: true }, orderBy: [{ _count: { variantId: "desc" } }, { variantId: "asc" }], take: take + 1 });
}
async function loadSnapshots(db, shop, stockGroups) {
  const ids = [...new Set(stockGroups.map(row => row._max?.id).filter(Boolean))];
  const snapshots = [];
  for (let start = 0; start < ids.length; start += SNAPSHOT_BATCH) {
    snapshots.push(...await db.wishlistItem.findMany({ where: { id: { in: ids.slice(start, start + SNAPSHOT_BATCH) }, wishlist: { shop } }, select: { variantId: true, variantItem: true, lastInventoryCount: true } }));
  }
  return snapshots;
}

// Grouping by customer AND variant made one row per customer per product viewed: on a large
// store hundreds of thousands of rows per visit, which exhausted the server and database.
// Headline totals are counted per event type; product rows cover the most-saved and most-bought
// variants only; shopper rows come from saves, carts and orders (not views), one per wishlist.
// Product views come from the daily totals (app/utils/product-views.js); Analytics VIEW rows
// still waiting to be moved there are counted too, so totals stay right while that runs.
// The queries run one after another so one Reports visit holds one database connection.
export async function loadReports(db, shop, window, now = new Date()) {
  const where = { shop, createdAt: { gte: window.from, lte: window.to } };
  const sums = { _count: { _all: true, netRevenue: true }, _sum: { revenue: true, netRevenue: true, refundedRevenue: true } };
  const viewRange = viewDayRange(window.from, window.to);
  const eventTotals = await db.analytics.groupBy({ by: ["eventType"], where, _count: { _all: true } });
  // Views per day for the chart (every day it shows, the first one included); the headline
  // total counts the days of the period (see viewDayRange).
  const dailyViews = await storeViewsByDay(db, shop, { gte: utcDay(window.from), lte: viewRange.lte });
  let viewTotal = 0;
  for (const [day, views] of dailyViews) if (new Date(day) >= viewRange.gte) viewTotal += views;
  eventTotals.push({ eventType: "VIEW", _count: { _all: viewTotal } });
  const mostSaved = await topVariants(db, where, "ADD", PRODUCT_LIMIT);
  const mostBought = await topVariants(db, where, "PURCHASE", PURCHASED_LIMIT);
  const productsTruncated = mostSaved.length > PRODUCT_LIMIT || mostBought.length > PURCHASED_LIMIT;
  const variantIds = [...new Set([...mostSaved.slice(0, PRODUCT_LIMIT), ...mostBought.slice(0, PURCHASED_LIMIT)].map(row => row.variantId).filter(Boolean))];
  const events = [];
  for (let start = 0; start < variantIds.length; start += ID_BATCH) {
    events.push(...await db.analytics.groupBy({ by: ["eventType", "productId", "variantId", "currency"], where: { ...where, variantId: { in: variantIds.slice(start, start + ID_BATCH) } }, ...sums }));
  }
  // Every listed variant was saved or bought in the period, so its product ID is known.
  const productOf = new Map(events.map(row => [row.variantId, row.productId]));
  for (const [variantId, views] of await variantViews(db, shop, variantIds, viewRange)) {
    if (views) events.push({ eventType: "VIEW", productId: productOf.get(variantId) ?? null, variantId, currency: null, _count: { _all: views }, _sum: {} });
  }
  const viewsKeptFrom = variantViewsKeptFrom(now);
  const customerEvents = await db.analytics.groupBy({ by: ["eventType", "wishlistId", "currency"], where: { ...where, wishlistId: { not: null }, eventType: { in: ["ADD", "ADD_TO_CART", "PURCHASE"] } }, ...sums });
  // A store with a large catalog can have tens of thousands of saved variants; the restock list
  // keeps the most-saved ones (the database sorts and limits), and says so when it stops.
  const savedVariants = await db.wishlistItem.groupBy({ by: ["productId", "variantId"], where: { wishlist: { shop } }, _count: { _all: true, variantId: true }, _max: { id: true }, orderBy: [{ _count: { variantId: "desc" } }, { variantId: "asc" }], take: STOCK_LIMIT + 1 });
  const stockTruncated = savedVariants.length > STOCK_LIMIT;
  const stockGroups = savedVariants.slice(0, STOCK_LIMIT);
  // Shopper journey and the daily chart read shopper actions only. Product views carry no
  // wishlist, so they never change the journey, yet millions of them used to fill the
  // 20,000-event limit and hide both.
  const cohortEvents = await db.analytics.findMany({ where: { ...where, eventType: { in: JOURNEY_EVENTS } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 20001, select: { wishlistId: true, variantId: true, eventType: true, createdAt: true, netRevenue: true } });
  const viewsByDay = mergeCounts(dailyViews, await loadRawViewsByDay(db, shop, window));
  const snapshots = await loadSnapshots(db, shop, stockGroups);
  // Aggregate inventory across holders rather than loading every customer's saved item.
  const snapshotByVariant = new Map(snapshots.map(row => [row.variantId, row]));
  const stock = stockGroups.map(row => {
    const item = snapshotByVariant.get(row.variantId);
    // A variant can still be bought at 0 stock when Shopify does not track its inventory or
    // keeps selling when out of stock; the snapshot's `available` says so. Its stock number
    // then says nothing about selling out, so it counts as unknown, not out of stock.
    const recorded = item?.lastInventoryCount ?? null;
    const sellableAtZero = recorded !== null && recorded <= 0 && item?.variantItem?.available === true;
    return { ...row, count: row._count._all, title: item?.variantItem?.product_title || row.productId, inventory: sellableAtZero ? null : recorded, options: item?.variantItem?.options || [] };
  });
  const truncated = cohortEvents.length > 20000;
  return {
    ...summarizeReports(events, stock, window.days, customerEvents, eventTotals), days: window.days, asOf: window.to.toISOString(),
    stockTruncated, stockLimit: STOCK_LIMIT, productsTruncated, productLimit: PRODUCT_LIMIT,
    // Set when the period starts before the first day product views per variant are kept.
    productViewsFrom: window.from < viewsKeptFrom ? viewsKeptFrom.toISOString() : null,
    cohorts: summarizeCohorts(cohortEvents.slice(0, 20000), window, truncated),
    // Display-only extras for the Reports screen; exports do not use them.
    catalog: reportCatalog(snapshots),
    trend: truncated ? null : dailyTrend(cohortEvents, window, viewsByDay),
  };
}

function mergeCounts(...maps) {
  const merged = new Map();
  for (const map of maps) for (const [key, value] of map || []) merged.set(key, (merged.get(key) || 0) + value);
  return merged;
}

// What the Reports screen receives: every shopper group keeps its full count, but only its top
// shoppers (by saves) are sent as rows, so a store with many shoppers does not send them all to
// the browser. Downloads use the full report.
export const SHOPPERS_PER_GROUP = 300;
export function screenReport(report, perGroup = SHOPPERS_PER_GROUP) {
  const customers = report.customers || [];
  const customerGroups = {};
  const kept = [];
  for (const row of customers) {
    customerGroups[row.segment] = (customerGroups[row.segment] || 0) + 1;
    if (customerGroups[row.segment] <= perGroup) kept.push(row);
  }
  return { ...report, customers: kept, customerGroups, customerTotal: customers.length, customersTruncated: kept.length < customers.length, shoppersPerGroup: perGroup };
}

// Product name and photo per saved variant, from the snapshot stored when it was saved.
export function reportCatalog(snapshots) {
  const catalog = {};
  for (const row of snapshots) {
    const item = row.variantItem || {};
    if (!row.variantId || !item.product_title) continue;
    const variant = item.variant_title && item.variant_title !== "Default Title" ? item.variant_title : null;
    catalog[row.variantId] = { title: item.product_title, variant, image: typeof item.product_image === "string" ? item.product_image : null };
  }
  return catalog;
}

// Events per UTC day for the chart, from the events already loaded for cohorts.
export function dailyTrend(events, window, viewsByDay = null) {
  const day = date => new Date(date).toISOString().slice(0, 10);
  const first = Date.UTC(window.from.getUTCFullYear(), window.from.getUTCMonth(), window.from.getUTCDate());
  const days = [];
  for (let time = first; time <= window.to.getTime(); time += 86400000) days.push({ date: day(time), views: 0, saves: 0, carts: 0, orders: 0 });
  const byDate = new Map(days.map(row => [row.date, row]));
  const key = { VIEW: "views", ADD: "saves", ADD_TO_CART: "carts", PURCHASE: "orders" };
  for (const event of events) {
    const row = byDate.get(day(event.createdAt));
    if (row && key[event.eventType]) row[key[event.eventType]] += 1;
  }
  if (viewsByDay) for (const row of days) row.views = viewsByDay.get(row.date) || 0;
  return { days };
}

const JOURNEY_EVENTS = ["ADD", "ADD_TO_CART", "PURCHASE", "REMOVE"];
// Views per UTC day from Analytics VIEW rows not yet moved into the daily totals (createdAt
// is stored in UTC). Once they are all moved this finds nothing. If the query cannot run,
// the chart shows the daily totals only rather than failing the page.
async function loadRawViewsByDay(db, shop, window) {
  if (typeof db.$queryRaw !== "function") return null;
  try {
    const rows = await db.$queryRaw`SELECT to_char("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS views FROM "Analytics" WHERE "shop" = ${shop} AND "eventType" = 'VIEW' AND "createdAt" >= ${window.from} AND "createdAt" <= ${window.to} GROUP BY 1`;
    return new Map(rows.map(row => [row.day, Number(row.views)]));
  } catch (error) {
    console.error("[Reports] Unable to count product views per day:", error?.code || error?.message);
    return null;
  }
}

// Event totals for the period of the same length just before this one, for "vs before".
export async function previousTotals(db, shop, window) {
  const length = window.to.getTime() - window.from.getTime();
  const from = new Date(window.from.getTime() - length);
  const rows = await db.analytics.groupBy({ by: ["eventType"], where: { shop, createdAt: { gte: from, lt: window.from } }, _count: { _all: true } });
  const totals = { VIEW: 0, ADD: 0, ADD_TO_CART: 0, PURCHASE: 0 };
  for (const row of rows) if (Object.hasOwn(totals, row.eventType)) totals[row.eventType] = row._count._all;
  totals.VIEW += await storeViews(db, shop, viewDayRange(from, window.from, true));
  return totals;
}

export function reportRows(report, type) {
  if (type === "cohorts") return cohortRows(report.cohorts);
  const currencies = row => [...new Set([...(row.revenue || []), ...(row.netRevenue || []), ...(row.refunds || [])].map(total => total.currency))];
  const totals = row => (currencies(row).length ? currencies(row) : [""]).map(currency => [currency, row.revenue?.find(total => total.currency === currency)?.amount ?? "", row.netRevenue?.find(total => total.currency === currency)?.amount ?? "", row.refunds?.find(total => total.currency === currency)?.amount ?? ""]);
  if (type === "products") return [["Product ID", "Variant ID", "Views", "Wishlist adds", "Cart events", "Purchase events", "Purchase/add %", "Currency", "Captured order value", "Paid value after refunds", "Recorded item refunds", "Unreconciled purchase events"], ...report.products.flatMap(row => totals(row).map(total => [row.productId, row.variantId, row.views, row.adds, row.carts, row.purchases, row.conversion, ...total, row.unreconciled]))];
  if (type === "customers") return [["Wishlist ID", "Adds", "Cart events", "Purchase events", "Segment", "Currency", "Captured order value", "Paid value after refunds", "Recorded item refunds", "Unreconciled purchase events"], ...report.customers.flatMap(row => totals(row).map(total => [row.wishlistId, row.adds, row.carts, row.purchases, row.segment, ...total, row.unreconciled]))];
  if (type === "inventory") return [["Product ID", "Variant ID", "Title", "Current saved demand", "Last known inventory", "Out of stock", "Daily wishlist adds", "Saved-demand coverage gap", "Restock review"], ...report.inventory.map(row => [row.productId, row.variantId, row.title, row.demand, row.inventory, row.outOfStock, row.dailySaveRate, row.savedCoverageGap, row.restockReview])];
  if (type === "options") return [["Option", "Value", "Current saved demand", "Out-of-stock saved demand", "Variants"], ...(report.optionDemand || []).map(row => [row.option, row.value, row.saved, row.outOfStock, row.variants])];
  if (type === "collections") return [["Collection ID", "Collection", "Products with activity", "Views", "Wishlist adds", "Cart events", "Purchase events", "Purchase/add %", "Currency", "Captured order value", "Paid value after refunds", "Recorded item refunds", "Unreconciled purchase events"], ...(report.collections || []).flatMap(row => totals(row).map(total => [row.collectionId, row.title, row.products, row.views, row.adds, row.carts, row.purchases, row.conversion, ...total, row.unreconciled]))];
  if (type === "campaigns") return [["Campaign", "Source label", "Visits", "Purchase events", "Currency", "Captured order value", "Paid value after refunds", "Recorded item refunds", "Unreconciled purchase events"], ...(report.campaigns || []).flatMap(row => totals(row).map(total => [row.name, row.provider, row.visits, row.purchases, ...total, row.unreconciled]))];
  throw new Response("Unknown report", { status: 400 });
}
