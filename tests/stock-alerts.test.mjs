import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";

// The background sender for sold out / low stock / back in stock alerts. Consent
// (app/utils/email-consent.server.js) and the Flow send (app/utils/flow-alert.server.js) run
// for real here, against a test Shopify that behaves like the real one.
const NOW = new Date("2026-12-10T12:00:00Z");
const SHOP = "a.myshopify.com";
const plain = value => JSON.parse(JSON.stringify(value));

function job(n, { eventType = "out_of_stock", inventory = 0, current = inventory, customerId = "42", createdAgo = 60000, attempts = 0, klaviyoSentAt = null } = {}) {
  return {
    id: `j${n}`, shop: SHOP, itemId: `i${n}`, eventType, productId: `p${n}`, variantId: `v${n}`, title: `Dress ${n}`, variantTitle: "Small", handle: `dress-${n}`, image: "",
    price: 20, inventory, attempts, nextAttemptAt: new Date(NOW.getTime() - 1000), lockedUntil: null, klaviyoSentAt, createdAt: new Date(NOW.getTime() - createdAgo),
    item: { id: `i${n}`, lastInventoryCount: current, wishlist: { id: "w1", shop: SHOP, customerId } },
  };
}

async function fixture({ jobs = [job(1)], flow = true, klaviyoKey = "pk_test", restockAlerts = true, access = true, consent = "SUBSCRIBED", email = "a@example.test", appOptOut = false, metafields = "success", flowSuccess = true, deleteMode = "ok", settingsMode = "default", klaviyoOk = true, recentSends = [] } = {}) {
  const state = { jobs: jobs.map(row => ({ ...row })), klaviyo: [], flow: [], history: [...recentSends], chunks: [], deletes: [], events: 0 };
  const settings = { restockAlerts, shopifyFlowEnabled: flow, klaviyoPrivateKey: klaviyoKey };
  const find = id => state.jobs.find(row => row.id === id);
  const unlocked = (row, now) => !row.lockedUntil || row.lockedUntil < now;
  const admin = { graphql: async (query, options) => {
    if (query.includes("getCustomer")) {
      if (email === "error") throw new Error("Customer API unavailable");
      return { json: async () => ({ data: { customer: { defaultEmailAddress: { emailAddress: email, marketingState: consent } } } }) };
    }
    if (query.includes("metafieldsDelete")) {
      state.deletes.push(options.variables.metafields);
      if (deleteMode === "throw") throw new Error("Delete unavailable");
      return { json: async () => ({ data: { metafieldsDelete: { deletedMetafields: [], userErrors: [] } } }) };
    }
    if (metafields === "throw") throw new Error("Metafield API unavailable");
    state.chunks.push(options.variables.metafields);
    // Like Shopify: a blank value fails the whole metafieldsSet call.
    const blank = options.variables.metafields.some(field => !String(field.value).trim());
    return { json: async () => metafields === "missing" ? { data: {} } : { data: { metafieldsSet: { userErrors: metafields === "error" ? [{ message: "Denied" }] : blank ? [{ field: ["metafields", "0", "value"], message: "Value can't be blank." }] : [] } } } };
  } };
  const db = {
    settings: { findUnique: async () => settingsMode === "configured"
      ? new Proxy(settings, { get: (target, key) => key in target ? target[key] : String(key).includes("Url") || String(key).includes("Social") ? "https://example.test" : "Configured" })
      : { ...settings } },
    stockAlertJob: {
      deleteMany: async ({ where }) => { const before = state.jobs.length; state.jobs = state.jobs.filter(row => where.id ? row.id !== where.id : row.shop !== where.shop); return { count: before - state.jobs.length }; },
      findMany: async ({ where, take }) => state.jobs.filter(row => row.shop === where.shop && row.nextAttemptAt <= where.nextAttemptAt.lte && unlocked(row, NOW)).sort((a, b) => a.createdAt - b.createdAt).slice(0, take),
      updateMany: async ({ where, data }) => { const row = find(where.id); if (!row || !unlocked(row, NOW)) return { count: 0 }; Object.assign(row, data); return { count: 1 }; },
      update: async ({ where, data }) => Object.assign(find(where.id), data),
    },
    notificationHistory: {
      findFirst: async ({ where }) => state.history.find(row => row.customerId === where.customerId && row.channel === where.channel && row.status === where.status && new Date(row.sentAt) > where.sentAt.gt) || null,
      create: async ({ data }) => { state.history.push({ sentAt: NOW, ...data }); return data; },
    },
    wishlistEvent: { create: async ({ data }) => { state.events++; return { id: `event-${state.events}`, ...data }; } },
    emailPreference: { findUnique: async ({ where }) => { assert.equal(where.wishlistId, "w1"); return appOptOut ? { subscribed: false } : null; } },
  };
  const api = await load("app/utils/stock-alerts.server.js", {
    [path.join(root, "app/db.server.js")]: { default: db },
    [path.join(root, "app/shopify.server.js")]: { unauthenticated: { admin: async shop => { assert.equal(shop, SHOP); return { admin }; } } },
    [path.join(root, "app/utils/planLimit.server.js")]: { hasAlertAccess: async () => access },
    [path.join(root, "app/utils/klaviyo.server.js")]: { trackKlaviyoEvent: async (...args) => { state.klaviyo.push(args); return klaviyoOk; } },
    [path.join(root, "app/utils/flow.server.js")]: { triggerShopifyFlowEvent: async (...args) => { state.flow.push(args); return flowSuccess; } },
  });
  return { api, state, run: async () => plain(await api.runStockAlerts(SHOP, NOW)) };
}

