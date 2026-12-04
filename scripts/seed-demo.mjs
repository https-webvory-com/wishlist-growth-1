// Local demo data for designing admin screens.
//
//   npm run seed:demo                 medium amount of data
//   npm run seed:demo -- --size=small (or medium, large)
//   npm run seed:demo -- --reset      remove demo rows only
//
// Safety: runs only against a local SQLite database (DATABASE_URL starting with
// "file:"). It never touches production. Every row it creates has an id that starts
// with "demo_", so --reset removes exactly those rows and nothing else.
//
// Products, variants, prices, images and stock come from the installed dev store
// through its stored offline session, so screens show the same catalog as the live
// app. Customer activity is generated; no real customer data is copied.
import { PrismaClient, Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";

const SIZES = { small: 15, medium: 60, large: 250 };
const API_VERSION = "2026-04";
const args = process.argv.slice(2);
const reset = args.includes("--reset");
const size = (args.find(a => a.startsWith("--size=")) || "--size=medium").split("=")[1];
if (!reset && !SIZES[size]) exit(`Unknown size "${size}". Use small, medium or large.`);

const url = process.env.DATABASE_URL || "";
if (!url.startsWith("file:")) exit("Stopped: DATABASE_URL is not a local SQLite file. Demo data is only for local development.");

const db = new PrismaClient();
const DEMO = "demo_";
const id = () => DEMO + randomBytes(9).toString("hex");
const token = () => randomBytes(24).toString("hex");
let seed = 20261204;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = list => list[Math.floor(rand() * list.length)];
const chance = p => rand() < p;
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const DAY = 86400000;
const daysAgo = (max, min = 0) => new Date(Date.now() - (min + Math.pow(rand(), 1.6) * (max - min)) * DAY - int(0, 86399) * 1000);
const after = (date, maxDays) => {
  const next = date.getTime() + rand() * maxDays * DAY + 600000;
  // Events that would land in the future are spread over the last two days instead of stacking on one instant.
  return new Date(next < Date.now() - 60000 ? next : Date.now() - (2 + rand() * 2880) * 60000);
};
const money = value => new Prisma.Decimal(value.toFixed(2));

function exit(message) { console.error(message); process.exit(1); }

const MODELS_IN_DELETE_ORDER = ["adMembership", "adConnection", "adCampaignDraft", "forecastSeries", "forecastJob", "affiliatePayout", "affiliateEarning", "creator", "campaignTouch", "analytics", "savedListEntry", "savedList", "wishlistItem", "wishlist", "campaign", "wishlistEvent", "auditEntry", "reportSchedule", "dataRequest"];

async function removeDemo(shop) {
  let total = 0;
  for (const model of MODELS_IN_DELETE_ORDER) {
    const where = { id: { startsWith: DEMO } };
    const { count } = await db[model].deleteMany({ where });
    total += count;
  }
  console.log(`Removed ${total} demo rows${shop ? ` for ${shop}` : ""}.`);
}

async function shopify(session, query, variables = {}) {
  const response = await fetch(`https://${session.shop}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": session.accessToken },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Shopify responded ${response.status}`);
  const json = await response.json();
  if (json.errors) throw new Error(json.errors.map(e => e.message).join("; "));
  return json.data;
}

async function loadCatalog(session) {
  const fallback = () => {
    const names = ["Satin Wrap Midi Dress", "Sequin Evening Gown", "Floral Chiffon Maxi", "Velvet Bodycon Mini", "Off-Shoulder Ball Gown", "Lace A-Line Cocktail Dress", "Pleated Halter Jumpsuit", "Beaded Mermaid Gown With Long Detailed Train And Corset Back", "Ruffle Tiered Sundress", "One-Shoulder Satin Gown"];
    return names.flatMap((title, p) => ["XS", "S", "M", "L"].map((size, v) => ({
      productId: String(9000000000 + p), variantId: String(9100000000 + p * 10 + v), price: [89, 129, 159, 189, 249, 319, 99, 459, 69, 279][p],
      inventory: pick([0, 1, 2, 4, 8, 15, 30, -2]), tracked: true, policy: "DENY",
      item: { product_title: title, product_handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), product_image: "", variant_title: size, title: size, tags: [], options: [{ name: "Size", value: size }] },
    })));
  };
  if (!session?.accessToken) { console.log("No stored store session found; using a sample catalog."); return { currency: "USD", variants: fallback(), customers: [] }; }
  try {
    const data = await shopify(session, `{
      shop { currencyCode }
      products(first: 30, sortKey: UPDATED_AT, reverse: true, query: "status:active") { nodes {
        id title handle tags featuredImage { url }
        variants(first: 4) { nodes { id title price inventoryQuantity inventoryPolicy inventoryItem { tracked } image { url } selectedOptions { name value } } }
      } }
    }`);
    const variants = data.products.nodes.flatMap(product => product.variants.nodes.map(variant => ({
      productId: product.id.split("/").pop(), variantId: variant.id.split("/").pop(), price: Number(variant.price),
      inventory: variant.inventoryQuantity, tracked: variant.inventoryItem?.tracked, policy: variant.inventoryPolicy,
      item: {
        product_title: product.title, product_handle: product.handle, product_image: variant.image?.url || product.featuredImage?.url || "",
        variant_title: variant.title, title: variant.title, tags: product.tags, options: variant.selectedOptions || [],
      },
    })));
    let customers = [];
    try {
      const people = await shopify(session, `{ customers(first: 60) { nodes { id } } }`);
      customers = people.customers.nodes.map(c => c.id.split("/").pop());
    } catch { console.log("Store customers could not be read; using generated customer ids."); }
    if (!variants.length) { console.log("The store has no active products; using a sample catalog."); return { currency: data.shop.currencyCode, variants: fallback(), customers }; }
    console.log(`Using ${variants.length} real variants from ${data.products.nodes.length} store products (${data.shop.currencyCode}).`);
    return { currency: data.shop.currencyCode, variants, customers };
  } catch (error) {
    console.log(`Could not read the store catalog (${error.message}); using a sample catalog.`);
    return { currency: "USD", variants: fallback(), customers: [] };
  }
}

