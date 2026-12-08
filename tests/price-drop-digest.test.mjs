import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";

const NOW = new Date("2026-12-10T12:00:00Z");
const HOUR = 3600000;
const SHOP = "a.myshopify.com";
// Values made inside the module sandbox come from another realm; compare them as plain JSON.
const plain = value => JSON.parse(JSON.stringify(value));

function row(n, { oldPrice = 100, lastPrice = 80, queuedAgo = 2 * HOUR, wishlistId = "w1" } = {}) {
  return {
    id: `d${n}`, shop: SHOP, wishlistId, itemId: `i${n}`, productId: `p${n}`, variantId: `v${n}`,
    title: `Dress ${n}`, variantTitle: "Small", handle: `dress-${n}`, image: `https://cdn.example.test/${n}.jpg`,
    oldPrice, newPrice: lastPrice, queuedAt: new Date(NOW.getTime() - queuedAgo),
    item: { id: `i${n}`, lastPrice, lastInventoryCount: 4, createdAt: new Date("2026-12-01T00:00:00Z") },
  };
}

async function digestFixture({ rows = [row(1), row(2, { oldPrice: 50, lastPrice: 25 }), row(3)], settings = {}, lastDigest = null, email = "shopper@example.test", bought = [], flowError = false, flowStatus = "sent", recentFlow = false } = {}) {
  const state = { rows: [...rows], wishlist: { id: "w1", shop: SHOP, customerId: "42", priceDropDigestAt: lastDigest }, klaviyo: [], flow: [] };
  const matches = (r, where = {}) => (!where.shop || r.shop === where.shop) && (!where.wishlistId || r.wishlistId === where.wishlistId) && (!where.queuedAt || r.queuedAt <= where.queuedAt.lte);
  const db = {
    settings: { findUnique: async () => ({ priceDropAlerts: true, shopifyFlowEnabled: true, klaviyoPrivateKey: "pk_test", ...settings }) },
    priceDropDigestItem: {
      findMany: async ({ where, distinct }) => {
        const found = state.rows.filter(r => matches(r, where));
        return distinct ? [...new Set(found.map(r => r.wishlistId))].map(wishlistId => ({ wishlistId })) : found;
      },
      deleteMany: async ({ where }) => { const before = state.rows.length; state.rows = state.rows.filter(r => !matches(r, where)); return { count: before - state.rows.length }; },
    },
    wishlist: {
      findFirst: async ({ where }) => where.id === state.wishlist.id ? { ...state.wishlist } : null,
      updateMany: async ({ where, data }) => {
        const at = state.wishlist.priceDropDigestAt;
        const free = !at || where.OR.some(option => option.priceDropDigestAt === null ? at === null : option.priceDropDigestAt?.lte && at <= option.priceDropDigestAt.lte);
        if (where.id !== state.wishlist.id || !free) return { count: 0 };
        Object.assign(state.wishlist, data); return { count: 1 };
      },
      update: async ({ data }) => Object.assign(state.wishlist, data),
    },
    analytics: { findFirst: async ({ where }) => bought.includes(where.variantId) ? { id: "purchase" } : null },
  };
  const api = await load("app/utils/price-drop-digest.server.js", {
    [path.join(root, "app/db.server.js")]: { default: db },
    [path.join(root, "app/shopify.server.js")]: { unauthenticated: { admin: async () => ({ admin: { graphql: async () => assert.fail("no direct Admin calls") } }) } },
    [path.join(root, "app/utils/planLimit.server.js")]: { hasIntegrationAccess: async () => true },
    [path.join(root, "app/utils/klaviyo.server.js")]: { trackKlaviyoEvent: async (...args) => { state.klaviyo.push(args); return true; } },
    [path.join(root, "app/utils/email-consent.server.js")]: { marketingEmail: async (_admin, customerId, wishlistId) => { assert.equal(customerId, "42"); assert.equal(wishlistId, "w1"); return email; } },
    [path.join(root, "app/utils/flow-alert.server.js")]: { handleWishlistEvent: async input => { if (flowError) throw new Error("Flow down"); state.flow.push(input); return flowStatus; } },
    [path.join(root, "app/utils/stock-alerts.server.js")]: { recentFlowAlert: async (_client, customerId) => { assert.equal(customerId, "42"); return recentFlow; } },
  });
  return { api, state, run: () => api.runPriceDropDigests(SHOP, NOW) };
}

