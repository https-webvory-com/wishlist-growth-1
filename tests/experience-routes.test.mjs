import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";
const dbPath = path.join(root, "app/db.server.js");
const shopifyPath = path.join(root, "app/shopify.server.js");

test("Shopify recovery can be enabled without external credentials and does not erase optional provider settings", async () => {
  let saved;
  const api = await load("app/routes/app.recovery.jsx", {
    "react-router": { Form() {}, Link() {}, useActionData() {}, useLoaderData() {}, useNavigation() {}, useRevalidator() {} }, "@shopify/app-bridge-react": { useAppBridge() {} },
    react: { createElement() {}, useEffect() {}, useId() {}, useRef() {}, useState() {} },
    "../styles/settings.css?url": { default: "settings.css" }, "../styles/analytics.css?url": { default: "analytics.css" },
    [shopifyPath]: { authenticate: { admin: async () => ({ session: { shop: "a.myshopify.com" } }) } },
    [dbPath]: { default: { settings: { findUnique: async () => ({}), upsert: async query => { saved = query; } } } },
    [path.join(root, "app/utils/planLimit.server.js")]: { requireIntegrationAccess: async () => {}, requireAlertAccess: async () => {}, hasAlertAccess: async () => true },
    [path.join(root, "app/utils/recovery.server.js")]: { runRecovery() {} },
    [path.join(root, "app/utils/product-alerts.server.js")]: { runProductAlerts() {} },
  }, {}, { transform: source => source.slice(0, source.indexOf("export default function")) });
  const result = await api.action({ request: new Request("https://app.test", { method: "POST", body: new URLSearchParams({ intent: "save", enabled: "on", provider: "shopify" }) }) });
  assert.equal(result.success, true); assert.equal(saved.where.shop, "a.myshopify.com"); assert.equal(saved.update.shopifyFlowEnabled, true); assert.equal(saved.update.recoveryProvider, "shopify"); assert.equal(saved.update.emailSender, undefined); assert.equal(saved.update.brevoApiKey, undefined);
});

test("experience saves are isolated to the authenticated merchant and preserve unrelated settings", async () => {
  let query;
  const api = await load("app/routes/app.experience.jsx", {
    "react-router": { Form() {}, Link() {}, useActionData() {}, useLoaderData() {}, useNavigation() {}, useSubmit() {} },
    "../styles/analytics.css?url": { default: "analytics.css" },
    [shopifyPath]: { authenticate: { admin: async () => ({ session: { shop: "a.myshopify.com" } }) } },
    [dbPath]: { default: { customization: { upsert: async input => { query = input; } } } },
  }, {}, { transform: source => source.slice(0, source.indexOf("export default function")) });
  const request = fields => new Request("https://app.test?shop=other.myshopify.com", { method: "POST", body: new URLSearchParams(fields) });
  assert.equal((await api.action({ request: request({ floatingLauncher: "on", wishlistDrawer: "on", customCss: ".wishlist__title { color: purple; }" }) })).success, true);
  assert.equal(query.where.shop, "a.myshopify.com"); assert.equal(query.update.floatingLauncher, true); assert.equal(query.update.stickyMobile, false); assert.equal(query.update.cardIconColor, undefined);
  query = null;
  assert.match((await api.action({ request: request({ customCss: "x".repeat(20001) }) })).error, /20,000/); assert.equal(query, null);
});

for (const mode of ["valid", "bad ID", "mismatched product", "wrong method", "wrong content type"]) test(`product view route ${mode}`, async () => {
  const writes = [];
  const api = await load("app/routes/api.activity.jsx", {
    "react-router": { data: (data, options) => ({ data, ...options }) },
    [dbPath]: { default: { analytics: { create: async () => { throw new Error("views are daily totals, not Analytics rows"); } } } },
    [path.join(root, "app/utils/product-views.js")]: { recordView: (client, shop, variantId) => writes.push({ shop, variantId }) },
    [path.join(root, "app/utils/storefront.server.js")]: { privateHeaders: { "Cache-Control": "private, no-store" }, authenticateStorefront: async () => ({ shop: "a.myshopify.com", admin: { graphql: async () => ({ json: async () => ({ data: { productVariant: { product: { id: mode === "mismatched product" ? "gid://shopify/Product/99" : "gid://shopify/Product/11" } } } }) }) } }) },
  });
  const response = await api.action({ request: new Request("https://app.test", { method: mode === "wrong method" ? "PUT" : "POST", headers: { "Content-Type": mode === "wrong content type" ? "text/plain" : "application/json" }, body: JSON.stringify({ productId: mode === "bad ID" ? "x" : "11", variantId: "22", shop: "other.myshopify.com" }) }) });
  if (mode === "valid") { assert.equal(response.data.success, true); assert.deepEqual(writes, [{ shop: "a.myshopify.com", variantId: "22" }]); }
  else { assert.equal(response.status, { "bad ID": 400, "mismatched product": 404, "wrong method": 405, "wrong content type": 415 }[mode]); assert.equal(writes.length, 0); }
});

test("product views skip bots and ask Shopify once per variant, not on every view", async () => {
  const writes = []; let lookups = 0, signIns = 0;
  const api = await load("app/routes/api.activity.jsx", {
    "react-router": { data: (data, options) => ({ data, ...options }) },
    [dbPath]: { default: {} },
    [path.join(root, "app/utils/product-views.js")]: { recordView: (client, shop, variantId) => writes.push({ shop, variantId }) },
    [path.join(root, "app/utils/storefront.server.js")]: { privateHeaders: {}, authenticateStorefront: async () => { signIns++; return { shop: "a.myshopify.com", admin: { graphql: async () => { lookups++; return { json: async () => ({ data: { productVariant: { product: { id: "gid://shopify/Product/11" } } } }) }; } } }; } },
  });
  const view = userAgent => api.action({ request: new Request("https://app.test", { method: "POST", headers: { "Content-Type": "application/json", ...(userAgent ? { "User-Agent": userAgent } : {}) }, body: JSON.stringify({ productId: "11", variantId: "22" }) }) });
  const bot = await view("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
  assert.equal(bot.data.counted, false);
  // Bots are answered before the store sign-in check, so no database work at all.
  assert.equal(writes.length, 0); assert.equal(lookups, 0); assert.equal(signIns, 0);
  await view("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1");
  await view("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36");
  await view(null);
  assert.equal(writes.length, 3);
  assert.equal(lookups, 1);
});
