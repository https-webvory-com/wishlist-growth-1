import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import ts from "typescript";
import { load, root } from "./helpers/modules.mjs";
import { csv, dailyTrend, loadReports, previousTotals, reportRows, reportWindow, screenReport, summarizeReports } from "../app/utils/reports.js";

// Daily product-view tables (app/utils/product-views.js); empty unless a test gives rows.
const withViews = (db, { days = [], variants = [] } = {}) => ({
  productViewDay: {
    findMany: async () => days,
    aggregate: async () => ({ _sum: { views: days.reduce((sum, row) => sum + row.views, 0) } }),
  },
  variantViewDay: { groupBy: async () => variants },
  ...db,
});

test("report period boundaries are deterministic and invalid windows are rejected", () => {
  const now = new Date("2026-10-27T12:00:00Z");
  const window = reportWindow(new URLSearchParams("days=7"), now);
  assert.equal(window.from.toISOString(), "2026-10-20T12:00:00.000Z");
  assert.equal(window.to, now);
  for (const days of ["0", "-1", "all", "7 OR 1=1", "1000000000"]) assert.throws(() => reportWindow(new URLSearchParams({ days })), error => error.status === 400);
});

test("scheduled report links freeze the activity window and reject future/ancient dates", () => {
  const now = new Date("2026-10-27T12:00:00Z");
  const window = reportWindow(new URLSearchParams({ days: "7", asOf: "2026-10-20T12:00:00Z" }), now);
  assert.equal(window.from.toISOString(), "2026-10-13T12:00:00.000Z");
  for (const asOf of ["bad", "2027-01-01", "2020-01-01"]) assert.throws(() => reportWindow(new URLSearchParams({ asOf }), now), error => error.status === 400);
});

test("report arithmetic preserves currencies and distinguishes behavioral segments", () => {
  const events = [
    ["VIEW", "v1", "w1", 10, null, null], ["ADD", "v1", "w1", 4, null, null], ["ADD_TO_CART", "v1", "w1", 2, null, null],
    ["PURCHASE", "v1", "w1", 1, "USD", "0.100001"], ["PURCHASE", "v1", "w1", 1, "USD", "0.200001"], ["PURCHASE", "v1", "w1", 1, "EUR", "5"],
    ["ADD", "v2", "w2", 3, null, null], ["ADD_TO_CART", "v2", "w2", 1, null, null], ["ADD", "v3", "w3", 4, null, null], ["ADD", "v4", "w4", 1, null, null],
  ].map(([eventType, variantId, wishlistId, count, currency, revenue]) => ({ eventType, productId: "p1", variantId, wishlistId, currency, _count: { _all: count }, _sum: { revenue } }));
  const report = summarizeReports(events, [{ variantId: "v1", count: 6, inventory: 0, title: "Dress" }], 7);
  assert.equal(report.totals.PURCHASE, 3);
  assert.equal(report.funnel.saveToCart, 25);
  assert.deepEqual(report.products.find(row => row.variantId === "v1").revenue, [{ currency: "EUR", amount: "5.000000" }, { currency: "USD", amount: "0.300002" }]);
  const segments = Object.fromEntries(report.customers.map(row => [row.wishlistId, row.segment]));
  assert.equal(segments.w1, "Purchaser"); assert.equal(segments.w2, "High intent"); assert.equal(segments.w3, "Multiple saved products"); assert.equal(segments.w4, "Wishlist without purchase");
  assert.equal(report.inventory[0].outOfStock, true);
  assert.equal(report.inventory[0].dailySaveRate, 0.57);
  assert.equal(reportRows(report, "products").length, 6);
  assert.throws(() => reportRows(report, "unknown"), error => error.status === 400);
});

test("empty reports avoid invalid percentages and preserve unknown inventory", () => {
  const report = summarizeReports([], [{ variantId: "v", inventory: null, count: 1 }], 30);
  assert.equal(report.funnel.saveToCart, 0); assert.equal(report.inventory[0].outOfStock, false);
  assert.equal(reportRows(report, "customers").length, 1);
});

