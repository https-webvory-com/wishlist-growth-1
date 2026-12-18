import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";

const SHOP = "a.myshopify.com";
const dbPath = path.join(root, "app/db.server.js");

// A tiny in-memory database: each table is a list of rows with a shop.
function memoryDb(tables) {
  const state = Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.map(row => ({ ...row }))]));
  const calls = { transactions: [], deletes: [] };
  const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => {
    if (key === "OR") return value.some(option => matches(row, option));
    if (value && typeof value === "object" && "in" in value) return Array.from(value.in).includes(row[key]);
    if (value && typeof value === "object" && "notIn" in value) return !Array.from(value.notIn).includes(row[key]);
    return row[key] === value;
  });
  const table = name => ({
    findMany: async ({ where, take } = {}) => (state[name] || []).filter(row => matches(row, where)).slice(0, take ?? Infinity),
    findUnique: async ({ where }) => (state[name] || []).find(row => matches(row, where)) || null,
    deleteMany: async ({ where }) => {
      const before = (state[name] || []).length;
      state[name] = (state[name] || []).filter(row => !matches(row, where));
      calls.deletes.push([name, before - state[name].length]);
      return { count: before - state[name].length };
    },
    updateMany: async ({ where, data }) => { const rows = (state[name] || []).filter(row => matches(row, where)); rows.forEach(row => Object.assign(row, data)); return { count: rows.length }; },
    upsert: async ({ where, create, update }) => { const row = (state[name] ||= []).find(item => matches(item, where)); if (row) Object.assign(row, update); else state[name].push({ ...create }); },
  });
  const db = new Proxy({}, { get: (_target, name) => name === "$transaction" ? async (work, options) => { calls.transactions.push(options); return work(db); } : table(name) });
  return { db, state, calls };
}

const rows = (count, make) => Array.from({ length: count }, (_, index) => make(index));

test("uninstall keeps the store's data, stops sending and cancels the plan", async () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const { db, state } = memoryDb({
    session: [{ id: "offline", shop: SHOP }, { id: "other", shop: "b.myshopify.com" }],
    analytics: rows(3, i => ({ id: `a${i}`, shop: SHOP, eventType: "ADD" })),
    wishlist: [{ id: "w1", shop: SHOP }], settings: [{ id: "s1", shop: SHOP }],
    plan: [{ id: "p1", shop: SHOP, planName: "Starter Monthly", status: "ACTIVE" }],
    stockAlertJob: [{ id: "j1", shop: SHOP }], priceDropDigestItem: [{ id: "d1", shop: SHOP }],
    recoveryJob: [{ id: "r1", shop: SHOP, status: "pending" }, { id: "r2", shop: SHOP, status: "sent" }],
    productAlertJob: [{ id: "x1", shop: SHOP, status: "pending" }],
    reportSchedule: [{ id: "rs1", shop: SHOP, enabled: true }],
    adConnection: [], adCampaignDraft: [], adOAuthAttempt: [], adMembership: [], adConsent: [], uninstalledShop: [],
  });
  const api = await load("app/utils/privacy.server.js", { [dbPath]: { default: db } });
  await api.deactivateShop(SHOP, now);
  assert.deepEqual(state.session.map(row => row.id), ["other"]);
  assert.equal(state.analytics.length, 3);
  assert.equal(state.wishlist.length, 1);
  assert.equal(state.settings.length, 1);
  assert.equal(state.plan[0].status, "CANCELLED");
  assert.equal(state.stockAlertJob.length + state.priceDropDigestItem.length, 0);
  assert.deepEqual(state.recoveryJob.map(row => row.status), ["skipped", "sent"]);
  assert.equal(state.productAlertJob[0].status, "skipped");
  assert.equal(state.reportSchedule[0].enabled, false);
  assert.equal(state.uninstalledShop[0].uninstalledAt.getTime(), now.getTime());
  // Running it again (Shopify may repeat the webhook) changes nothing more.
  await api.deactivateShop(SHOP, now);
  assert.equal(state.uninstalledShop.length, 1);
});

test("a quick reinstall keeps the Free plan's lifetime save count", async () => {
  const { db } = memoryDb({ session: [{ id: "offline", shop: SHOP }], analytics: rows(500, i => ({ id: `a${i}`, shop: SHOP, eventType: "ADD" })), plan: [], uninstalledShop: [], adConnection: [], adCampaignDraft: [], adOAuthAttempt: [], adMembership: [], adConsent: [], stockAlertJob: [], priceDropDigestItem: [], recoveryJob: [], productAlertJob: [], reportSchedule: [] });
  const privacy = await load("app/utils/privacy.server.js", { [dbPath]: { default: db } });
  await privacy.deactivateShop(SHOP);
  const plans = await load("app/utils/planLimit.server.js", { [dbPath]: { default: { plan: { findUnique: async () => null }, analytics: { count: async ({ where }) => (await db.analytics.findMany({ where: { shop: where.shop, eventType: where.eventType } })).length } } } });
  const status = await plans.checkPlanLimit(SHOP);
  assert.equal(status.planName, "Free");
  assert.equal(status.isExceeded, true);
});

