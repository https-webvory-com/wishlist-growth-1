import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { ICON_PATHS, cleanCustomIcon, normalizePdpDesign } from "../app/utils/pdp-design.js";
import { load, root } from "./helpers/modules.mjs";

const plain = value => JSON.parse(JSON.stringify(value));
const dbPath = path.join(root, "app/db.server.js");
const jsx = { transform: (source, filename) => filename.endsWith(".jsx") ? ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext } }).outputText : source };

test("design settings keep the original look by default and refuse unknown values", () => {
  const none = { customIconEmpty: "", customIconFilled: "", pdpExcludeSelector: "", pdpMediaSelector: "" };
  assert.deepEqual(normalizePdpDesign(), { wishlistIcon: "heart", ...none, pdpBtnType: "icon_text", pdpBtnStyle: "solid", pdpBtnPosition: "below", pdpShowSaveCount: false, pdpSaveCountMin: 5 });
  assert.deepEqual(normalizePdpDesign({ wishlistIcon: "star", pdpBtnType: "icon", pdpBtnStyle: "outline", pdpBtnPosition: "right", pdpShowSaveCount: "on", pdpSaveCountMin: "10" }), { wishlistIcon: "star", ...none, pdpBtnType: "icon", pdpBtnStyle: "outline", pdpBtnPosition: "right", pdpShowSaveCount: true, pdpSaveCountMin: 10 });
  assert.equal(normalizePdpDesign({ pdpBtnPosition: "image_bl" }).pdpBtnPosition, "image_bl");
  assert.equal(normalizePdpDesign({ pdpBtnPosition: "image_middle" }).pdpBtnPosition, "below");
  assert.deepEqual(normalizePdpDesign({ wishlistIcon: "<script>", pdpBtnType: "huge", pdpBtnStyle: "x", pdpBtnPosition: "top", pdpShowSaveCount: "yes", pdpSaveCountMin: "7" }), normalizePdpDesign());
});

test("uploaded icons: only small PNG, WebP or SVG images without scripts are kept", () => {
  const svg = (markup) => `data:image/svg+xml;base64,${Buffer.from(markup).toString("base64")}`;
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const heart = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 21 3 12a5 5 0 0 1 9-6 5 5 0 0 1 9 6z"/></svg>');
  assert.equal(cleanCustomIcon(png), png);
  assert.equal(cleanCustomIcon(heart), heart);
  for (const bad of [
    svg('<svg onload="alert(1)"></svg>'),
    svg('<svg><script>alert(1)</script></svg>'),
    svg('<svg><a href="javascript:alert(1)"><path/></a></svg>'),
    svg('<svg><foreignObject><div/></foreignObject></svg>'),
    svg("not an svg"),
    "data:text/html;base64,PGgxPmhpPC9oMT4=",
    "data:image/jpeg;base64,/9j/4AAQ",
    "https://example.com/icon.png",
    `data:image/png;base64,${"A".repeat(50000)}`,
  ]) assert.equal(cleanCustomIcon(bad), "", bad.slice(0, 40));
  // "Your own" needs the first image; the second is dropped without it.
  assert.equal(normalizePdpDesign({ wishlistIcon: "custom" }).wishlistIcon, "heart");
  assert.deepEqual(normalizePdpDesign({ wishlistIcon: "custom", customIconFilled: png }), normalizePdpDesign({ wishlistIcon: "heart" }));
  const saved = normalizePdpDesign({ wishlistIcon: "custom", customIconEmpty: heart, customIconFilled: png });
  assert.deepEqual([saved.wishlistIcon, saved.customIconEmpty, saved.customIconFilled], ["custom", heart, png]);
});

test("the schema defaults match the original look", async () => {
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  const model = schema.split("model Customization {")[1].split("\n}")[0];
  for (const [field, value] of Object.entries({ wishlistIcon: '"heart"', pdpBtnType: '"icon_text"', pdpBtnStyle: '"solid"', pdpBtnPosition: '"below"', pdpShowSaveCount: "false", pdpSaveCountMin: "5", customIconEmpty: '""', customIconFilled: '""' })) {
    assert.match(model, new RegExp(`${field}\\s+\\w+\\s+@default\\(${value}\\)`), field);
  }
});

const routerData = { data: (value, init) => ({ data: value, init }) };
async function saveCount({ settings, items = [], productId = "111" }) {
  const calls = [];
  const db = {
    customization: { findUnique: async () => settings },
    wishlist: { count: async query => { calls.push(query); return items.length; } },
  };
  const api = await load("app/routes/api.save-count.jsx", {
    "react-router": routerData,
    [dbPath]: { default: db },
    [path.join(root, "app/utils/storefront.server.js")]: { authenticateStorefront: async () => ({ shop: "a.myshopify.com" }) },
  });
  const response = await api.loader({ request: new Request(`https://app.test/api/save-count?productId=${productId}`) });
  return { response, calls, api };
}
const body = async response => plain(response.data);

