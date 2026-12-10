import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./helpers/modules.mjs";
import { renderAdmin } from "./helpers/render-admin.mjs";

// Synthetic wishlist owners only (no real customers).
const now = new Date("2026-12-04T12:00:00Z");
const ago = days => new Date(now.getTime() - days * 86400000);
const owners = [
  { id: "w1", customerId: "101", updatedAt: ago(1), _count: { items: 5 } },
  { id: "w2", customerId: "gid://shopify/Customer/102", updatedAt: ago(3), _count: { items: 1 } },
  { id: "w3", customerId: "103", updatedAt: ago(40), _count: { items: 2 } },
];
const events = [
  { wishlistId: "w2", eventType: "ADD_TO_CART", createdAt: ago(2), netRevenue: null },
  { wishlistId: "w1", eventType: "ADD", createdAt: ago(3), netRevenue: null },
  { wishlistId: "w1", eventType: "PURCHASE", createdAt: ago(10), netRevenue: "40.00" },
  { wishlistId: "w1", eventType: "ADD", createdAt: ago(20), netRevenue: null },
];

function fixture({ failContacts = false, searchIds = [] } = {}) {
  const calls = { graphql: [] };
  const db = {
    wishlist: {
      findMany: async query => { assert.equal(query.where.shop, "fixture.myshopify.com"); assert.ok(query.take <= 5001); return owners; },
      findFirst: async query => { assert.equal(query.where.shop, "fixture.myshopify.com"); return query.where.customerId.in.includes("101") ? { id: "w1" } : null; },
    },
    analytics: {
      findMany: async query => query.where.eventType === "PURCHASE"
        ? [{ variantId: "7", createdAt: ago(10), netRevenue: "40.00", currency: "USD" }] // a different product than the saved gown
        : events,
      groupBy: async () => [{ wishlistId: "w1", _count: { _all: 1 } }],
    },
    wishlistItem: { findMany: async () => [{ variantId: "9", createdAt: ago(20), variantItem: { product_title: "Synthetic gown", variant_title: "Blue / M", price: 12900 } }] },
  };
  const admin = {
    graphql: async (query, { variables }) => {
      calls.graphql.push(variables);
      if (query.includes("searchCustomers")) return { json: async () => ({ data: { customers: { edges: searchIds.map(id => ({ node: { id: `gid://shopify/Customer/${id}` } })) } } }) };
      if (query.includes("wishlistVariantPrices")) return { json: async () => ({ data: { shop: { currencyCode: "USD" }, nodes: [{ id: "gid://shopify/ProductVariant/9", price: "119.00" }] } }) };
      if (failContacts) throw new Error("Shopify unavailable");
      return { json: async () => ({ data: { nodes: variables.ids.map(id => ({ id, firstName: "Test", lastName: id.split("/").pop(), defaultEmailAddress: { emailAddress: `${id.split("/").pop()}@example.test` } })) } }) };
    },
  };
  return { db, admin, calls };
}

const api = await load("app/utils/customers.server.js");
const run = (params, options = {}, extra = {}) => {
  const { db, admin, calls } = fixture(options);
  return api.loadCustomers(db, admin, "fixture.myshopify.com", new URLSearchParams(params), { now, ...extra }).then(result => ({ result: JSON.parse(JSON.stringify(result)), calls }));
};

test("customers list only wishlist owners, with totals, groups and contacts for the rows on screen", async () => {
  const { result, calls } = await run({});
  assert.deepEqual(result.rows.map(row => row.customerId), ["101", "103", "102"]); // most saved first
  assert.deepEqual(result.totals, { customers: 3, saved: 8, buyers: 1, readyToBuy: 2 });
  assert.equal(result.rows[0].name, "Test 101"); assert.equal(result.rows[0].email, "101@example.test");
  assert.equal(result.rows[0].bought, 1); assert.equal(result.rows[2].customerId, "102"); // gid normalised
  assert.ok(result.counts["high-intent"] === 2 && result.counts.recent === 2);
  assert.equal(calls.graphql.length, 1); assert.equal(calls.graphql[0].ids.length, 3);
  assert.equal(result.detail, null);
});

test("group filter, sort and paging run on app data; unknown values are rejected", async () => {
  assert.deepEqual((await run({ group: "without-purchase" })).result.rows.map(row => row.customerId), ["103", "102"]);
  assert.deepEqual((await run({ sort: "recent" })).result.rows.map(row => row.customerId), ["102", "101", "103"]);
  assert.deepEqual((await run({ sort: "bought" })).result.rows.map(row => row.customerId)[0], "101");
  const paged = await run({ page: "9" }); assert.equal(paged.result.page, 1); assert.equal(paged.result.pages, 1);
  await assert.rejects(run({ group: "everyone" }), error => error.status === 400);
  await assert.rejects(run({ sort: "name" }), error => error.status === 400);
  await assert.rejects(run({ customer: "gid://x" }), error => error.status === 400);
  // Without the roadmap rollout the group filter is ignored and not offered.
  const original = (await run({ group: "vip" }, {}, { groupsEnabled: false })).result;
  assert.equal(original.group, "all"); assert.equal(original.rows.length, 3); assert.deepEqual(original.groups, []);
});

