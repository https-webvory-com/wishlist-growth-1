import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";

// The product webhook only queues alerts and saves the new price/stock baseline. Sending
// (consent check, Klaviyo, Shopify Flow) is tested in stock-alerts.test.mjs and
// price-drop-digest.test.mjs.
async function productFixture({ previousInventory = 10, inventory = 10, previousPrice = 20, price = 20, customerId = "42", enabled = true, flow = false, klaviyoKey = "pk_test", tracked = true, topic = "PRODUCTS_UPDATE", empty = false, priceDropAlerts = true, restockAlerts = true, failQueue = false, pages = null } = {}) {
  const calls = { updates: [], queries: [], queued: [], stock: [], transactions: 0, external: 0 };
  const item = { id: "item-1", variantId: "22", lastPrice: previousPrice, lastInventoryCount: previousInventory, variantItem: { product_title: "Dress", price: 2000 }, wishlist: { id: "w1", customerId } };
  const settings = { priceDropAlerts, restockAlerts, shopifyFlowEnabled: flow, klaviyoPrivateKey: klaviyoKey };
  const admin = { graphql: async () => { calls.external++; throw new Error("The webhook must not call Shopify"); } };
  const db = {
    settings: { findUnique: async () => ({ ...settings }) },
    wishlistItem: {
      findMany: async input => { calls.queries.push(input); return pages ? pages.shift() || [] : empty ? [] : [item]; },
      update: async input => { calls.updates.push(input); Object.assign(item, input.data); },
    },
    priceDropDigestItem: {
      findUnique: async ({ where }) => calls.queued.find(row => row.itemId === where.itemId) || null,
      create: async ({ data }) => { calls.queued.push({ ...data }); return data; },
      update: async ({ where, data }) => Object.assign(calls.queued.find(row => row.itemId === where.itemId), data),
    },
    stockAlertJob: {
      findUnique: async ({ where }) => calls.stock.find(row => row.itemId === where.itemId_eventType.itemId && row.eventType === where.itemId_eventType.eventType) || null,
      create: async ({ data }) => { if (failQueue) throw new Error("Database down"); calls.stock.push({ ...data }); return data; },
      update: async ({ where, data }) => Object.assign(calls.stock.find(row => row.itemId === where.itemId_eventType.itemId && row.eventType === where.itemId_eventType.eventType), data),
    },
  };
  // Like a database transaction: nothing is kept when a step fails.
  db.$transaction = async work => {
    calls.transactions++;
    const before = { queued: calls.queued.length, stock: calls.stock.length, updates: calls.updates.length, item: { ...item } };
    try { return await work(db); } catch (error) {
      calls.queued.length = before.queued; calls.stock.length = before.stock; calls.updates.length = before.updates; Object.assign(item, before.item);
      throw error;
    }
  };
  const api = await load("app/routes/webhooks.products_update.jsx", {
    [path.join(root, "app/shopify.server.js")]: {
      authenticate: { webhook: async () => ({ shop: "a.myshopify.com", topic, admin, payload: { id: 11, title: "Dress", handle: "dress", variants: [{ id: 22, title: "Small", price: String(price), inventory_quantity: inventory, ...(tracked === "absent" ? {} : { inventory_management: tracked ? "shopify" : null }), inventory_policy: "deny" }, { id: 23, title: "Large", price: "20", inventory_quantity: 10, inventory_management: "shopify", inventory_policy: "deny" }] } }) },
      unauthenticated: { admin: async () => assert.fail("The webhook must not call Shopify") },
    },
    [path.join(root, "app/db.server.js")]: { default: db },
    [path.join(root, "app/utils/planLimit.server.js")]: { hasAlertAccess: async () => enabled },
    [path.join(root, "app/utils/klaviyo.server.js")]: { trackKlaviyoEvent: async () => assert.fail("The webhook must not send Klaviyo events") },
    [path.join(root, "app/utils/flow.server.js")]: { triggerShopifyFlowEvent: async () => assert.fail("The webhook must not trigger Flow") },
  });
  return { api, calls, item, run: () => api.action({ request: new Request("https://app.test/webhooks/products_update", { method: "POST" }) }) };
}