test("restock review suggestions never turn unknown stock or saved intent into forecast sales", () => {
  const report = summarizeReports([], [{ variantId: "unknown", count: 5, inventory: null }, { variantId: "out", count: 5, inventory: -2 }, { variantId: "low", count: 5, inventory: 2 }, { variantId: "enough", count: 5, inventory: 8 }], 30);
  assert.equal(report.inventory[0].savedCoverageGap, null); assert.equal(report.inventory[0].restockReview, "Check inventory");
  assert.equal(report.inventory[1].savedCoverageGap, 5); assert.equal(report.inventory[1].restockReview, "Review restocking");
  assert.equal(report.inventory[2].savedCoverageGap, 3); assert.equal(report.inventory[2].restockReview, "Review saved demand");
  assert.equal(report.inventory[3].savedCoverageGap, 0); assert.equal(report.inventory[3].restockReview, "Monitor");
  assert.equal(reportRows(report, "inventory")[0].at(-1), "Restock review");
});

test("size/color demand uses authoritative option metadata and reports unclassified historical demand", () => {
  const report = summarizeReports([], [
    { variantId: "v1", count: 3, inventory: 0, options: [{ name: "Size", value: "Small" }, { name: "Color", value: "Red" }, { name: "Color", value: "Red" }] },
    { variantId: "v2", count: 2, inventory: 4, options: [{ name: "Size", value: "Small" }, { name: "Color", value: "Blue" }] },
    { variantId: "v3", count: 4, inventory: null, title: "Red/Small (must not be parsed)" },
  ], 30);
  const size = report.optionDemand.find(row => row.option === "Size");
  assert.equal(size.saved, 5); assert.equal(size.outOfStock, 3); assert.equal(size.variants, 2);
  assert.equal(report.optionDemand.find(row => row.value === "Red").saved, 3);
  assert.equal(report.unclassifiedDemand, 4); assert.equal(reportRows(report, "options").length, 4);
});

test("paid/refund exports retain exact amounts and disclose unreconciled events", () => {
  const report = summarizeReports([{ eventType: "PURCHASE", productId: "11", variantId: "22", wishlistId: "w1", currency: "USD", _count: { _all: 3, netRevenue: 2 }, _sum: { revenue: "30.000003", netRevenue: "15.000002", refundedRevenue: "5.000001" } }], [], 30);
  assert.deepEqual(report.products[0].netRevenue, [{ currency: "USD", amount: "15.000002" }]);
  assert.equal(report.products[0].unreconciled, 1); assert.equal(report.customers[0].unreconciled, 1);
  const rows = reportRows(report, "products");
  assert.equal(rows[1][9], "15.000002"); assert.equal(rows[1][10], "5.000001"); assert.equal(rows[1][11], 1);
  assert.equal(reportRows(report, "customers")[1].at(-1), 1);
});

test("CSV escapes quotes, embedded newlines, unicode and formula injection", () => {
  const result = csv([["Title", "Amount"], ['Dress "red", silk\nNext', 12], ["=HYPERLINK(1)", "  +1"], ["@SUM(A1)", "-2"], ["مرحبا", null]]);
  assert.ok(result.startsWith("\uFEFF")); assert.ok(result.includes('"Dress ""red"", silk\nNext"'));
  assert.ok(result.includes('"\'=HYPERLINK(1)"')); assert.ok(result.includes('"\'  +1"')); assert.ok(result.includes('"\'@SUM(A1)"'));
  assert.ok(result.includes('"مرحبا",""'));
});