test("search matches Shopify results against wishlist owners; a customer ID searches directly", async () => {
  const byName = await run({ search: "test" }, { searchIds: ["103", "999"] });
  assert.deepEqual(byName.result.rows.map(row => row.customerId), ["103"]);
  const byId = await run({ search: "102" });
  assert.deepEqual(byId.result.rows.map(row => row.customerId), ["102"]);
});

test("Shopify outages keep the list usable with IDs instead of names", async () => {
  const { result } = await run({}, { failContacts: true });
  assert.equal(result.contactsUnavailable, true); assert.equal(result.rows.length, 3); assert.equal(result.rows[0].name, undefined);
});

test("customer details load only when opened, with live prices and purchases", async () => {
  const { result } = await run({ customer: "101" });
  assert.equal(result.detail.customerId, "101"); assert.equal(result.detail.name, "Test 101");
  assert.deepEqual(result.detail.items[0], { variantId: "9", savedAt: ago(20).toISOString(), title: "Synthetic gown", variant: "Blue / M", image: null, price: 119 });
  assert.equal(result.detail.purchases[0].amount, "40.00"); assert.equal(result.detail.currency, "USD");
  assert.equal((await run({ customer: "555" })).result.detail.missing, true);
});

test("the export lists IDs and counts for the chosen group, never names or emails", async () => {
  const { result, calls } = await run({ download: "csv", group: "high-intent" });
  assert.deepEqual(result.download[0].slice(0, 3), ["Shopify customer ID", "Saved items", "Bought from wishlist (all time)"]);
  assert.deepEqual(result.download.slice(1).map(row => row[0]), ["101", "102"]);
  assert.ok(!JSON.stringify(result.download).includes("@example.test")); assert.equal(calls.graphql.length, 0);
});

test("customers page renders groups, rows and the details panel", async () => {
  const { result } = await run({ customer: "101" });
  const html = await renderAdmin("app.customers", result);
  assert.match(html, /class="analytics-dashboard rp-page"/); assert.match(html, /Customers with a wishlist/);
  assert.match(html, /aria-label="Customer groups"/); assert.match(html, /Ready to buy/);
  assert.match(html, /Test 101/); assert.match(html, /role="dialog"/); assert.match(html, /Synthetic gown/); assert.match(html, /shopify:\/\/admin\/customers\/101/);
  const empty = await renderAdmin("app.customers", { ...result, rows: [], total: 0, detail: null, totals: { customers: 0, saved: 0, buyers: 0, readyToBuy: 0 } });
  assert.match(empty, /No wishlist customers yet/); assert.doesNotMatch(empty, /role="dialog"/);
});

test("an item bought after it was saved moves from Saved to Bought in the list and drawer", async () => {
  assert.deepEqual([...api.boughtAfterSaving(
    [{ wishlistId: "w1", variantId: "9", createdAt: ago(20) }, { wishlistId: "w1", variantId: "8", createdAt: ago(2) }],
    [{ wishlistId: "w1", variantId: "9", createdAt: ago(10) }, { wishlistId: "w1", variantId: "8", createdAt: ago(5) }],
  )], ["w1:9"]); // size 8 was bought before it was saved again, so it is still saved
  const { db, admin } = fixture();
  const original = db.analytics.findMany;
  db.analytics.findMany = async query => query.where.eventType === "PURCHASE"
    ? [{ wishlistId: "w1", variantId: "9", createdAt: ago(10), netRevenue: "40.00", currency: "USD" }]
    : original(query);
  db.wishlistItem.findMany = async query => query.where.wishlistId?.in
    ? [{ wishlistId: "w1", variantId: "9", createdAt: ago(20) }]
    : [{ variantId: "9", createdAt: ago(20), variantItem: { product_title: "Synthetic gown" } }];
  const result = JSON.parse(JSON.stringify(await api.loadCustomers(db, admin, "fixture.myshopify.com", new URLSearchParams({ customer: "101" }), { now })));
  assert.equal(result.rows.find(row => row.customerId === "101").saved, 4); // 5 saved, 1 bought
  assert.equal(result.totals.saved, 7);
  assert.deepEqual(result.detail.items, []); // the bought gown is not under Saved
  assert.equal(result.detail.purchases.length, 1);
});