for (const [eventType, inventory, metric, handle] of [
  ["out_of_stock", 0, "Wishlist Out of Stock", "wishlist-out-of-stock"],
  ["low_stock", 4, "Wishlist Low Stock", "wishlist-low-stock"],
  ["back_in_stock", 3, "Wishlist Back in Stock", "wishlist-back-in-stock"],
]) test(`${eventType}: one Klaviyo event and one Flow alert, then the job is gone`, async () => {
  const f = await fixture({ jobs: [job(1, { eventType, inventory })] });
  assert.deepEqual(await f.run(), { sent: 1, skipped: 0, waiting: 0, failed: 0 });
  const [key, email, name, props, uniqueId] = f.state.klaviyo[0];
  assert.deepEqual([key, email, name, uniqueId], ["pk_test", "a@example.test", metric, "stock-j1"]);
  assert.equal(props.productUrl, "https://a.myshopify.com/products/dress-1?variant=v1");
  assert.equal(props.inventory, eventType === "out_of_stock" ? undefined : inventory);
  assert.equal(f.state.flow.length, 1);
  assert.equal(f.state.flow[0][1], handle);
  assert.equal(f.state.flow[0][2].customer_id, 42);
  assert.ok(f.state.chunks.flat().some(field => field.key === "event_id" && field.value === "event-1"));
  assert.equal(f.state.history.at(-1).status, "sent");
  assert.equal(f.state.jobs.length, 0);
});

for (const [name, input] of [
  ["not subscribed in Shopify", { consent: "NOT_SUBSCRIBED" }],
  ["unsubscribed in Shopify", { consent: "UNSUBSCRIBED" }],
  ["consent pending", { consent: "PENDING" }],
  ["unsubscribed from wishlist emails in the app", { appOptOut: true }],
  ["no email address", { email: null }],
]) test(`no alert when the shopper is ${name}`, async () => {
  const f = await fixture(input);
  assert.deepEqual(await f.run(), { sent: 0, skipped: 1, waiting: 0, failed: 0 });
  assert.equal(f.state.klaviyo.length + f.state.flow.length + f.state.chunks.length, 0);
  assert.equal(f.state.jobs.length, 0);
});

for (const [name, input] of [
  ["back in stock but sold out again", { jobs: [job(1, { eventType: "back_in_stock", inventory: 3, current: 0 })] }],
  ["sold out but restocked", { jobs: [job(1, { current: 8 })] }],
  ["low stock but restocked above 5", { jobs: [job(1, { eventType: "low_stock", inventory: 4, current: 9 })] }],
  ["guest wishlist", { jobs: [job(1, { customerId: null })] }],
  ["older than a day", { jobs: [job(1, { createdAgo: 25 * 3600000 })] }],
]) test(`stale alert is dropped: ${name}`, async () => {
  const f = await fixture(input);
  assert.deepEqual(await f.run(), { sent: 0, skipped: 1, waiting: 0, failed: 0 });
  assert.equal(f.state.klaviyo.length + f.state.flow.length, 0);
});