test("one digest per shopper: one Klaviyo event and one Flow alert for all dropped products", async () => {
  const f = await digestFixture();
  assert.deepEqual(plain(await f.run()), { sent: 1, skipped: 0, waiting: 0, failed: 0 });
  assert.equal(f.state.klaviyo.length, 1);
  const [, email, metric, props] = f.state.klaviyo[0];
  assert.equal(email, "shopper@example.test");
  assert.equal(metric, "Wishlist Price Drop");
  // Biggest drop first: Dress 2 is 50% off, the others 20%.
  assert.equal(props.productTitle, "Dress 2");
  assert.equal(props.oldPrice, "50.00");
  assert.equal(props.newPrice, "25.00");
  assert.equal(props.itemCount, 3);
  assert.deepEqual(plain(props.items.map(item => item.productTitle)), ["Dress 2", "Dress 1", "Dress 3"]);
  assert.equal(props.items[1].productUrl, "https://a.myshopify.com/products/dress-1?variant=v1");
  assert.equal(f.state.flow.length, 1);
  const flow = f.state.flow[0];
  assert.equal(flow.flowTriggerHandle, "wishlist-price-drop");
  assert.equal(flow.product.title, "Dress 2");
  assert.equal(flow.oldPrice, 50);
  assert.equal(flow.newPrice, 25);
  assert.deepEqual(plain(flow.extraMetafields.filter(field => field.key.startsWith("di2_")).map(field => [field.key, field.value])), [
    ["di2_t", "Dress 1"], ["di2_v", "Small"], ["di2_u", "https://a.myshopify.com/products/dress-1?variant=v1"], ["di2_i", "https://cdn.example.test/1.jpg"], ["di2_o", "100.00"], ["di2_n", "80.00"],
  ]);
  assert.ok(flow.clearKeys.includes("di4_t") && flow.clearKeys.includes("di6_n") && flow.clearKeys.includes("digest_more"));
  assert.equal(f.state.rows.length, 0);
  assert.equal(f.state.wishlist.priceDropDigestAt.getTime(), NOW.getTime());
});

test("drops that are less than an hour old wait for more", async () => {
  const f = await digestFixture({ rows: [row(1, { queuedAgo: 20 * 60000 })] });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 0, waiting: 0, failed: 0 });
  assert.equal(f.state.rows.length, 1);
});

test("at most one digest a day; later drops wait for the next day", async () => {
  const f = await digestFixture({ lastDigest: new Date(NOW.getTime() - 5 * HOUR) });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 0, waiting: 1, failed: 0 });
  assert.equal(f.state.klaviyo.length + f.state.flow.length, 0);
  assert.equal(f.state.rows.length, 3);
  const later = await digestFixture({ lastDigest: new Date(NOW.getTime() - 25 * HOUR) });
  assert.equal((await later.run()).sent, 1);
});

test("products whose price went back up or that were bought are left out", async () => {
  const f = await digestFixture({ rows: [row(1, { lastPrice: 100 }), row(2, { lastPrice: 120 }), row(3), row(4)], bought: ["v4"] });
  await f.run();
  assert.deepEqual(plain(f.state.klaviyo[0][3].items.map(item => item.productTitle)), ["Dress 3"]);
});

test("nothing is sent when no product is still cheaper; the day's slot is given back", async () => {
  const f = await digestFixture({ rows: [row(1, { lastPrice: 100 })] });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 1, waiting: 0, failed: 0 });
  assert.equal(f.state.rows.length, 0);
  assert.equal(f.state.wishlist.priceDropDigestAt, null);
});