test("report queries isolate every source by shop and apply event dates", async () => {
  const calls = [];
  const capture = result => async query => { calls.push(query); return result; };
  const db = { analytics: { groupBy: capture([]), findMany: capture([]) }, wishlistItem: { groupBy: capture([{ productId: "p", variantId: "v", _count: { _all: 1 }, _max: { id: "item-1" } }]), findMany: capture([]) } };
  const window = reportWindow(new URLSearchParams());
  await loadReports(withViews(db), "a.myshopify.com", window);
  // Totals per event type, most-saved and most-bought variants, shoppers, saved stock, cohorts, snapshots.
  for (const index of [0, 1, 2, 3, 5]) { assert.equal(calls[index].where.shop, "a.myshopify.com"); assert.equal(calls[index].where.createdAt.gte, window.from); assert.equal(calls[index].where.createdAt.lte, window.to); }
  assert.deepEqual(calls[0].by, ["eventType"]);
  assert.equal(calls[1].where.eventType, "ADD");
  assert.equal(calls[2].where.eventType, "PURCHASE");
  assert.equal(calls[4].where.wishlist.shop, "a.myshopify.com");
  assert.equal(calls[5].take, 20001);
  assert.equal(calls[6].where.wishlist.shop, "a.myshopify.com");
  assert.deepEqual(calls[6].where.id.in, ["item-1"]);
  assert.equal(calls[6].distinct, undefined);
});

test("product rows cover only the most-saved and most-bought variants, while totals count everything", async () => {
  const queries = [];
  const saved = Array.from({ length: 2001 }, (_, index) => ({ variantId: `v${index}`, _count: { variantId: 1 } }));
  const db = {
    analytics: {
      groupBy: async query => {
        queries.push(query);
        if (query.by.length === 1 && query.by[0] === "eventType") return [{ eventType: "VIEW", _count: { _all: 900000 } }, { eventType: "ADD", _count: { _all: 5000 } }];
        if (query.by.length === 1 && query.where.eventType === "ADD") return saved.slice(0, query.take);
        if (query.by.length === 1 && query.where.eventType === "PURCHASE") return [{ variantId: "bought-only", _count: { variantId: 1 } }];
        if (query.by.includes("variantId")) return query.where.variantId.in.map(variantId => ({ eventType: "ADD", productId: "p", variantId, currency: null, _count: { _all: 1, netRevenue: 0 }, _sum: {} }));
        return [];
      },
      findMany: async () => [],
    },
    wishlistItem: { groupBy: async () => [], findMany: async () => [] },
  };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.equal(report.totals.VIEW, 900000);
  assert.equal(report.totals.ADD, 5000);
  assert.equal(report.products.length, 2001);
  assert.ok(report.products.some(row => row.variantId === "bought-only"));
  assert.ok(!report.products.some(row => row.variantId === "v2000"));
  assert.equal(report.productsTruncated, true);
  const detail = queries.filter(query => query.by.includes("variantId") && query.by.length > 1);
  assert.deepEqual(detail.map(query => query.where.variantId.in.length), [1000, 1000, 1]);
  const shoppers = queries.find(query => query.by.includes("wishlistId"));
  assert.deepEqual(JSON.parse(JSON.stringify(shoppers.where.eventType)), { in: ["ADD", "ADD_TO_CART", "PURCHASE"] });
});

test("the Reports screen keeps every shopper group count but sends only each group's top shoppers", () => {
  const customers = [
    ...Array.from({ length: 5 }, (_, index) => ({ wishlistId: `b${index}`, segment: "Purchaser", adds: 9 })),
    ...Array.from({ length: 2 }, (_, index) => ({ wishlistId: `s${index}`, segment: "Wishlist without purchase", adds: 1 })),
  ];
  const screen = screenReport({ customers, totals: {} }, 3);
  assert.equal(screen.customers.length, 5);
  assert.deepEqual(screen.customerGroups, { Purchaser: 5, "Wishlist without purchase": 2 });
  assert.equal(screen.customerTotal, 7);
  assert.equal(screen.customersTruncated, true);
  assert.equal(screenReport({ customers }, 10).customersTruncated, false);
});

test("reports never group events by customer and product together, and run queries one at a time", async () => {
  const groupings = [];
  let open = 0, maxOpen = 0;
  const track = result => async query => { open++; maxOpen = Math.max(maxOpen, open); await new Promise(resolve => setTimeout(resolve, 1)); open--; if (query.by) groupings.push(query.by); return result; };
  const db = { analytics: { groupBy: track([]), findMany: track([]) }, wishlistItem: { groupBy: track([]), findMany: track([]) } };
  await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams("days=365")));
  assert.equal(maxOpen, 1);
  for (const by of groupings) assert.ok(!(by.includes("wishlistId") && by.includes("variantId")), `grouping ${by} creates one row per customer per product`);
});