test("alerts switched off, no channel or unpaid plan: waiting alerts are removed", async () => {
  for (const input of [{ restockAlerts: false }, { flow: false, klaviyoKey: null }, { access: false }]) {
    const f = await fixture({ ...input, jobs: [job(1), job(2)] });
    assert.deepEqual(await f.run(), { sent: 0, skipped: 2, waiting: 0, failed: 0, disabled: true });
    assert.equal(f.state.jobs.length, 0);
  }
});

test("two Flow alerts for one shopper are sent a few minutes apart, not over each other", async () => {
  const f = await fixture({ jobs: [job(1), job(2, { eventType: "low_stock", inventory: 2, createdAgo: 30000 })] });
  assert.deepEqual(await f.run(), { sent: 1, skipped: 0, waiting: 1, failed: 0 });
  assert.equal(f.state.flow.length, 1);
  assert.equal(f.state.jobs.length, 1);
  assert.equal(f.state.jobs[0].nextAttemptAt.getTime(), NOW.getTime() + 120000);
  assert.equal(f.state.jobs[0].lockedUntil, null);
});

test("a Flow alert sent to the shopper a moment ago makes the next one wait; Klaviyo-only stores do not wait", async () => {
  const recentSends = [{ customerId: "42", channel: "shopify_email", status: "sent", sentAt: new Date(NOW.getTime() - 60000) }];
  const f = await fixture({ recentSends });
  assert.deepEqual(await f.run(), { sent: 0, skipped: 0, waiting: 1, failed: 0 });
  const klaviyoOnly = await fixture({ recentSends, flow: false, jobs: [job(1), job(2)] });
  assert.deepEqual(await klaviyoOnly.run(), { sent: 2, skipped: 0, waiting: 0, failed: 0 });
});

for (const [name, input] of [
  ["Flow trigger failure", { flowSuccess: false }], ["metafield errors", { metafields: "error" }],
  ["missing metafield response", { metafields: "missing" }], ["metafield transport failure", { metafields: "throw" }],
  ["customer API failure", { email: "error" }],
]) test(`${name}: recorded, kept and retried later`, async () => {
  const f = await fixture({ ...input, klaviyoKey: null });
  assert.deepEqual(await f.run(), { sent: 0, skipped: 0, waiting: 0, failed: 1 });
  assert.equal(f.state.jobs.length, 1);
  assert.equal(f.state.jobs[0].attempts, 1);
  assert.equal(f.state.jobs[0].nextAttemptAt.getTime(), NOW.getTime() + 300000);
  if (input.email !== "error") assert.equal(f.state.history.at(-1).status, "failed");
  if (input.metafields) assert.equal(f.state.flow.length, 0);
  assert.ok(f.state.chunks.every(chunk => chunk.length <= 25));
});

test("after three failed tries the alert is given up", async () => {
  const f = await fixture({ flowSuccess: false, klaviyoKey: null, jobs: [job(1, { attempts: 2 })] });
  assert.deepEqual(await f.run(), { sent: 0, skipped: 0, waiting: 0, failed: 1 });
  assert.equal(f.state.jobs.length, 0);
});

test("when Flow fails after Klaviyo was sent, the retry sends only Flow", async () => {
  const f = await fixture({ flowSuccess: false });
  await f.run();
  assert.equal(f.state.klaviyo.length, 1);
  assert.ok(f.state.jobs[0].klaviyoSentAt);
  const retry = await fixture({ jobs: [job(1, { klaviyoSentAt: NOW, attempts: 1 })] });
  assert.deepEqual(await retry.run(), { sent: 1, skipped: 0, waiting: 0, failed: 0 });
  assert.equal(retry.state.klaviyo.length, 0);
  assert.equal(retry.state.flow.length, 1);
});

