import assert from "node:assert/strict";
import test from "node:test";
import { load, fixture } from "./helpers/modules.mjs";
import { loadReports, previousTotals, reportWindow } from "../app/utils/reports.js";
import { viewDayRange, convertRawViews, pruneViewDays, VARIANT_VIEW_DAYS, STORE_VIEW_DAYS } from "../app/utils/product-views.js";

const SHOP = "a.myshopify.com";
const plain = value => JSON.parse(JSON.stringify(value));
// A fresh copy of the module (its own waiting counts) for each recording test.
const freshViews = () => load("app/utils/product-views.js", {}, { setTimeout, clearTimeout });
// Records each raw SQL statement: its text and its values.
function rawRecorder({ failTable = null } = {}) {
  const statements = [];
  const client = {
    $executeRaw: async (strings, ...values) => {
      const sql = strings.join("?");
      if (failTable && sql.includes(`INSERT INTO "${failTable}"`)) { failTable = null; throw Object.assign(new Error("offline"), { code: "P1001" }); }
      statements.push({ sql, values: plain(values) });
      return 1;
    },
  };
  return { client, statements };
}

test("each N-day period counts N whole days, and periods next to each other never share a day", () => {
  const to = new Date("2026-12-18T15:00:00Z"), from = new Date(to.getTime() - 30 * 86400000);
  const current = viewDayRange(from, to);
  assert.equal(current.gte.toISOString(), "2026-11-19T00:00:00.000Z");
  assert.equal(current.lte.toISOString(), "2026-12-18T00:00:00.000Z");
  const previous = viewDayRange(new Date(from.getTime() - 30 * 86400000), from, true);
  assert.equal(previous.gte.toISOString(), "2026-10-20T00:00:00.000Z");
  assert.equal(previous.lte.toISOString(), "2026-11-18T00:00:00.000Z");
  const days = range => Math.round((range.lte - range.gte) / 86400000) + 1;
  assert.equal(days(current), 30); assert.equal(days(previous), 30);
  // A custom range of whole days, ending before midnight of its last day.
  const custom = viewDayRange(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-08T00:00:00Z"), true);
  assert.deepEqual([custom.gte.toISOString(), custom.lte.toISOString()], ["2026-12-01T00:00:00.000Z", "2026-12-07T00:00:00.000Z"]);
});

test("views wait in memory and are written as daily totals, two statements for many views", async () => {
  const views = await freshViews();
  const { client, statements } = rawRecorder();
  const now = Date.parse("2026-12-18T10:00:00Z");
  for (let i = 0; i < 5; i++) views.recordView(client, SHOP, "22", now);
  views.recordView(client, SHOP, "33", now);
  views.recordView(client, "b.myshopify.com", "22", now);
  views.recordView(client, SHOP, "22", Date.parse("2026-12-19T00:00:01Z"));
  assert.equal(statements.length, 0);
  assert.equal(views.pendingViewCount(), 8);
  assert.equal(await views.flushViews(), 8);
  assert.equal(statements.length, 2);
  const [variants, stores] = statements;
  assert.match(variants.sql, /INSERT INTO "VariantViewDay"[\s\S]*ON CONFLICT \("shop", "variantId", "day"\) DO UPDATE SET "views" = "VariantViewDay"\."views" \+ EXCLUDED\."views"/);
  const variantRows = variants.values[0].map((shop, i) => [shop, variants.values[1][i], variants.values[2][i], variants.values[3][i]]);
  assert.deepEqual(variantRows.sort(), [["a.myshopify.com", "22", "2026-12-18", 5], ["a.myshopify.com", "22", "2026-12-19", 1], ["a.myshopify.com", "33", "2026-12-18", 1], ["b.myshopify.com", "22", "2026-12-18", 1]]);
  assert.match(stores.sql, /INSERT INTO "ProductViewDay"[\s\S]*"ProductViewDay"\."views" \+ EXCLUDED\."views"/);
  const storeRows = stores.values[0].map((shop, i) => [shop, stores.values[1][i], stores.values[2][i]]);
  assert.deepEqual(storeRows.sort(), [["a.myshopify.com", "2026-12-18", 6], ["a.myshopify.com", "2026-12-19", 1], ["b.myshopify.com", "2026-12-18", 1]]);
  assert.equal(views.pendingViewCount(), 0);
  assert.equal(await views.flushViews(), 0);
  assert.equal(statements.length, 2);
});

test("a failed write keeps its counts for the next try without counting the other table twice", async () => {
  const views = await freshViews();
  const { client, statements } = rawRecorder({ failTable: "VariantViewDay" });
  views.recordView(client, SHOP, "22", Date.parse("2026-12-18T10:00:00Z"));
  views.recordView(client, SHOP, "22", Date.parse("2026-12-18T11:00:00Z"));
  await views.flushViews();
  // The store total was written; the per-variant counts wait.
  assert.deepEqual(statements.map(row => row.sql.match(/INSERT INTO "(\w+)"/)[1]), ["ProductViewDay"]);
  assert.deepEqual(statements[0].values.at(-1), [2]);
  await views.flushViews();
  assert.deepEqual(statements.map(row => row.sql.match(/INSERT INTO "(\w+)"/)[1]), ["ProductViewDay", "VariantViewDay"]);
  assert.deepEqual(statements[1].values.at(-1), [2]);
  await views.flushViews();
  assert.equal(statements.length, 2);
});

test("views recorded the old way move into daily totals an hour at a time, each in one statement", async () => {
  const oldest = ["2026-12-07T10:15:00Z", "2026-12-07T11:59:00Z", null];
  const statements = [];
  const client = {
    analytics: { findFirst: async ({ where, orderBy }) => { assert.deepEqual(plain(where), { shop: SHOP, eventType: "VIEW" }); assert.deepEqual(plain(orderBy), { createdAt: "asc" }); const next = oldest.shift(); return next ? { createdAt: new Date(next) } : null; } },
    $queryRaw: async (strings, ...values) => { statements.push({ sql: strings.join("?"), values }); return [{ moved: 1500 }]; },
  };
  const moved = await convertRawViews(client, [SHOP], { now: new Date("2026-12-18T12:00:00Z") });
  assert.equal(moved, 3000);
  assert.equal(statements.length, 2);
  const [first, second] = statements;
  // Delete and both inserts are one statement, so a view is never lost or counted twice.
  assert.match(first.sql, /WITH moved AS \(\s*DELETE FROM "Analytics"[\s\S]*INSERT INTO "VariantViewDay"[\s\S]*INSERT INTO "ProductViewDay"[\s\S]*SELECT COUNT\(\*\)::int AS moved FROM moved/);
  assert.deepEqual(first.values.slice(0, 3), [SHOP, "2026-12-07T10:00:00.000Z", "2026-12-07T11:00:00.000Z"]);
  assert.deepEqual(second.values.slice(1, 3), ["2026-12-07T11:00:00.000Z", "2026-12-07T12:00:00.000Z"]);
  // Per-variant counts are kept only for the last 180 days; store totals for every day.
  assert.ok(first.values.includes(new Date(Date.UTC(2026, 11, 18) - VARIANT_VIEW_DAYS * 86400000).toISOString()));
  // It stops when its time is used up and carries on next run.
  let time = 0;
  const busy = { analytics: { findFirst: async () => ({ createdAt: new Date("2026-12-07T10:00:00Z") }) }, $queryRaw: async () => { time += 6000; return [{ moved: 10 }]; } };
  assert.equal(await convertRawViews(busy, [SHOP], { budgetMs: 15000, clock: () => time }), 30);
});

test("old daily totals are deleted after their keeping period, sooner for a store's shorter data policy", async () => {
  const deletes = [];
  const table = name => ({ deleteMany: async ({ where }) => { deletes.push([name, plain(where)]); return { count: 2 }; } });
  const now = new Date("2026-12-18T12:00:00Z");
  const result = await pruneViewDays({ variantViewDay: table("variant"), productViewDay: table("store") }, now, [{ shop: SHOP, activityDays: 30 }, { shop: "b.myshopify.com", activityDays: 365 }]);
  const day = days => new Date(Date.UTC(2026, 11, 18) - days * 86400000).toISOString();
  assert.deepEqual(deletes, [
    ["variant", { day: { lt: day(VARIANT_VIEW_DAYS) } }],
    ["store", { day: { lt: day(STORE_VIEW_DAYS) } }],
    ["variant", { shop: SHOP, day: { lt: day(30) } }],
    ["store", { shop: SHOP, day: { lt: day(30) } }],
    // 365 days is longer than per-variant views are kept anyway, but shorter than store totals.
    ["store", { shop: "b.myshopify.com", day: { lt: day(365) } }],
  ]);
  assert.deepEqual(result, { variants: 4, stores: 6 });
});

// Reports read views from the daily totals plus any old rows not yet moved.
function reportDb({ rawViews = 0, days = [], variants = [], captured = [] } = {}) {
  return {
    analytics: {
      groupBy: async query => {
        if (query.by.length === 1 && query.by[0] === "eventType") return [{ eventType: "VIEW", _count: { _all: rawViews } }, { eventType: "ADD", _count: { _all: 4 } }];
        if (query.by.length === 1) return query.where.eventType === "ADD" ? [{ variantId: "22", _count: { variantId: 4 } }] : [];
        if (query.by.includes("productId")) return [{ eventType: "ADD", productId: "11", variantId: "22", currency: null, _count: { _all: 4, netRevenue: 0 }, _sum: {} }];
        return [];
      },
      findMany: async () => [],
    },
    wishlistItem: { groupBy: async () => [], findMany: async () => [] },
    productViewDay: {
      findMany: async ({ where }) => { captured.push(["days", where]); return days.filter(row => row.day >= where.day.gte && row.day <= where.day.lte); },
      aggregate: async ({ where }) => { captured.push(["sum", where]); return { _sum: { views: days.filter(row => row.day >= where.day.gte && row.day <= where.day.lte).reduce((sum, row) => sum + row.views, 0) } }; },
    },
    variantViewDay: { groupBy: async ({ where }) => { captured.push(["variants", where]); return variants; } },
  };
}

test("Reports count views from daily totals: headline, chart, product rows and the period before agree", async () => {
  const now = new Date("2026-12-18T15:00:00Z");
  const window = reportWindow(new URLSearchParams("days=7"), now);
  const day = text => new Date(`${text}T00:00:00Z`);
  // 2026-12-11 is the chart's first (partial) day; the 7 counted days are 12-12 to 12-18.
  const days = [{ day: day("2026-12-11"), views: 1000 }, { day: day("2026-12-12"), views: 10 }, { day: day("2026-12-18"), views: 5 }];
  const captured = [];
  const report = await loadReports(reportDb({ rawViews: 3, days, variants: [{ variantId: "22", _sum: { views: 7 } }], captured }), SHOP, window, now);
  assert.equal(report.totals.VIEW, 10 + 5 + 3);
  assert.equal(report.trend.days[0].date, "2026-12-11");
  assert.equal(report.trend.days[0].views, 1000);
  assert.equal(report.trend.days.at(-1).views, 5);
  const product = report.products.find(row => row.variantId === "22");
  assert.deepEqual([product.productId, product.views, product.adds], ["11", 7, 4]);
  const variantQuery = captured.find(([kind]) => kind === "variants")[1];
  assert.deepEqual(plain(variantQuery), { shop: SHOP, variantId: { in: ["22"] }, day: { gte: "2026-12-12T00:00:00.000Z", lte: "2026-12-18T00:00:00.000Z" } });
  assert.equal(report.productViewsFrom, null);
  // The period before counts its own 7 days: 12-05 to 12-11, so 12-11 is counted there.
  const previous = await previousTotals(reportDb({ days }), SHOP, window);
  assert.equal(previous.VIEW, 1000);
  // A year: product views are kept 180 days, and the report says from when.
  const year = await loadReports(reportDb({ days }), SHOP, reportWindow(new URLSearchParams("days=365"), now), now);
  assert.equal(year.productViewsFrom, new Date(Date.UTC(2026, 11, 18) - VARIANT_VIEW_DAYS * 86400000).toISOString());
  assert.equal(year.totals.VIEW, 1015);
});

test("page loads read a shopper's list without the store-wide lock; only a real merge locks", async () => {
  const f = fixture();
  const api = await load("app/routes/api.wishlist.jsx", f.mocks);
  const get = (customerId, sessionId = "guest_12345678901234567890", userAgent = "Mozilla/5.0 Safari/604.1") => api.loader({ request: new Request(`https://app.test/api/wishlist?shop=${SHOP}&logged_in_customer_id=${customerId || ""}&sessionId=${sessionId}`, { headers: { "User-Agent": userAgent } }) });
  f.state.wishlists.push({ id: "guest-list", shop: SHOP, customerId: null, sessionId: "guest_12345678901234567890" });
  f.state.items.push({ id: "i1", wishlistId: "guest-list", productId: "11", variantId: "22" });
  const guest = await get(null);
  assert.equal(guest.data.wishlistId, "guest-list");
  assert.equal(f.state.locks, 0);
  const otherBrowser = await get("42", "guest_abcdefghijabcdefghij");
  assert.equal(otherBrowser.data.wishlistId, null);
  assert.equal(f.state.locks, 0);
  // Signed in with this browser's guest list: merged under the lock.
  const merged = await get("42");
  assert.equal(f.state.locks, 1);
  assert.equal(f.state.wishlists.find(row => row.id === merged.data.wishlistId).customerId, "42");
  assert.deepEqual(merged.data.items.map(item => item.variantId), ["22"]);
  // Search engines get an empty list before any sign-in check or database read.
  f.db.wishlist.findFirst = () => assert.fail("bots must not reach the database");
  const bot = await get(null, "guest_12345678901234567890", "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) Chrome/131.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
  assert.deepEqual(plain(bot.data), { items: [], wishlistId: null });
});

test("a signed-in customer's metafield is written on page loads only when the saved list changed", async () => {
  const f = fixture();
  const writes = [];
  f.admin.graphql = async (query, options) => {
    if (query.includes("metafieldsSet")) { writes.push(options.variables.metafields[0].value); return { json: async () => ({ data: { metafieldsSet: { userErrors: [] } } }) }; }
    return { json: async () => ({ data: {} }) };
  };
  const api = await load("app/routes/api.wishlist.jsx", f.mocks);
  const get = () => api.loader({ request: new Request(`https://app.test/api/wishlist?shop=${SHOP}&logged_in_customer_id=42&sessionId=guest_abcdefghijabcdefghij`) });
  f.state.wishlists.push({ id: "w1", shop: SHOP, customerId: "42", sessionId: null });
  f.state.items.push({ id: "i1", wishlistId: "w1", productId: "11", variantId: "22" });
  await get(); await get(); await get();
  assert.deepEqual(writes, ["22"]);
  f.state.items.push({ id: "i2", wishlistId: "w1", productId: "11", variantId: "33" });
  await get();
  assert.deepEqual(writes, ["22", "22,33"]);
  // A write Shopify rejects is tried again on the next page load.
  f.state.items.pop();
  f.admin.graphql = async (query, options) => { writes.push(`rejected:${options.variables.metafields[0].value}`); return { json: async () => ({ data: { metafieldsSet: { userErrors: [{ message: "no" }] } } }) }; };
  await get(); await get();
  assert.deepEqual(writes, ["22", "22,33", "rejected:22", "rejected:22"]);
});