test("customers from per-wishlist events match customers derived from per-customer-and-variant events", () => {
  const row = (eventType, variantId, wishlistId, count, currency = null, netCount = 0, net = null) => ({ eventType, productId: "p", variantId, wishlistId, currency, _count: { _all: count, netRevenue: netCount }, _sum: { revenue: net, netRevenue: net, refundedRevenue: null } });
  const detailed = [row("VIEW", "v1", "w1", 9), row("ADD", "v1", "w1", 2), row("ADD", "v2", "w1", 1), row("ADD_TO_CART", "v2", "w1", 1), row("PURCHASE", "v1", "w1", 2, "USD", 1, "10.5"), row("PURCHASE", "v2", "w1", 1, "USD", 1, "4.25"), row("VIEW", "v1", "w2", 3), row("ADD", "v3", null, 5)];
  const byWishlist = new Map();
  for (const event of detailed.filter(event => event.wishlistId)) {
    const key = [event.eventType, event.wishlistId, event.currency].join("|");
    const merged = byWishlist.get(key) || { ...event, variantId: undefined, productId: undefined, _count: { _all: 0, netRevenue: 0 }, _sum: { revenue: null, netRevenue: null, refundedRevenue: null } };
    merged._count._all += event._count._all; merged._count.netRevenue += event._count.netRevenue;
    if (event._sum.revenue != null) merged._sum.revenue = merged._sum.netRevenue = String(Number(merged._sum.revenue || 0) + Number(event._sum.revenue));
    byWishlist.set(key, merged);
  }
  const before = summarizeReports(detailed, [], 30);
  const after = summarizeReports(detailed, [], 30, [...byWishlist.values()]);
  assert.deepEqual(after.customers, before.customers);
  assert.deepEqual(after.products, before.products);
  assert.deepEqual(after.totals, before.totals);
});

test("reports read one product snapshot per saved variant, in batches, never every saved item", async () => {
  const batches = [];
  const groups = Array.from({ length: 1201 }, (_, index) => ({ productId: "p", variantId: `v${index}`, _count: { _all: 2 }, _max: { id: `item-${index}` } }));
  const db = { analytics: { groupBy: async () => [], findMany: async () => [] }, wishlistItem: { groupBy: async () => groups, findMany: async query => { batches.push(query.where.id.in.length); return []; } } };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.deepEqual(batches, [500, 500, 201]);
  assert.equal(report.inventory.length, 1201);
});

test("oversized cohort scans cannot export misleading partial counts", async () => {
  const db = { analytics: { groupBy: async () => [], findMany: async () => Array.from({ length: 20001 }, () => ({})) }, wishlistItem: { groupBy: async () => [], findMany: async () => [] } };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.equal(report.cohorts.available, false);
  assert.throws(() => reportRows(report, "cohorts"), error => error.status === 409);
  assert.equal(reportRows(report, "products").length, 1);
});