test("a Klaviyo error is retried and Flow waits for it", async () => {
  const f = await fixture({ klaviyoOk: false });
  assert.deepEqual(await f.run(), { sent: 0, skipped: 0, waiting: 0, failed: 1 });
  assert.equal(f.state.flow.length, 0);
  assert.equal(f.state.jobs[0].klaviyoSentAt, null);
});

test("Klaviyo-only and Flow-only stores use just their channel", async () => {
  const klaviyo = await fixture({ flow: false });
  await klaviyo.run();
  assert.equal(klaviyo.state.klaviyo.length, 1); assert.equal(klaviyo.state.flow.length, 0);
  const flow = await fixture({ klaviyoKey: null });
  await flow.run();
  assert.equal(flow.state.klaviyo.length, 0); assert.equal(flow.state.flow.length, 1);
});

test("a job another worker is sending is left alone", async () => {
  const f = await fixture({ jobs: [{ ...job(1), lockedUntil: new Date(NOW.getTime() + 60000) }] });
  assert.deepEqual(await f.run(), { sent: 0, skipped: 0, waiting: 0, failed: 0 });
  assert.equal(f.state.flow.length, 0);
});

test("empty optional email links are deleted, not set, so the Flow alert still goes out", async () => {
  const f = await fixture({ klaviyoKey: null });
  await f.run();
  assert.equal(f.state.history.at(-1).status, "sent");
  const set = f.state.chunks.flat();
  assert.ok(set.every(field => String(field.value).trim()));
  assert.ok(!set.some(field => /^(hnav5|hnav6|fnav4|fnav5)_/.test(field.key)));
  assert.deepEqual(f.state.deletes.flat().map(field => field.key), ["hnav5_l", "hnav5_u", "hnav6_l", "hnav6_u", "fnav4_l", "fnav4_u", "fnav5_l", "fnav5_u"]);
  assert.ok(f.state.deletes.flat().every(field => field.namespace === "wishlist" && field.ownerId === "gid://shopify/Customer/42"));
});

test("filled optional email links are set and nothing is deleted", async () => {
  const f = await fixture({ klaviyoKey: null, settingsMode: "configured" });
  await f.run();
  assert.equal(f.state.history.at(-1).status, "sent");
  assert.equal(f.state.deletes.length, 0);
  assert.ok(f.state.chunks.flat().some(field => field.key === "fnav5_l" && field.value === "Configured"));
});

test("a failed cleanup of empty links does not stop the alert", async () => {
  const f = await fixture({ klaviyoKey: null, deleteMode: "throw" });
  assert.equal((await f.run()).sent, 1);
});

test("queueStockAlert replaces a waiting alert of the same kind instead of adding a second", async () => {
  const { queueStockAlert } = (await fixture()).api;
  const stored = [];
  const match = where => stored.find(row => row.itemId === where.itemId_eventType.itemId && row.eventType === where.itemId_eventType.eventType);
  const client = { stockAlertJob: {
    findUnique: async ({ where }) => match(where) || null,
    create: async ({ data }) => { stored.push(data); return data; },
    update: async ({ where, data }) => Object.assign(match(where), data),
  } };
  const input = { shop: SHOP, item: { id: "i1" }, product: { id: 7, title: "Dress", handle: "dress" }, eventType: "low_stock", now: NOW };
  await queueStockAlert(client, { ...input, variant: { id: 9, title: "Small", price: "20.00", inventory_quantity: 4 } });
  await queueStockAlert(client, { ...input, variant: { id: 9, title: "Small", price: "20.00", inventory_quantity: 2 } });
  await queueStockAlert(client, { ...input, eventType: "out_of_stock", variant: { id: 9, title: "Small", price: "20.00", inventory_quantity: 0 } });
  assert.equal(stored.length, 2);
  assert.equal(stored[0].inventory, 2);
});

test("stillTrue matches the stock rules", async () => {
  const { stillTrue } = (await fixture()).api;
  assert.deepEqual([stillTrue("out_of_stock", 0), stillTrue("out_of_stock", 1), stillTrue("low_stock", 5), stillTrue("low_stock", 6), stillTrue("low_stock", 0), stillTrue("back_in_stock", 1), stillTrue("back_in_stock", null), stillTrue("price_drop", 1)], [true, false, true, false, false, true, false, false]);
});
