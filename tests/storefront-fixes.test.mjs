import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { load, root } from "./helpers/modules.mjs";

const read = file => readFile(path.join(root, file), "utf8");
const snippetFile = "extensions/theme-extension/snippets/wishlistIconInProducts.liquid";

test("a filled card heart removes the saved variants of that product instead of adding the first one", async () => {
  const snippet = await read(snippetFile);
  assert.match(snippet, /const findSavedVariantIds = async \(handle, productData\)/);
  // Only card hearts (not the product page button) fall back to "any saved variant of this product".
  assert.match(snippet, /if \(!removeIds\.length && !btn\.classList\.contains\('wishlist-product-page-btn'\)\)/);
  assert.match(snippet, /removeIds = await findSavedVariantIds\(handle, productData\)/);
  assert.match(snippet, /const isRemoving = removeIds\.length > 0;/);
  assert.match(snippet, /wishlist\.filter\(id => !removeIds\.includes\(id\)\)/);
  assert.match(snippet, /for \(const targetId of \(isRemoving \? removeIds : \[variantId\]\)\)/);
  assert.match(snippet, /variantId: targetId,/);
  assert.match(snippet, /removeIds\.filter\(id => !removedIds\.includes\(id\)\)/);
});

test("the app embed merges translations and keeps its customer id out of the global scope", async () => {
  const snippet = await read(snippetFile);
  assert.match(snippet, /window\.wishlist_translations = Object\.assign\(window\.wishlist_translations \|\| \{\}, \{/);
  const page = await read("extensions/theme-extension/blocks/wishlist_page.liquid");
  assert.match(page, /remove_error:/);
  assert.doesNotMatch(page, /block\.settings\.card_border/);
  const beforeIife = snippet.slice(snippet.indexOf("<script>"), snippet.indexOf("if (window.wishlistInitialized) return;"));
  assert.doesNotMatch(beforeIife, /const (customerId|customerTags|getMyshopifyDomain|getCdnBase)\b/);
  assert.match(snippet, /window\.wishlistInitialized = true;\s+\/\/[^\n]*\n\s+const customerId = '\{\{ customer\.id \}\}' \|\| null;/);
});

test("guest price hiding follows the same wholesale-only rule on the wishlist page and the side panel", async () => {
  const wishlist = await read("extensions/theme-extension/assets/wishlist.js");
  const experience = await read("extensions/theme-extension/assets/experience.js");
  assert.match(wishlist, /customConfig\.storeType === "wholesale" && customConfig\.hidePriceGuest && !CUSTOMER_ID/);
  assert.match(experience, /hidePrices = Boolean\(config\.storeType === "wholesale" && config\.hidePriceGuest && !customer\.id\)/);
  assert.doesNotMatch(experience, /hidePrices = Boolean\(config\.hidePriceGuest/);
});

test("storefront links keep the locale prefix and the side panel can remove saved products", async () => {
  const wishlist = await read("extensions/theme-extension/assets/wishlist.js");
  const experience = await read("extensions/theme-extension/assets/experience.js");
  for (const source of [wishlist, experience]) {
    assert.doesNotMatch(source, /href: `\/products\/|href="\/products\/|href='\/products\/|"\/account\/login"|'\/account\/login'|location\.assign\("\/pages\//);
  }
  assert.match(wishlist, /if \(wishlist\.length === 0\) renderWishlist\(\[\]\);/);
  assert.match(experience, /button\("Remove", \(\) => removeSaved\(item\)\)/);
  assert.match(experience, /request\("\/wishlist", \{ status: "remove", variantId: String\(item\.variantId\) \}\)/);
});

test("Flow check reads the customer reference field (GID or number) and returns a typed value", async () => {
  for (const [properties, expected] of [[{ customer_id: "gid://shopify/Customer/42", variantId: "22" }, "42"], [{ customer_id: 42 }, "42"], [{ customerId: "7", customer_id: 42 }, "7"]]) {
    let query;
    const api = await load("app/routes/api.flow.check-wishlist.jsx", {
      [path.join(root, "app/shopify.server.js")]: { authenticate: { flow: async () => ({ session: { shop: "a.myshopify.com" }, payload: { properties } }) } },
      [path.join(root, "app/db.server.js")]: { default: { wishlistItem: { findFirst: async input => { query = input; return { id: "item" }; } } } },
      "react-router": { data: (data, options = {}) => ({ data, ...options }) },
    });
    const response = await api.action({ request: new Request("https://app.test/api/flow/check-wishlist", { method: "POST" }) });
    assert.equal(query.where.wishlist.customerId, expected);
    assert.deepEqual(JSON.parse(JSON.stringify(response.data.return_value)), { isInWishlist: true });
    assert.equal(response.data.is_in_wishlist, true);
  }
  const toml = await read("extensions/check-item-in-wishlist/shopify.extension.toml");
  assert.match(toml, /schema = "\.\/schema\.graphql"/);
  assert.match(toml, /return_type_ref = "WishlistCheckResult"/);
  const schema = await read("extensions/check-item-in-wishlist/schema.graphql");
  assert.match(schema, /type WishlistCheckResult \{[\s\S]*isInWishlist: Boolean!/);
});

test("wishlist page reloads keep the header counter caches in step and shared links never import by themselves", async () => {
  const wishlist = await read("extensions/theme-extension/assets/wishlist.js");
  const remember = wishlist.slice(wishlist.indexOf("function rememberOwnList(items)"), wishlist.indexOf("async function showSharedWishlist"));
  assert.match(remember, /localStorage\.setItem\(WISHLIST_KEY, JSON\.stringify\(items\.map\(\(item\) => String\(item\.variantId\)\)\)\)/);
  assert.match(remember, /localStorage\.setItem\(WISHLIST_KEY \+ "_handles"/);
  assert.match(remember, /document\.dispatchEvent\(new CustomEvent\("wishlist:updated"\)\)/);
  const fetchBlock = wishlist.slice(wishlist.indexOf("async function fetchWishlist"), wishlist.indexOf("// --- Shared wishlist view"));
  assert.match(fetchBlock, /rememberOwnList\(items\);[\s\S]*showSharedWishlist\(viewingShared, items\)[\s\S]*renderWishlist\(items\)/);
  assert.doesNotMatch(fetchBlock, /bulk_add/); // opening a link only shows the products
  assert.doesNotMatch(wishlist, /handleSharedWishlist/);
  const save = wishlist.slice(wishlist.indexOf("async function saveSharedItems"), wishlist.indexOf("window.handleShare = () =>"));
  assert.match(save, /status: "bulk_add"/); assert.match(save, /offset \+= 100/); assert.match(save, /rememberOwnList\(/);
  const snippet = await read("extensions/theme-extension/snippets/wishlistIconInProducts.liquid");
  assert.match(snippet, /document\.addEventListener\('wishlist:updated', updateUI\)/); // the header badge listens
});