test("cohort download route authenticates, fixes the cutoff and protects CSV and Excel exports", async () => {
  let oversized = false, denied = false, authenticated = 0;
  class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : ["2026-11-30T13:00:00Z"])); } }
  const queries = [];
  const db = { ...withViews({}), analytics: { groupBy: async () => [], findMany: async query => {
    queries.push(query); return oversized ? Array.from({ length: 20001 }, () => ({})) : [{ wishlistId: "fixture-owner", variantId: "11", eventType: "ADD", createdAt: "2026-11-02T12:00:00Z" }];
  } }, wishlistItem: { groupBy: async () => [], findMany: async () => [] } };
  const api = await load("app/routes/app.reports.jsx", {
    "react-router": { Link() {}, useLoaderData() {}, Form() {} }, "react/jsx-runtime": { jsx() {}, jsxs() {}, Fragment: Symbol.for("react.fragment") },
    "../styles/analytics.css?url": { default: "analytics.css" },
    [path.join(root, "app/shopify.server.js")]: { authenticate: { admin: async () => { authenticated++; if (denied) throw new Response("Denied", { status: 403 }); return { session: { shop: "a.myshopify.com" } }; } } },
    [path.join(root, "app/db.server.js")]: { default: db },
  }, { Buffer, Date: FixedDate }, { transform: (source, filename) => filename.endsWith(".jsx") ? ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext } }).outputText : source });
  const run = format => api.loader({ request: new Request(`https://app.test/app/reports?download=cohorts&format=${format}&days=30&asOf=2026-11-30T12:00:00Z&shop=spoof.myshopify.com`) });
  const response = await run("csv");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const body = await response.text(); assert.match(body, /Wishlist activity retention/); assert.match(body, /2026-11-30T12:00:00.000Z/); assert.doesNotMatch(body, /fixture-owner/);
  const excel = await run("xlsx"); assert.match(excel.headers.get("Content-Type"), /spreadsheetml/); assert.equal(Buffer.from(await excel.arrayBuffer()).subarray(0, 2).toString(), "PK");
  assert.ok(queries.every(query => query.where.shop === "a.myshopify.com" && query.where.createdAt.lte.toISOString() === "2026-11-30T12:00:00.000Z"));
  oversized = true; await assert.rejects(run("csv"), error => error.status === 409);
  denied = true; await assert.rejects(run("csv"), error => error.status === 403);
  assert.equal(queries.length, 3); assert.equal(authenticated, 4);
});

test("reports treat stock of 0 as sold out only when the variant can no longer be bought", async () => {
  const snapshot = (variantId, lastInventoryCount, available, extra = {}) => ({ variantId, lastInventoryCount, variantItem: { product_title: `Dress ${variantId}`, variant_title: "Red / S", product_image: "https://cdn.shopify.com/a.jpg", available, options: [{ name: "Size", value: "S" }], ...extra } });
  const db = {
    analytics: { groupBy: async () => [], findMany: async () => [] },
    wishlistItem: {
      groupBy: async () => ["sold", "untracked", "low", "unknown"].map(variantId => ({ productId: `p-${variantId}`, variantId, _count: { _all: 3 }, _max: { id: `item-${variantId}` } })),
      findMany: async () => [snapshot("sold", 0, false), snapshot("untracked", 0, true), snapshot("low", 1, true), { variantId: "unknown", lastInventoryCount: null, variantItem: { product_title: "Dress unknown", variant_title: "Default Title" } }],
    },
  };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams("days=7")));
  const status = Object.fromEntries(report.inventory.map(row => [row.variantId, [row.restockReview, row.inventory, row.outOfStock]]));
  assert.deepEqual(status.sold, ["Review restocking", 0, true]);
  assert.deepEqual(status.untracked, ["Check inventory", null, false]);
  assert.deepEqual(status.low, ["Review saved demand", 1, false]);
  assert.deepEqual(status.unknown, ["Check inventory", null, false]);
  assert.equal(report.optionDemand.find(row => row.value === "S").outOfStock, 3);
  assert.deepEqual(report.catalog.sold, { title: "Dress sold", variant: "Red / S", image: "https://cdn.shopify.com/a.jpg" });
  assert.deepEqual(report.catalog.unknown, { title: "Dress unknown", variant: null, image: null });
});

