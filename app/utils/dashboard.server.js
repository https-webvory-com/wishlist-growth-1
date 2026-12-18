// Everything the Dashboard (/app) shows, loaded on the server. The page loads it in the
// browser through app/routes/app.dashboard-data.jsx after its header and loading skeleton
// are on screen. Server-only: database, Shopify and plan queries.
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { checkPlanLimit } from "./planLimit.server";
import { revenueSummary } from "./revenue.server";
import { roadmapForShop } from "./rollout.server";
import { AD_PROVIDER_LABELS } from "./ad-providers";
import { DAY, TREND_LIMIT, utcDay, parseCustomRange } from "./dashboard-period";
import { storeViews, viewDayRange } from "./product-views";

const PERIOD_DAYS = new Map([["7", 7], ["30", 30], ["90", 90]]);
const DEFAULT_DAYS = "30";
const FUNNEL_EVENTS = ["VIEW", "ADD", "ADD_TO_CART", "PURCHASE"];
const ACTIVITY_EVENTS = ["ADD", "REMOVE", "ADD_TO_CART", "PURCHASE"];
const TOP_PRODUCTS = 20;
const AD_OK_STATUSES = new Set(["not_run", "requests_processed_not_delivery_confirmed"]);

const DASHBOARD_VARIANTS = `#graphql
  query DashboardVariants($ids: [ID!]!) {
    shop { currencyCode }
    nodes(ids: $ids) {
      ... on ProductVariant {
        id title price inventoryQuantity inventoryPolicy
        inventoryItem { tracked }
        image { url }
        product { title featuredImage { url } }
      }
    }
  }`;

const countBy = rows => Object.fromEntries(rows.map(row => [row.eventType, row._count._all]));
const variantGid = id => (String(id).startsWith("gid://") ? String(id) : `gid://shopify/ProductVariant/${id}`);

function stockStatus(variant) {
  if (!variant || variant.inventoryItem?.tracked !== true || variant.inventoryPolicy === "CONTINUE" || !Number.isSafeInteger(variant.inventoryQuantity)) return null;
  if (variant.inventoryQuantity <= 0) return { tone: "critical", label: "Out of stock" };
  if (variant.inventoryQuantity <= 3) return { tone: "warning", label: `Only ${variant.inventoryQuantity} left` };
  return { tone: "good", label: "In stock" };
}