test("shop redaction deletes a large store in batches, each in its own short transaction", async () => {
  const { db, state, calls } = memoryDb({
    wishlistEvent: rows(1500, i => ({ id: `e${i}`, shop: SHOP })),
    notificationHistory: rows(1500, i => ({ id: `n${i}`, eventId: `e${i}`, customerId: "42" })).concat([{ id: "keep", eventId: "other-event", customerId: "42" }]),
    analytics: rows(2500, i => ({ id: `a${i}`, shop: SHOP })).concat([{ id: "other", shop: "b.myshopify.com" }]),
    wishlist: rows(450, i => ({ id: `w${i}`, shop: SHOP })),
    variantViewDay: rows(2300, i => ({ shop: SHOP, variantId: `v${i % 400}`, day: new Date(Date.UTC(2026, 10, 1 + Math.floor(i / 400))) })).concat([{ shop: "b.myshopify.com", variantId: "v1", day: new Date(Date.UTC(2026, 10, 1)) }]),
    productViewDay: [{ shop: SHOP, day: new Date(Date.UTC(2026, 10, 1)), views: 9 }, { shop: "b.myshopify.com", day: new Date(Date.UTC(2026, 10, 1)), views: 3 }],
    session: [{ id: "s", shop: SHOP }], uninstalledShop: [{ shop: SHOP }],
  });
  const api = await load("app/utils/privacy.server.js", { [dbPath]: { default: db } });
  await api.redactShop(SHOP);
  assert.equal(state.wishlistEvent.length, 0);
  assert.deepEqual(state.notificationHistory.map(row => row.id), ["keep"]);
  assert.deepEqual(state.analytics.map(row => row.id), ["other"]);
  assert.deepEqual(state.variantViewDay.map(row => row.shop), ["b.myshopify.com"]);
  assert.deepEqual(state.productViewDay.map(row => row.shop), ["b.myshopify.com"]);
  assert.equal(state.wishlist.length + state.session.length + state.uninstalledShop.length, 0);
  // Every transaction is bounded, and no single delete removes more than one batch of the big tables.
  assert.ok(calls.transactions.length >= 9);
  assert.ok(calls.transactions.every(options => options?.timeout <= 60000));
  assert.ok(calls.deletes.filter(([name]) => name === "analytics").every(([, count]) => count <= 1000));
  assert.ok(calls.deletes.filter(([name]) => name === "variantViewDay").every(([, count]) => count <= 1000));
  assert.ok(calls.deletes.filter(([name]) => name === "wishlist").every(([, count]) => count <= 200));
  assert.equal(calls.deletes.at(-1)[0], "session");
  // Safe to run again.
  await api.redactShop(SHOP);
});

async function cleanupRoute({ marker, session = false }) {
  const key = "x".repeat(40), calls = { redacted: [], markerRemoved: false };
  const db = {
    uninstalledShop: { findUnique: async () => marker, deleteMany: async () => { calls.markerRemoved = true; } },
    session: { findFirst: async ({ where }) => { assert.equal(where.shop, "gone.myshopify.com"); return session ? { id: "s" } : null; } },
    adConnection: { findFirst: async () => null },
  };
  const api = await load("app/routes/internal.jobs.jsx", {
    [dbPath]: { default: db },
    [path.join(root, "app/utils/privacy.server.js")]: { redactShop: async shop => { calls.redacted.push(shop); } },
    ...Object.fromEntries([["recovery.server.js", "runRecovery"], ["product-alerts.server.js", "runProductAlerts"], ["ad-sync.server.js", "runAudienceSync"], ["report-schedules.server.js", "runReportSchedules"], ["retention.server.js", "applyRetention"], ["price-drop-digest.server.js", "runPriceDropDigests"], ["stock-alerts.server.js", "runStockAlerts"], ["meta-campaign-stops.server.js", "runMetaCampaignStops"]].map(([file, name]) => [path.join(root, "app/utils", file), { [name]: () => assert.fail(`${name} must not run`) }])),
  }, { process: { env: { RECOVERY_CRON_SECRET: key } } });
  const response = await api.action({ request: new Request("https://app.test/internal/jobs", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ shop: "gone.myshopify.com", task: "shop-cleanup" }) }) });
  return { response, calls };
}

test("worker fallback deletes a store 7 days after uninstall when shop/redact never came", async () => {
  const { response, calls } = await cleanupRoute({ marker: { shop: "gone.myshopify.com", uninstalledAt: new Date(Date.now() - 8 * 86400000) } });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.redacted, ["gone.myshopify.com"]);
});

test("worker fallback does nothing before 7 days or without a marker", async () => {
  for (const marker of [null, { shop: "gone.myshopify.com", uninstalledAt: new Date(Date.now() - 2 * 86400000) }]) {
    const { response, calls } = await cleanupRoute({ marker });
    assert.equal(response.status, 404);
    assert.equal(calls.redacted.length, 0);
  }
});

test("a store that installed the app again keeps its data; only the marker goes", async () => {
  const { response, calls } = await cleanupRoute({ marker: { shop: "gone.myshopify.com", uninstalledAt: new Date(Date.now() - 8 * 86400000) }, session: true });
  assert.equal(response.status, 200);
  assert.equal(calls.redacted.length, 0);
  assert.equal(calls.markerRemoved, true);
});

test("a store given Custom Free keeps it after uninstall and reinstall", async () => {
  const { db, state } = memoryDb({ plan: [{ id: "p1", shop: SHOP, planName: "Custom Free", status: "ACTIVE" }], session: [], uninstalledShop: [], adConnection: [], adCampaignDraft: [], adOAuthAttempt: [], adMembership: [], adConsent: [], stockAlertJob: [], priceDropDigestItem: [], recoveryJob: [], productAlertJob: [], reportSchedule: [] });
  const api = await load("app/utils/privacy.server.js", { [dbPath]: { default: db } });
  await api.deactivateShop(SHOP);
  assert.equal(state.plan[0].status, "ACTIVE");
});