async function main() {
  const session = await db.session.findFirst({ where: { isOnline: false }, orderBy: { expires: "desc" } }) || await db.session.findFirst();
  const shop = session?.shop || process.env.DEMO_SHOP;
  if (!shop) exit("No installed store found in the local database. Run `shopify app dev` and open the app once, then try again.");
  await removeDemo(shop);
  if (reset) return;

  const { currency, variants, customers } = await loadCatalog(session);
  // A few products are much more popular, like a real store.
  const weighted = variants.flatMap((v, i) => Array(i % 7 === 0 ? 8 : i % 3 === 0 ? 3 : 1).fill(v));
  const owners = SIZES[size];
  const rows = { wishlists: [], items: [], analytics: [], touches: [] };

  const campaigns = [
    ["[Demo] Spring sale email", "klaviyo", true], ["[Demo] Instagram retargeting", "meta", true], ["[Demo] Google Shopping", "google", true],
    ["[Demo] Shopify Messaging reminder", "shopify", true], ["[Demo] TikTok creators test", "tiktok", false],
  ].map(([name, provider, active]) => ({ id: id(), shop, name, provider, active, linkToken: token(), createdAt: daysAgo(120, 60) }));

  let customerNumber = 0, orderNumber = 0;
  for (let n = 0; n < owners; n++) {
    const signedIn = chance(0.62);
    const created = daysAgo(110);
    const wishlist = { id: id(), shop, createdAt: created, ...(signedIn ? { customerId: customers[customerNumber] || String(9900000000 + customerNumber) } : { sessionId: `${DEMO}guest_${token().slice(0, 20)}` }) };
    if (signedIn) customerNumber++;
    rows.wishlists.push(wishlist);
    const campaign = chance(0.3) ? pick(campaigns) : null;
    if (campaign) rows.touches.push({ id: id(), campaignId: campaign.id, wishlistId: wishlist.id, token: token(), createdAt: created, expiresAt: new Date(created.getTime() + 7 * DAY) });
    const chosen = new Map();
    for (let k = int(1, signedIn ? 9 : 4); k > 0; k--) { const v = pick(weighted); chosen.set(v.variantId, v); }
    for (const v of chosen.values()) {
      const savedAt = after(created, 20);
      for (let views = int(1, 4); views > 0; views--) rows.analytics.push({ id: id(), shop, wishlistId: wishlist.id, eventType: "VIEW", productId: v.productId, variantId: v.variantId, createdAt: new Date(savedAt.getTime() - int(1, 600) * 60000) });
      rows.analytics.push({ id: id(), shop, wishlistId: wishlist.id, eventType: "ADD", productId: v.productId, variantId: v.variantId, createdAt: savedAt });
      if (chance(0.12)) { rows.analytics.push({ id: id(), shop, wishlistId: wishlist.id, eventType: "REMOVE", productId: v.productId, variantId: v.variantId, createdAt: after(savedAt, 10) }); continue; }
      const priceNow = chance(0.15) ? Math.round(v.price * 0.85) : v.price;
      rows.items.push({
        id: id(), wishlistId: wishlist.id, productId: v.productId, variantId: v.variantId, status: "added", createdAt: savedAt,
        lastPrice: priceNow, lastInventoryCount: v.inventory,
        variantItem: { ...v.item, price: Math.round(priceNow * 100), available: !v.tracked || v.policy === "CONTINUE" || v.inventory > 0 },
      });
      if (!chance(0.42)) continue;
      const cartAt = after(savedAt, 9);
      rows.analytics.push({ id: id(), shop, wishlistId: wishlist.id, eventType: "ADD_TO_CART", productId: v.productId, variantId: v.variantId, createdAt: cartAt });
      if (!chance(0.48)) continue;
      const quantity = chance(0.85) ? 1 : 2, revenue = priceNow * quantity;
      const outcome = rand();
      const financial = outcome < 0.74 ? { financialStatus: "paid", netRevenue: money(revenue), refundedRevenue: money(0) }
        : outcome < 0.84 ? { financialStatus: "refunded", netRevenue: money(0), refundedRevenue: money(revenue) }
        : outcome < 0.91 ? { financialStatus: "partially_refunded", netRevenue: money(revenue / 2), refundedRevenue: money(revenue / 2) }
        : outcome < 0.96 ? { financialStatus: "pending", netRevenue: money(0), refundedRevenue: money(0) }
        : { financialStatus: "unknown", netRevenue: null, refundedRevenue: null };
      rows.analytics.push({
        id: id(), shop, wishlistId: wishlist.id, eventType: "PURCHASE", productId: v.productId, variantId: v.variantId,
        orderId: String(9800000000 + orderNumber++), quantity, currency, revenue: money(revenue), ...financial,
        ...(campaign && cartAt < new Date(created.getTime() + 7 * DAY) ? { campaignId: campaign.id } : {}), createdAt: after(cartAt, 5),
      });
    }
  }
  // Anonymous product views that never led to a save.
  for (let n = owners * 3; n > 0; n--) { const v = pick(weighted); rows.analytics.push({ id: id(), shop, eventType: "VIEW", productId: v.productId, variantId: v.variantId, createdAt: daysAgo(90) }); }

  await db.campaign.createMany({ data: campaigns });
  await db.wishlist.createMany({ data: rows.wishlists });
  await db.wishlistItem.createMany({ data: rows.items });
  await db.campaignTouch.createMany({ data: rows.touches });
  for (let i = 0; i < rows.analytics.length; i += 500) await db.analytics.createMany({ data: rows.analytics.slice(i, i + 500) });

  // Creators with a curated list, earnings and recorded external payouts.
  const signedLists = rows.wishlists.filter(w => w.customerId).slice(0, 2);
  for (const [index, owner] of signedLists.entries()) {
    const campaign = { id: id(), shop, name: `Creator: ${["Aisha Styles", "The Gown Edit"][index]}`, provider: "creator", active: true, linkToken: token(), createdAt: daysAgo(80, 40) };
    await db.campaign.create({ data: campaign });
    const list = await db.savedList.create({ data: { id: id(), wishlistId: owner.id, name: ["Prom picks", "Wedding guest edit"][index], shareToken: token(), visibility: "public" } });
    const items = rows.items.filter(item => item.wishlistId === owner.id).slice(0, 6);
    if (items.length) await db.savedListEntry.createMany({ data: items.map(item => ({ id: id(), listId: list.id, itemId: item.id })) });
    const bps = [1000, 750][index];
    const creator = await db.creator.create({ data: { id: id(), shop, customerId: owner.customerId, publicName: ["Aisha Styles", "The Gown Edit"][index], commissionBps: bps, active: index === 0, campaignId: campaign.id, savedListId: list.id } });
    const earnings = Array.from({ length: int(4, 9) }, (_, k) => { const v = pick(weighted), base = v.price; return { id: id(), shop, creatorId: creator.id, orderId: String(9700000000 + index * 100 + k), variantId: v.variantId, currency, baseRevenue: money(base), commission: money(base * bps / 10000), basisPoints: bps, createdAt: daysAgo(60) }; });
    await db.affiliateEarning.createMany({ data: earnings });
    await db.affiliatePayout.create({ data: { id: id(), shop, creatorId: creator.id, currency, amount: money(earnings.slice(0, 2).reduce((sum, e) => sum + Number(e.commission), 0)), operationId: token(), reference: "Bank transfer (demo)", createdAt: daysAgo(20) } });
  }

  // Product alerts, audit history, report schedules and a privacy export.
  await db.wishlistEvent.createMany({ data: Array.from({ length: 14 }, () => { const v = pick(variants), type = pick(["price_drop", "back_in_stock", "low_stock", "out_of_stock"]); return { id: id(), shop, eventType: type, productId: v.productId, variantId: v.variantId, oldPrice: type === "price_drop" ? v.price : null, newPrice: type === "price_drop" ? Math.round(v.price * 0.8) : null, inventory: type === "low_stock" ? int(1, 3) : type === "out_of_stock" ? 0 : type === "back_in_stock" ? int(4, 20) : null, createdAt: daysAgo(45) }; }) });
  const actions = [["settings_updated", "settings"], ["campaign_created", "campaigns"], ["campaign_paused", "campaigns"], ["creator_terms_updated", "creators"], ["report_schedule_created", "report-schedules"], ["data_export_downloaded", "data-requests"], ["retention_policy_updated", "security"], ["team_role_changed", "team"]];
  await db.auditEntry.createMany({ data: Array.from({ length: 28 }, () => { const [action, target] = pick(actions); return { id: id(), shop, actor: pick(["shop-admin", "staff-1042 (demo)", "staff-2077 (demo)"]), action, target, details: { demo: true }, createdAt: daysAgo(60) }; }) });
  const soon = days => new Date(Date.now() + days * DAY);
  await db.reportSchedule.createMany({ data: [
    { id: id(), shop, report: "products", format: "csv", days: 30, intervalDays: 7, enabled: true, nextRunAt: soon(3), lastRunAt: daysAgo(5, 4), lastStatus: "accepted" },
    { id: id(), shop, report: "campaigns", format: "xlsx", days: 90, intervalDays: 30, enabled: true, nextRunAt: soon(12), lastStatus: "not_run" },
    { id: id(), shop, report: "cohorts", format: "csv", days: 30, intervalDays: 7, enabled: false, nextRunAt: soon(1), lastRunAt: daysAgo(9, 8), lastStatus: "failed", attempts: 3 },
  ] });
  const requester = rows.wishlists.find(w => w.customerId);
  if (requester) await db.dataRequest.create({ data: { id: id(), requestId: `${DEMO}request_1`, shop, customerId: requester.customerId, data: { demo: true, wishlists: 1 }, createdAt: daysAgo(6) } });

  const extras = await seedAdsAndForecast(shop, currency, variants, campaigns);

  const count = type => rows.analytics.filter(row => row.eventType === type).length;
  console.log(`Demo data ready for ${shop} (${size}):`);
  console.log(`  ${rows.wishlists.length} wishlists (${customerNumber} signed-in, ${rows.wishlists.length - customerNumber} guests), ${rows.items.length} saved items`);
  console.log(`  events: ${count("VIEW")} views, ${count("ADD")} adds, ${count("ADD_TO_CART")} cart, ${count("PURCHASE")} purchases, ${count("REMOVE")} removals`);
  console.log(`  ${campaigns.length} campaigns, ${signedLists.length} creators, 14 product alerts, 28 audit entries, 3 report schedules`);
  console.log(`  advertising: ${extras.connections} connections, ${extras.members} audience members, ${extras.drafts} Meta campaign drafts`);
  console.log(`  forecast: ${extras.forecast}`);
  console.log("Remove it any time with: npm run seed:demo -- --reset");
}