async function loadTrend(shop, trendDays, lastDay) {
  const end = Date.UTC(lastDay.getUTCFullYear(), lastDay.getUTCMonth(), lastDay.getUTCDate());
  const start = new Date(end - (trendDays - 1) * DAY);
  const rows = await db.analytics.findMany({
    where: { shop, eventType: { in: ["ADD", "ADD_TO_CART", "PURCHASE"] }, createdAt: { gte: start, lt: new Date(end + DAY) } },
    select: { eventType: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: TREND_LIMIT + 1,
  });
  const days = Array.from({ length: trendDays }, (_, index) => ({ date: utcDay(new Date(start.getTime() + index * DAY)), saves: 0, carts: 0, orders: 0 }));
  const byDate = new Map(days.map(day => [day.date, day]));
  const key = { ADD: "saves", ADD_TO_CART: "carts", PURCHASE: "orders" };
  for (const row of rows.slice(0, TREND_LIMIT)) {
    const day = byDate.get(utcDay(new Date(row.createdAt)));
    if (day) day[key[row.eventType]] += 1;
  }
  return { days, truncated: rows.length > TREND_LIMIT };
}

// Status of every app area in one place, so the dashboard can say what needs attention.
// The wishlist and signed-in counts are for the chosen period ("in this period"); the Customers
// page lists every signed-in owner, so its total can be larger.
async function loadOverview(shop, { roadmapFeaturesEnabled, appSettings, totalWishlists, signedIn, now, inPeriod = "" }) {
  const modules = [
    { id: "storefront", title: "Storefront wishlist", href: "/app/customization", value: totalWishlists > 0 ? `${totalWishlists} wishlists${inPeriod}` : `No wishlists${inPeriod || " yet"}`, status: totalWishlists > 0 ? ["good", "Collecting"] : ["warning", "Set up"], hint: "Buttons, wishlist page and customer profile block" },
    { id: "customers", title: "Customers", href: "/app/customers", value: `${signedIn} signed-in${inPeriod}`, status: ["neutral", "View"], hint: "Who saved what, and what they bought" },
    { id: "integrations", title: "Email & integrations", href: "/app/settings", value: appSettings?.klaviyoPrivateKey ? "Klaviyo connected" : appSettings?.shopifyFlowEnabled ? "Shopify Flow on" : "Nothing connected", status: appSettings?.klaviyoPrivateKey || appSettings?.shopifyFlowEnabled ? ["good", "Connected"] : ["neutral", "Optional"], hint: "Klaviyo, Shopify Flow and alerts" },
  ];
  const attention = [];
  if (!roadmapFeaturesEnabled) return { modules, attention };

  const weekAhead = new Date(now.getTime() + 7 * DAY);
  const [campaigns, connections, metaCampaigns, schedules, backInStock, lowStock] = await Promise.all([
    db.campaign.count({ where: { shop, active: true, provider: { not: "creator" } } }),
    db.adConnection.findMany({ where: { shop }, select: { provider: true, enabled: true, lastStatus: true, tokenExpiresAt: true } }),
    db.adCampaignDraft.count({ where: { shop, status: { not: "draft" } } }),
    db.reportSchedule.findMany({ where: { shop }, select: { enabled: true, lastStatus: true } }),
    db.wishlistEvent.count({ where: { shop, eventType: "back_in_stock", createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
    db.wishlistItem.count({ where: { wishlist: { shop }, lastInventoryCount: { gt: 0, lte: 3 } } }),
  ]);

  const recovery = Boolean(appSettings?.recoveryEnabled);
  modules.push({ id: "recovery", title: "Wishlist reminders", href: "/app/recovery", value: recovery ? "Sending reminders" : "Not sending", status: recovery ? ["good", "Active"] : ["neutral", "Paused"], hint: "Reminders for saved items that were not bought" });
  modules.push({ id: "campaigns", title: "Campaign links", href: "/app/campaigns", value: `${campaigns} active`, status: campaigns ? ["good", "Tracking"] : ["neutral", "None yet"], hint: "Orders assisted by your email and ad links" });

  const failing = connections.filter(row => row.enabled && !AD_OK_STATUSES.has(row.lastStatus));
  const expired = connections.filter(row => row.tokenExpiresAt && new Date(row.tokenExpiresAt) <= now);
  const expiring = connections.filter(row => row.tokenExpiresAt && new Date(row.tokenExpiresAt) > now && new Date(row.tokenExpiresAt) <= weekAhead);
  const adStatus = failing.length || expired.length ? ["critical", "Needs attention"] : expiring.length ? ["warning", "Expiring"] : connections.length ? ["good", "Connected"] : ["neutral", "Not connected"];
  // Ad audiences and Meta campaigns left the menu on 2026-12-07. Their cards stay only
  // while a store still has a connection or a campaign sent to Meta, so it can be managed.
  if (connections.length) modules.push({ id: "advertising", title: "Advertising audiences", href: "/app/advertising", value: `${connections.length} connected`, status: adStatus, hint: "No longer in the menu. Disconnect when you no longer need it" });
  if (metaCampaigns) modules.push({ id: "ad-campaigns", title: "Meta ad campaigns", href: "/app/ad-campaigns", value: `${metaCampaigns} sent to Meta`, status: ["warning", "Check spend"], hint: "No longer in the menu. Pause or stop them in Meta Ads Manager" });
  const providerNames = rows => rows.map(row => AD_PROVIDER_LABELS[row.provider] || row.provider).join(", ");
  if (failing.length) attention.push({ tone: "critical", text: `${providerNames(failing)} audience sync failed.`, href: "/app/advertising", action: "Check connection" });
  if (expired.length) attention.push({ tone: "critical", text: `${providerNames(expired)} sign-in has expired.`, href: "/app/advertising", action: "Reconnect" });
  if (expiring.length) attention.push({ tone: "warning", text: `${providerNames(expiring)} sign-in expires within 7 days.`, href: "/app/advertising", action: "Reconnect" });

  const enabledSchedules = schedules.filter(row => row.enabled).length, failedSchedules = schedules.filter(row => row.lastStatus === "failed").length;
  modules.push({ id: "schedules", title: "Scheduled reports", href: "/app/report-schedules", value: `${enabledSchedules} on`, status: failedSchedules ? ["critical", `${failedSchedules} failed`] : enabledSchedules ? ["good", "Running"] : ["neutral", "None on"], hint: "Report links sent to your team with Shopify Flow" });
  if (failedSchedules) attention.push({ tone: "critical", text: `${failedSchedules} scheduled report${failedSchedules > 1 ? "s" : ""} failed to send.`, href: "/app/report-schedules", action: "Review schedules" });

  modules.push({ id: "stock", title: "Stock of saved items", href: "/app/reports", value: `${lowStock} running low`, status: lowStock ? ["warning", "Low stock"] : ["good", "Healthy"], hint: "Saved products close to selling out" });
  if (backInStock) attention.push({ tone: "info", text: `${backInStock} saved product${backInStock > 1 ? "s are" : " is"} back in stock this week — a good moment to remind shoppers.`, href: "/app/recovery", action: "Open recovery" });
  if (lowStock) attention.push({ tone: "warning", text: `${lowStock} saved item${lowStock > 1 ? "s have" : " has"} 3 or fewer units left.`, href: "/app/reports", action: "See inventory demand" });

  return { modules, attention };
}

// Which period the request asks for (?days=7|30|90|all, or days=custom&from=&to=).
// No period, an unknown one or an unusable custom range shows the last 30 days: the
// quickest to load. "All Time" counts every event ever recorded, so it is only on request.
export function readPeriod(request, now) {
  const params = new URL(request.url).searchParams;
  const rawDays = params.get("days") || DEFAULT_DAYS;
  const custom = rawDays === "custom" ? parseCustomRange(params, now) : null;
  const periodDays = custom ? custom.length : rawDays === "all" ? null : PERIOD_DAYS.get(rawDays) || PERIOD_DAYS.get(DEFAULT_DAYS);
  const days = custom ? "custom" : periodDays ? String(periodDays) : "all";
  const since = custom ? custom.since : periodDays ? new Date(now.getTime() - periodDays * DAY) : null;
  const until = custom ? custom.until : null;
  return {
    days, custom, periodDays,
    range: custom ? { from: custom.from, to: custom.to, length: custom.length } : null,
    customError: rawDays === "custom" && !custom,
    createdFilter: since ? { createdAt: until ? { gte: since, lt: until } : { gte: since } } : {},
    previousFilter: since ? { createdAt: { gte: new Date(since.getTime() - periodDays * DAY), lt: since } } : null,
  };
}

// Used by app/routes/app.dashboard-data.jsx. Never throws: a failure returns { error: true }
// so the page can offer "Try again" instead of replacing the whole dashboard with an error.
export async function loadDashboardData(request) {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const now = new Date();
  const { days, range, custom, periodDays, createdFilter, previousFilter } = readPeriod(request, now);
  const period = { days, from: range?.from || null, to: range?.to || null };
  try {
    const [limitStatus, dashboard] = await withDevDelay(Promise.all([
      checkPlanLimit(shop),
      loadDashboard({ admin, shop, now, custom, periodDays, createdFilter, previousFilter }),
    ]));
    return { period, limitStatus, ...dashboard };
  } catch (error) {
    console.error("[Dashboard] Unable to load dashboard data:", error);
    return { period, error: true };
  }
}

// Current Shopify details (title, price, stock, image) for the top variants, in one request.
async function loadVariantDetails(admin, topIds) {
  const variantsById = new Map();
  let currency = null;
  try {
    const response = await admin.graphql(DASHBOARD_VARIANTS, { variables: { ids: topIds.map(variantGid) } });
    const json = await response.json();
    currency = json.data?.shop?.currencyCode || null;
    for (const node of json.data?.nodes || []) if (node?.id) variantsById.set(node.id.split("/").pop(), node);
  } catch (error) {
    console.error("[Dashboard] Unable to load variant details:", error);
  }
  return { variantsById, currency };
}

// Local design check only: DASHBOARD_DEV_DELAY_MS=3000 in .env makes the numbers arrive
// late so the loading skeleton can be seen. Ignored in production.
function withDevDelay(promise) {
  // eslint-disable-next-line no-undef
  const env = typeof process === "undefined" ? {} : process.env;
  const delay = env.NODE_ENV === "production" ? 0 : Math.min(Number(env.DASHBOARD_DEV_DELAY_MS) || 0, 10000);
  return delay > 0 ? promise.then(value => new Promise(resolve => setTimeout(() => resolve(value), delay))) : promise;
}

async function loadDashboard({ admin, shop, now, custom, periodDays, createdFilter, previousFilter }) {
  // Every query that does not need another one's result starts immediately, so the slowest
  // query (not the sum of all of them) sets the loading time.
  const roadmapFeaturesEnabled = roadmapForShop(shop);

  // 1. Headline numbers for this period, and the same numbers for the period before it.
  const headlinePromise = Promise.all([
    db.wishlist.count({ where: { shop, ...createdFilter } }),
    db.wishlistItem.count({ where: { wishlist: { shop }, ...createdFilter } }),
    db.wishlist.count({ where: { shop, customerId: null, ...createdFilter } }),
    db.analytics.groupBy({ by: ["eventType"], where: { shop, eventType: { in: FUNNEL_EVENTS }, ...createdFilter }, _count: { _all: true } }),
    db.settings.findUnique({ where: { shop }, select: { klaviyoPrivateKey: true, shopifyFlowEnabled: true, recoveryEnabled: true } }),
    previousFilter ? db.wishlist.count({ where: { shop, ...previousFilter } }) : null,
    previousFilter ? db.analytics.groupBy({ by: ["eventType"], where: { shop, eventType: { in: FUNNEL_EVENTS }, ...previousFilter }, _count: { _all: true } }) : null,
    // Product views are kept as daily totals (app/utils/product-views.js), counted the same
    // way as on Reports; "All Time" means every day kept.
    storeViews(db, shop, createdFilter.createdAt ? viewDayRange(createdFilter.createdAt.gte, createdFilter.createdAt.lt || now, Boolean(createdFilter.createdAt.lt)) : null),
  ]);

  // 2. Top saved variants; then, at the same time, their orders and their Shopify details.
  const topPromise = db.analytics.groupBy({
    by: ["variantId"],
    where: { shop, eventType: "ADD", ...createdFilter },
    _count: { variantId: true },
    orderBy: { _count: { variantId: "desc" } },
    take: TOP_PRODUCTS,
  }).then(async topAnalytics => {
    const topIds = topAnalytics.map(item => item.variantId);
    const [purchaseRows, shopify] = await Promise.all([
      topIds.length ? db.analytics.groupBy({ by: ["variantId"], where: { shop, eventType: "PURCHASE", variantId: { in: topIds }, ...createdFilter }, _count: { _all: true } }) : [],
      loadVariantDetails(admin, topIds),
    ]);
    return { topAnalytics, topIds, purchasesByVariant: new Map(purchaseRows.map(row => [row.variantId, row._count._all])), ...shopify };
  });

  // 3. Recent activity in plain language: who, what and which product.
  const recentPromise = db.analytics.findMany({
    where: { shop, eventType: { in: ACTIVITY_EVENTS }, ...createdFilter },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, eventType: true, productId: true, variantId: true, createdAt: true, wishlist: { select: { customerId: true } } },
  });

  // 4. Daily trend for the chart (the last 90 days for "All Time", one point per day of a
  //    custom range) and 5. revenue: neither depends on anything above.
  const trendPromise = loadTrend(shop, periodDays || 90, custom ? custom.lastDay : now);
  const revenuePromise = roadmapFeaturesEnabled ? revenueSummary(db, shop) : null;

  // 6. Status of every app area: needs the headline numbers and settings only.
  const overviewPromise = headlinePromise.then(([totalWishlists, , guestSessions, , appSettings]) =>
    loadOverview(shop, { roadmapFeaturesEnabled, appSettings, totalWishlists, signedIn: totalWishlists - guestSessions, now, inPeriod: periodDays || custom ? " in this period" : "" }));

  // Saved-product names for variants Shopify no longer returns (deleted products).
  const savedTitlesPromise = Promise.all([topPromise, recentPromise]).then(async ([top, recent]) => {
    const savedTitles = new Map();
    const unknownIds = [...new Set([...top.topIds, ...recent.map(row => row.variantId)])].filter(id => !top.variantsById.has(String(id)));
    if (!unknownIds.length) return savedTitles;
    const items = await db.wishlistItem.findMany({ where: { wishlist: { shop }, variantId: { in: unknownIds } }, select: { variantId: true, variantItem: true }, take: 100 });
    for (const item of items) {
      const snapshot = item.variantItem || {};
      if (!savedTitles.has(item.variantId) && snapshot.product_title) savedTitles.set(item.variantId, { title: [snapshot.product_title, snapshot.variant_title && snapshot.variant_title !== "Default Title" ? snapshot.variant_title : null].filter(Boolean).join(" - "), image: snapshot.product_image || null });
    }
    return savedTitles;
  });

  const [headline, top, recent, savedTitles, trend, revenue, overview] = await Promise.all([headlinePromise, topPromise, recentPromise, savedTitlesPromise, trendPromise, revenuePromise, overviewPromise]);
  const [totalWishlists, totalItems, guestSessions, eventRows, appSettings, previousWishlists, previousEventRows, dailyViews] = headline;
  const events = countBy(eventRows);
  const totalAdds = events.ADD || 0, totalPurchases = events.PURCHASE || 0, totalCarts = events.ADD_TO_CART || 0;
  const previousEvents = previousEventRows ? countBy(previousEventRows) : null;
  const previous = previousEvents ? { totalWishlists: previousWishlists, totalAdds: previousEvents.ADD || 0, totalCarts: previousEvents.ADD_TO_CART || 0, totalPurchases: previousEvents.PURCHASE || 0 } : null;
  const { topAnalytics, purchasesByVariant, variantsById, currency } = top;

  const titleFor = variantId => {
    const variant = variantsById.get(String(variantId));
    if (variant) return [variant.product.title, variant.title !== "Default Title" ? variant.title : null].filter(Boolean).join(" - ");
    return savedTitles.get(String(variantId))?.title || null;
  };

  const topProducts = topAnalytics.map(item => {
    const variant = variantsById.get(String(item.variantId));
    const saved = savedTitles.get(String(item.variantId));
    return {
      id: item.variantId,
      title: titleFor(item.variantId) || "Deleted or missing product",
      image: variant?.image?.url || variant?.product?.featuredImage?.url || saved?.image || null,
      price: variant?.price ?? null,
      count: item._count.variantId,
      orders: purchasesByVariant.get(item.variantId) || 0,
      stock: stockStatus(variant),
    };
  });
  const recentActivity = recent.map(row => ({
    id: row.id, eventType: row.eventType, productId: row.productId, variantId: row.variantId,
    createdAt: row.createdAt, productTitle: titleFor(row.variantId),
    shopper: row.wishlist ? (row.wishlist.customerId ? "customer" : "guest") : null,
  }));

  return {
    currency,
    stats: {
      totalWishlists,
      totalItems,
      guestSessions,
      totalPurchases,
      totalAdds,
      totalCarts,
      // Views still waiting to be moved into the daily totals are in Analytics until then.
      totalViews: (events.VIEW || 0) + dailyViews,
      conversion: totalAdds > 0 ? Math.round((totalPurchases / totalAdds) * 100) : 0,
    },
    previous,
    topProducts,
    recentActivity,
    trend,
    overview,
    revenue,
    roadmapFeaturesEnabled,
    integrations: {
      klaviyoConnected: Boolean(appSettings?.klaviyoPrivateKey),
      flowEnabled: Boolean(appSettings?.shopifyFlowEnabled),
      recoveryEnabled: Boolean(appSettings?.recoveryEnabled),
    },
  };
}