for (const [name, input, stock, priceDrop] of [
  ["price drop", { price: 15 }, [], true],
  ["unchanged price", {}, [], false],
  ["price increase", { price: 25 }, [], false],
  ["missing baseline price", { previousPrice: null, price: 15 }, [], false],
  ["out of stock", { inventory: 0 }, ["out_of_stock"], false],
  ["low stock", { inventory: 5 }, ["low_stock"], false],
  ["small restock", { previousInventory: 0, inventory: 2 }, ["back_in_stock"], false],
  ["five to six", { previousInventory: 5, inventory: 6 }, [], false],
  ["untracked inventory", { inventory: 0, tracked: false }, [], false],
  // Webhook API 2026-07 payloads no longer include inventory_management.
  ["sold out, newer payload without inventory_management", { inventory: 0, tracked: "absent" }, ["out_of_stock"], false],
  ["restock, newer payload without inventory_management", { previousInventory: 0, inventory: 4, tracked: "absent" }, ["back_in_stock"], false],
  ["guest wishlist", { customerId: null, inventory: 0, price: 15 }, [], false],
  ["unpaid plan", { enabled: false, inventory: 0, price: 15 }, [], false],
  ["no Klaviyo and no Flow", { klaviyoKey: null, inventory: 0, price: 15 }, [], false],
  ["stock alerts switched off", { restockAlerts: false, inventory: 0 }, [], false],
  ["price drop alerts switched off", { priceDropAlerts: false, price: 15 }, [], false],
  ["missing inventory baseline", { previousInventory: null, inventory: 0 }, [], false],
  ["price drop and sold out together", { price: 15, inventory: 0 }, ["out_of_stock"], true],
]) {
  test(`product webhook ${name}`, async () => {
    const f = await productFixture(input);
    assert.equal((await f.run()).status, 200);
    assert.deepEqual(f.calls.stock.map(row => row.eventType), stock);
    assert.equal(f.calls.queued.length, priceDrop ? 1 : 0);
    assert.equal(f.calls.transactions, stock.length || priceDrop ? 1 : 0);
    assert.equal(f.calls.external, 0);
    assert.equal(f.calls.updates.length, 1);
    assert.equal(f.item.lastInventoryCount, input.inventory ?? 10);
    // Without inventory_management the saved "available" flag stays on (unchanged behavior).
    assert.equal(f.item.variantItem.available, input.tracked === false || input.tracked === "absent" || (input.inventory ?? 10) > 0);
  });
}

test("product webhook reads all saved variants in one query", async () => {
  const f = await productFixture({ inventory: 0 });
  await f.run();
  assert.equal(f.calls.queries.length, 1);
  assert.deepEqual(Array.from(f.calls.queries[0].where.variantId.in), ["22", "23"]);
  assert.equal(f.calls.queries[0].where.wishlist.shop, "a.myshopify.com");
});

test("a stock alert is queued with the product details the email needs", async () => {
  const f = await productFixture({ previousInventory: 0, inventory: 3, flow: true, klaviyoKey: null });
  await f.run();
  const { createdAt, nextAttemptAt, ...row } = f.calls.stock[0];
  assert.ok(Number.isFinite(new Date(createdAt).getTime()) && Number.isFinite(new Date(nextAttemptAt).getTime()));
  assert.deepEqual(JSON.parse(JSON.stringify(row)), { shop: "a.myshopify.com", itemId: "item-1", eventType: "back_in_stock", productId: "11", variantId: "22", title: "Dress", variantTitle: "Small", handle: "dress", image: "", price: 20, inventory: 3, attempts: 0, lockedUntil: null, klaviyoSentAt: null });
});

test("a repeated webhook does not queue the same alert twice", async () => {
  const f = await productFixture({ inventory: 0, price: 15 });
  await f.run();
  await f.run();
  assert.equal(f.calls.stock.length, 1);
  assert.equal(f.calls.queued.length, 1);
});

test("if queueing fails, the new baseline is not saved, so Shopify's retry queues the alert", async () => {
  const f = await productFixture({ inventory: 0, failQueue: true });
  await assert.rejects(f.run());
  assert.equal(f.item.lastInventoryCount, 10);
  assert.equal(f.calls.updates.length, 0);
});

test("product price drop is queued once and nothing is sent right away", async () => {
  const f = await productFixture({ price: 15 });
  await f.run();
  await f.run();
  assert.equal(f.calls.queued.length, 1);
  const { queuedAt, ...row } = f.calls.queued[0];
  assert.ok(Number.isFinite(new Date(queuedAt).getTime()));
  assert.deepEqual(row, { shop: "a.myshopify.com", wishlistId: "w1", itemId: "item-1", productId: "11", variantId: "22", oldPrice: 20, title: "Dress", variantTitle: "Small", handle: "dress", image: "", newPrice: 15 });
});

test("unrelated product webhook topic does no work", async () => {
  const f = await productFixture({ topic: "PRODUCTS_CREATE" });
  await f.run();
  assert.equal(f.calls.queries.length, 0);
});

test("product updates without saved items queue nothing", async () => {
  const f = await productFixture({ empty: true, inventory: 0 });
  await f.run();
  assert.equal(f.calls.updates.length, 0);
  assert.equal(f.calls.stock.length, 0);
});

test("product webhook writes nothing when the saved price, stock and availability are unchanged", async () => {
  const { calls, item, run } = await productFixture();
  item.variantItem = { product_title: "Dress", price: 2000, available: true };
  await run();
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.transactions, 0);
  assert.equal(calls.queries[0].take, 500);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.queries[0].include.wishlist.select)), { id: true, customerId: true, shop: true });
});

test("product webhook reads saved items in pages instead of every holder at once", async () => {
  const saved = (id, stock) => ({ id, variantId: "22", lastPrice: 20, lastInventoryCount: stock, variantItem: { price: 2000, available: true }, wishlist: { id: "w", customerId: null, shop: "a.myshopify.com" } });
  const first = Array.from({ length: 500 }, (_, index) => saved(`item-${String(index).padStart(4, "0")}`, 10));
  const { calls, run } = await productFixture({ pages: [first, [saved("item-9999", 9)]] });
  await run();
  assert.equal(calls.queries.length, 2);
  assert.equal(calls.queries[0].cursor, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.queries[1].cursor)), { id: "item-0499" });
  assert.equal(calls.queries[1].skip, 1);
  // Only the item whose stock moved (9 -> 10) is written.
  assert.deepEqual(calls.updates.map(update => update.where.id), ["item-9999"]);
});