test("reports build a daily chart from loaded events and compare with the period before", async () => {
  const window = { from: new Date("2026-11-01T12:00:00Z"), to: new Date("2026-11-03T12:00:00Z"), days: 2 };
  const trend = dailyTrend([
    { eventType: "VIEW", createdAt: "2026-11-01T13:00:00Z" }, { eventType: "ADD", createdAt: "2026-11-02T01:00:00Z" },
    { eventType: "ADD", createdAt: "2026-11-02T23:00:00Z" }, { eventType: "PURCHASE", createdAt: "2026-11-03T08:00:00Z" },
    { eventType: "REMOVE", createdAt: "2026-11-03T09:00:00Z" },
  ], window);
  assert.deepEqual(trend.days, [
    { date: "2026-11-01", views: 1, saves: 0, carts: 0, orders: 0 },
    { date: "2026-11-02", views: 0, saves: 2, carts: 0, orders: 0 },
    { date: "2026-11-03", views: 0, saves: 0, carts: 0, orders: 1 },
  ]);
  let query;
  const totals = await previousTotals(withViews({ analytics: { groupBy: async input => { query = input; return [{ eventType: "ADD", _count: { _all: 4 } }, { eventType: "REMOVE", _count: { _all: 9 } }]; } } }), "a.myshopify.com", window);
  assert.deepEqual(totals, { VIEW: 0, ADD: 4, ADD_TO_CART: 0, PURCHASE: 0 });
  assert.equal(query.where.shop, "a.myshopify.com");
  assert.equal(query.where.createdAt.gte.toISOString(), "2026-10-30T12:00:00.000Z");
  assert.equal(query.where.createdAt.lt, window.from);
});

test("oversized periods hide the daily chart instead of drawing a partial one", async () => {
  const db = { analytics: { groupBy: async () => [], findMany: async () => Array.from({ length: 20001 }, () => ({ eventType: "ADD", createdAt: "2026-11-02T00:00:00Z" })) }, wishlistItem: { groupBy: async () => [], findMany: async () => [] } };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.equal(report.trend, null);
});

test("restock list keeps the most-saved variants on a large catalog and says when it stops", async () => {
  let stockQuery;
  const groups = Array.from({ length: 5001 }, (_, index) => ({ productId: "p", variantId: `v${index}`, _count: { _all: 1 }, _max: { id: `item-${index}` } }));
  const db = { analytics: { groupBy: async () => [], findMany: async () => [] }, wishlistItem: { groupBy: async query => { stockQuery = query; return groups.slice(0, query.take); }, findMany: async query => query.where.id.in.map(() => ({})) } };
  const report = await loadReports(withViews(db), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.equal(stockQuery.take, 5001);
  assert.equal(JSON.stringify(stockQuery.orderBy), JSON.stringify([{ _count: { variantId: "desc" } }, { variantId: "asc" }]));
  assert.equal(report.inventory.length, 5000);
  assert.equal(report.stockTruncated, true);
  const small = await loadReports(withViews({ ...db, wishlistItem: { ...db.wishlistItem, groupBy: async () => groups.slice(0, 3) } }), "a.myshopify.com", reportWindow(new URLSearchParams()));
  assert.equal(small.stockTruncated, false);
});

test("journey and daily chart read shopper actions only; views per day come from the database", async () => {
  let journeyQuery, rawCalls = 0;
  const base = {
    analytics: { groupBy: async () => [], findMany: async query => { journeyQuery = query; return [{ wishlistId: "w1", variantId: "v1", eventType: "ADD", createdAt: new Date(Date.now() - 86400000) }]; } },
    wishlistItem: { groupBy: async () => [], findMany: async () => [] },
  };
  const today = new Date().toISOString().slice(0, 10);
  const report = await loadReports(withViews({ ...base, $queryRaw: async () => { rawCalls++; return [{ day: today, views: 1234 }]; } }), "a.myshopify.com", reportWindow(new URLSearchParams("days=7")));
  assert.deepEqual(JSON.parse(JSON.stringify(journeyQuery.where.eventType)), { in: ["ADD", "ADD_TO_CART", "PURCHASE", "REMOVE"] });
  assert.equal(rawCalls, 1);
  assert.equal(report.trend.days.find(day => day.date === today).views, 1234);
  assert.equal(report.trend.days.reduce((sum, day) => sum + day.saves, 0), 1);
  // A failing view count leaves the chart without views instead of failing Reports.
  const quiet = console.error; console.error = () => {};
  const fallback = await loadReports(withViews({ ...base, $queryRaw: async () => { throw new Error("no to_char"); } }), "a.myshopify.com", reportWindow(new URLSearchParams("days=7")));
  console.error = quiet;
  assert.equal(fallback.trend.days.reduce((sum, day) => sum + day.views, 0), 0);
});