test("saved-by count: off unless turned on, and hidden below the merchant's minimum", async () => {
  let result = await saveCount({ settings: null });
  assert.deepEqual(await body(result.response), { count: null });
  assert.equal(result.calls.length, 0);
  result = await saveCount({ settings: { pdpShowSaveCount: true, pdpSaveCountMin: 5 }, items: [{}, {}, {}] });
  assert.deepEqual(await body(result.response), { count: null });
  result = await saveCount({ settings: { pdpShowSaveCount: true, pdpSaveCountMin: 3 }, items: [{}, {}, {}] });
  assert.deepEqual(await body(result.response), { count: 3 });
  // One shopper with two sizes saved counts once; only this store's wishlists count.
  // The database counts wishlists (never one row per saver loaded into memory).
  assert.deepEqual(plain(result.calls[0]), { where: { shop: "a.myshopify.com", items: { some: { productId: "111" } } } });
  // Repeated product page views within 5 minutes reuse the count.
  await result.api.loader({ request: new Request("https://app.test/api/save-count?productId=111") });
  assert.equal(result.calls.length, 1);
  const bad = await load("app/routes/api.save-count.jsx", { "react-router": routerData, [dbPath]: { default: {} }, [path.join(root, "app/utils/storefront.server.js")]: { authenticateStorefront: async () => ({ shop: "a.myshopify.com" }) } });
  await assert.rejects(bad.loader({ request: new Request("https://app.test/api/save-count?productId=abc") }), error => error.status === 400);
});

test("Appearance saves only known design values", async () => {
  const writes = [];
  const api = await load("app/routes/app.customization.jsx", {
    "react-router": { Form() {}, useActionData() {}, useLoaderData() {}, useNavigation() {}, useBlocker() {} },
    "react/jsx-runtime": { jsx() {}, jsxs() {}, Fragment() {} },
    "@shopify/app-bridge-react": { useAppBridge() {} },
    "../styles/analytics.css?url": { default: "analytics.css" },
    [path.join(root, "app/graphQl/query.js")]: { GET_MAIN_THEME: "" },
    [path.join(root, "app/shopify.server.js")]: { authenticate: { admin: async () => ({ session: { shop: "a.myshopify.com" } }) } },
    [dbPath]: { default: { customization: { upsert: async query => { writes.push(query); return {}; } } } },
  }, {}, jsx);
  const form = new URLSearchParams({ wishlistIcon: "bookmark", pdpBtnType: "text", pdpBtnStyle: "plain", pdpBtnPosition: "left", pdpShowSaveCount: "on", pdpSaveCountMin: "25" });
  await api.action({ request: new Request("https://app.test/app/customization", { method: "POST", body: form }) });
  for (const key of ["update", "create"]) {
    const saved = writes[0][key];
    assert.deepEqual([saved.wishlistIcon, saved.pdpBtnType, saved.pdpBtnStyle, saved.pdpBtnPosition, saved.pdpShowSaveCount, saved.pdpSaveCountMin], ["bookmark", "text", "plain", "left", true, 25], key);
  }
  await api.action({ request: new Request("https://app.test/app/customization", { method: "POST", body: new URLSearchParams({ pdpBtnPosition: "javascript:" }) }) });
  assert.equal(writes[1].update.pdpBtnPosition, "below");
  assert.equal(writes[1].update.pdpShowSaveCount, false);
});

test("the storefront button follows the design settings", async () => {
  const snippet = await readFile(path.join(root, "extensions/theme-extension/snippets/wishlistIconInProducts.liquid"), "utf8");
  // Same icons as the admin preview.
  for (const [name, d] of Object.entries(ICON_PATHS)) assert.ok(snippet.includes(`${name}: "${d}"`), name);
  // Every icon on the page uses the chosen path.
  assert.equal((snippet.match(/class="wishlist-icon-path" d="\$\{iconPath\(\)\}"/g) || []).length, 3);
  // Unknown values fall back to the original look.
  assert.match(snippet, /pick\(customConfig\.pdpBtnPosition, \['below', 'above', 'left', 'right', 'image', 'image_tl', 'image_br', 'image_bl'\], 'below'\)/);
  // "On product image" goes on the product photo, falls back below without one, and is never added twice.
  assert.match(snippet, /if \(media\) \{ media\.classList\.add\('wishlist-image-host'\); btn\.classList\.add\('wl-pos-image'\); media\.appendChild\(btn\); return; \}/);
  assert.match(snippet, /\.wishlist-image-host \.wishlist-product-page-btn\[data-product-id=/);
  // "Your own" icon: only image data URLs switch the page to the uploaded images.
  assert.ok(snippet.includes(String.raw`customConfig.wishlistIcon === 'custom' && /^data:image\/(png|webp|svg\+xml);base64,/.test(empty)`));
  assert.match(snippet, /html\.wl-custom-icon-on \.is-active \.wl-custom-filled \{ display: block !important; \}/);
  assert.match(snippet, /placePdpButton\(btn, addBtn, productForm, pdpDesign\(\)\.position\)/);
  // Left/right fall back below when the theme has no room.
  assert.match(snippet, /getBoundingClientRect\(\)\.width < 200/);
  // An icon-only button keeps an accessible name, and the count comes from the server.
  assert.match(snippet, /el\.setAttribute\('aria-label', text\.textContent\)/);
  assert.match(snippet, /\$\{APP_URL\}\/save-count\?productId=/);
  const proxy = await readFile(path.join(root, "app/utils/storefront.server.js"), "utf8");
  assert.match(proxy, /"\/api\/save-count"/);
});