// Advertising connections hold a placeholder instead of a real encrypted token, so
// nothing can reach Meta, Google, TikTok or Pinterest. Pressing "Sync now" locally
// reports a credential error, which is expected.
async function seedAdsAndForecast(shop, currency, variants, campaigns) {
  const placeholder = "demo-placeholder-not-a-token";
  const connections = [
    { provider: "meta", accountId: "act_1029384756", audienceId: "23851234567890", apiVersion: "v23.0", authMode: "meta_oauth", enabled: true, lastStatus: "requests_processed_not_delivery_confirmed", lastRunAt: daysAgo(1), tokenExpiresAt: new Date(Date.now() + 41 * DAY) },
    { provider: "google", accountId: "123-456-7890", audienceId: "customers/1234567890/userLists/987654", apiVersion: "v21", authMode: "google_oauth", enabled: true, lastStatus: "provider_request_failed", lastRunAt: daysAgo(2, 1) },
    { provider: "tiktok", accountId: "7301234567890123456", audienceId: "190123456", authMode: "manual", enabled: false, lastStatus: "source_or_credentials_unavailable", lastRunAt: daysAgo(12, 8), tokenExpiresAt: new Date(Date.now() - 3 * DAY) },
  ].map(row => ({ id: id(), shop, tokenEncrypted: placeholder, createdAt: daysAgo(90, 30), ...row }));
  await db.adConnection.createMany({ data: connections });
  const members = [];
  for (const [index, connection] of connections.entries()) {
    for (let n = [34, 12, 0][index]; n > 0; n--) {
      const status = pick(["added", "added", "added", "pending_add", "pending_remove", "failed"]);
      members.push({ id: id(), connectionId: connection.id, fingerprint: token(), encryptedHash: placeholder, desired: status !== "pending_remove", status, attempts: status === "failed" ? 3 : 0, createdAt: daysAgo(60) });
    }
  }
  if (members.length) await db.adMembership.createMany({ data: members });

  const tracking = campaigns.find(c => c.provider === "meta") || campaigns[0];
  const day = date => date.toISOString().slice(0, 10);
  const config = (name, budget, cap) => ({ name, pageId: "104857600123456", headline: "Still thinking about it?", message: "The styles you saved are waiting. Sizes are selling fast.", imageHash: "a3f1c2d4e5b6a7980123456789abcdef", country: "US", currency, dailyBudget: budget, spendCap: cap, startAt: day(daysAgo(30, 25)) + "T12:00", endAt: day(new Date(Date.now() + 20 * DAY)) + "T12:00" });
  const metrics = (spend, impressions, clicks, purchases, value) => ({ asOf: new Date().toISOString(), available: true, preset: "last_30d", clickWindow: "7d_click", viewWindow: "1d_view", reportTime: "conversion", currency, start: day(daysAgo(30, 30)), end: day(new Date()), spend, impressions, clicks, actions: [{ type: "link_click", value: clicks }, { type: "add_to_cart", value: String(Math.round(Number(clicks) / 9)) }, { type: "purchase", value: purchases }], values: [{ type: "purchase", value }], roas: [{ type: "omni_purchase", value: (Number(value) / Number(spend)).toFixed(2) }] });
  const base = { shop, provider: "meta", accountId: "act_1029384756", audienceId: "23851234567890", apiVersion: "v23.0", trackingCampaignId: tracking.id, linkUrl: `https://${shop}/?wishlist_campaign=${tracking.linkToken}` };
  const drafts = [
    { ...base, id: id(), operationKey: token(), status: "active", config: config("Wishlist reminder — Prom", "2500", "60000"), remote: { campaign: "120210000000001", adset: "120210000000002", creative: "120210000000003", ad: "120210000000004" }, observed: { asOf: new Date().toISOString(), campaign: { status: "ACTIVE", effectiveStatus: "ACTIVE", spendCap: "60000" }, adset: { status: "ACTIVE", effectiveStatus: "ACTIVE", dailyBudget: "2500" }, ad: { status: "ACTIVE", effectiveStatus: "ACTIVE" } }, metrics: metrics("412.80", "48210", "1312", "17", "3184.50"), createdAt: daysAgo(28, 26) },
    { ...base, id: id(), operationKey: token(), status: "paused", config: config("Back in stock — Evening gowns", "1500", "30000"), remote: { campaign: "120210000000011", adset: "120210000000012", creative: "120210000000013", ad: "120210000000014" }, observed: { asOf: daysAgo(1).toISOString(), campaign: { status: "PAUSED", effectiveStatus: "PAUSED", spendCap: "30000" }, adset: { status: "PAUSED", effectiveStatus: "CAMPAIGN_PAUSED", dailyBudget: "1500" }, ad: { status: "PAUSED", effectiveStatus: "CAMPAIGN_PAUSED" } }, metrics: { asOf: new Date().toISOString(), available: false, reason: "Meta has not reported delivery for this campaign yet." }, createdAt: daysAgo(14, 10) },
    { ...base, id: id(), operationKey: token(), status: "draft", config: config("Holiday wishlist push", "4000", "100000"), remote: null, createdAt: daysAgo(2) },
    { ...base, id: id(), operationKey: token(), status: "rejected", config: config("Flash sale — 24 hours only", "5000", "50000"), remote: { campaign: "120210000000021" }, message: "Meta rejected the ad creative: text overlaps the image too much.", createdAt: daysAgo(6, 4) },
  ];
  await db.adCampaignDraft.createMany({ data: drafts });

  // Completed background forecast for today's UTC window. It is valid until the next
  // UTC midnight; after that the page asks for a fresh forecast. Run the seed again.
  let forecast = "skipped: this store already has a real forecast job";
  if (!await db.forecastJob.findUnique({ where: { shop } })) {
    const end = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"), start = new Date(end.getTime() - 56 * DAY);
    const job = await db.forecastJob.create({ data: { id: id(), shop, runKey: token(), status: "completed", windowStart: start, windowEnd: end, requestedAt: new Date(Date.now() - 20 * 60000), completedAt: new Date(Date.now() - 4 * 60000), nextAttemptAt: new Date(), orders: 164, excludedOrders: 9, unassignedUnits: 3, state: {} } });
    const weekly = d => [0.8, 0.9, 1, 1, 1.15, 1.4, 1.25][(start.getUTCDay() + d) % 7];
    const series = variants.slice(0, 24).map((v, index) => {
      const level = [3, 2, 1.5, 1, 0.7, 0.4, 0.2][index % 7];
      return { id: id(), jobId: job.id, kind: "variant", key: `gid://shopify/ProductVariant/${v.variantId}`, days: Array.from({ length: 56 }, (_, d) => Math.max(0, Math.round(level * weekly(d) * (0.7 + rand() * 0.6) * (index % 5 === 4 ? rand() * 3 : 1)))) };
    });
    series.push({ id: id(), jobId: job.id, kind: "currency", key: currency, days: Array.from({ length: 56 }, (_, d) => Math.round(820 * weekly(d) * (0.85 + rand() * 0.3) * (1 + d / 200) * 100) / 100) });
    await db.forecastSeries.createMany({ data: series });
    forecast = `completed job with ${series.length - 1} variants and ${currency} subtotals for today (UTC)`;
  }
  return { connections: connections.length, members: members.length, drafts: drafts.length, forecast };
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
