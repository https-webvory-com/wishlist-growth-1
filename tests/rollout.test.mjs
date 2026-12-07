import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { roadmapShops, roadmapEnabledForShop } from "../app/utils/launch-mode.js";
import { load, root } from "./helpers/modules.mjs";

test("roadmap rollout defaults off and accepts only exact configured permanent Shopify domains", () => {
  assert.equal(roadmapEnabledForShop("a.myshopify.com"), false);
  const environment = { APP_ROADMAP_SHOPS: " A.myshopify.com, b.myshopify.com,a.myshopify.com,*,https://other.myshopify.com,a.myshopify.com.evil.test" };
  assert.deepEqual(roadmapShops(environment), ["a.myshopify.com", "b.myshopify.com"]);
  assert.equal(roadmapEnabledForShop("a.myshopify.com", environment), true);
  assert.equal(roadmapEnabledForShop("aa.myshopify.com", environment), false);
  assert.equal(roadmapEnabledForShop(undefined, environment), false);
});

test("storefront rollout uses the authenticated store instead of a spoofed query parameter", async () => {
  const allowed = [];
  const api = await load("app/utils/storefront.server.js", {
    [path.join(root, "app/shopify.server.js")]: { authenticate: { public: { appProxy: async () => ({ session: { shop: "actual.myshopify.com" }, admin: {} }) } } },
    [path.join(root, "app/utils/rollout.server.js")]: { roadmapForShop: shop => allowed.includes(shop) },
  });
  const request = new Request("https://app.test/api/lists?shop=allowed.myshopify.com&logged_in_customer_id=42");
  allowed.push("allowed.myshopify.com"); await assert.rejects(api.authenticateStorefront(request), error => error.status === 404);
  allowed.push("actual.myshopify.com"); const context = await api.authenticateStorefront(request);
  assert.equal(context.shop, "actual.myshopify.com"); assert.equal(context.customerId, "42");
});

test("APP_ROADMAP_ALL_SHOPS=true turns the rollout on for every valid store and the worker serves all stores", async () => {
  const { roadmapAllShops, roadmapShopFilter } = await import("../app/utils/launch-mode.js");
  const all = { APP_ROADMAP_ALL_SHOPS: "true" };
  assert.equal(roadmapAllShops(all), true); assert.equal(roadmapShopFilter(all), undefined);
  assert.equal(roadmapEnabledForShop("anything.myshopify.com", all), true);
  assert.equal(roadmapEnabledForShop("evil.example.com", all), false); assert.equal(roadmapEnabledForShop(undefined, all), false);
  for (const value of ["", "false", "1", "yes"]) assert.equal(roadmapAllShops({ APP_ROADMAP_ALL_SHOPS: value }), false, value);
  // "*" in the list still does not mean every store.
  assert.equal(roadmapEnabledForShop("other.myshopify.com", { APP_ROADMAP_SHOPS: "*" }), false);
  assert.deepEqual(roadmapShopFilter({ APP_ROADMAP_SHOPS: "a.myshopify.com" }), { in: ["a.myshopify.com"] });
});

test("the Dashboard data route is open to stores outside the rollout and to report roles", async () => {
  const { isOriginalAdminPath } = await import("../app/utils/launch-mode.js");
  const { permissionForPath } = await import("../app/utils/roles.js");
  assert.equal(isOriginalAdminPath("/app/dashboard-data"), true);
  assert.equal(permissionForPath("/app/dashboard-data"), "reports.read");
});