test("shoppers who are not subscribed get nothing", async () => {
  const f = await digestFixture({ email: "" });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 1, waiting: 0, failed: 0 });
  assert.equal(f.state.klaviyo.length + f.state.flow.length, 0);
  assert.equal(f.state.rows.length, 0);
});

test("more than six products: the email shows six and says how many more", async () => {
  const f = await digestFixture({ rows: Array.from({ length: 9 }, (_, i) => row(i + 1, { lastPrice: 90 - i })) });
  await f.run();
  const flow = f.state.flow[0];
  assert.equal(flow.product.title, "Dress 9");
  assert.ok(["di2_t", "di3_t", "di4_t", "di5_t", "di6_t"].every(key => flow.extraMetafields.some(field => field.key === key)));
  assert.deepEqual(plain(flow.extraMetafields.find(field => field.key === "digest_more")), { key: "digest_more", type: "single_line_text_field", value: "3" });
  assert.equal(f.state.klaviyo[0][3].itemCount, 9);
});

test("Klaviyo-only and Flow-only stores use just their channel", async () => {
  const klaviyo = await digestFixture({ settings: { shopifyFlowEnabled: false } });
  await klaviyo.run();
  assert.equal(klaviyo.state.klaviyo.length, 1); assert.equal(klaviyo.state.flow.length, 0);
  const flow = await digestFixture({ settings: { klaviyoPrivateKey: null } });
  await flow.run();
  assert.equal(flow.state.klaviyo.length, 0); assert.equal(flow.state.flow.length, 1);
});

test("price drop alerts switched off: waiting drops are dropped", async () => {
  const f = await digestFixture({ settings: { priceDropAlerts: false } });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 3, waiting: 0, failed: 0, disabled: true });
  assert.equal(f.state.rows.length, 0);
});

test("a failed send keeps the products and tries again in an hour", async () => {
  const f = await digestFixture({ flowError: true, settings: { klaviyoPrivateKey: null } });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 0, waiting: 0, failed: 1 });
  assert.equal(f.state.rows.length, 3);
  assert.equal(f.state.wishlist.priceDropDigestAt.getTime(), NOW.getTime() - 24 * HOUR + HOUR);
});

test("queuePriceDrop keeps the first old price when the price drops again", async () => {
  const { queuePriceDrop } = (await digestFixture()).api;
  const stored = [];
  const client = { priceDropDigestItem: {
    findUnique: async ({ where }) => stored.find(r => r.itemId === where.itemId) || null,
    create: async ({ data }) => { stored.push(data); return data; },
    update: async ({ where, data }) => Object.assign(stored.find(r => r.itemId === where.itemId), data),
  } };
  const item = { id: "i1", wishlistId: "w1", lastPrice: 100 };
  await queuePriceDrop(client, { shop: SHOP, item, product: { id: 7, title: "Dress", handle: "dress" }, variant: { id: 9, title: "Small", price: "80.00" }, now: NOW });
  await queuePriceDrop(client, { shop: SHOP, item: { ...item, lastPrice: 80 }, product: { id: 7, title: "Dress", handle: "dress" }, variant: { id: 9, title: "Small", price: "70.00" }, now: NOW });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].oldPrice, 100);
  assert.equal(stored[0].newPrice, 70);
});

test("a Flow alert that is not sent stops the Klaviyo event too, so the retry sends both once", async () => {
  const f = await digestFixture({ flowStatus: "failed" });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 0, waiting: 0, failed: 1 });
  assert.equal(f.state.klaviyo.length, 0);
  assert.equal(f.state.rows.length, 3);
});

test("the digest waits when the shopper got a Flow stock alert a moment ago", async () => {
  const f = await digestFixture({ recentFlow: true });
  assert.deepEqual(plain(await f.run()), { sent: 0, skipped: 0, waiting: 1, failed: 0 });
  assert.equal(f.state.wishlist.priceDropDigestAt, null);
  const klaviyoOnly = await digestFixture({ recentFlow: true, settings: { shopifyFlowEnabled: false } });
  assert.equal((await klaviyoOnly.run()).sent, 1);
});
