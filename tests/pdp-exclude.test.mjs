import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { cleanSelector, normalizePdpDesign, PDP_EXCLUDE_MAX } from "../app/utils/pdp-design.js";
import { root } from "./helpers/modules.mjs";

const snippetPath = path.join(root, "extensions/theme-extension/snippets/wishlistIconInProducts.liquid");

test("the merchant's 'don't show inside' selector is kept as selector text only", () => {
  assert.equal(normalizePdpDesign().pdpExcludeSelector, "");
  assert.equal(normalizePdpDesign({ pdpExcludeSelector: "  #upsell, .addons > li  " }).pdpExcludeSelector, "#upsell, .addons > li");
  assert.equal(cleanSelector("<style>{x}</style>;.ok"), "style>x/style>.ok");
  assert.equal(cleanSelector("a".repeat(400)).length, PDP_EXCLUDE_MAX);
  assert.equal(cleanSelector(null), "");
});

test("the setting is stored with an empty default and a migration", async () => {
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  assert.match(schema.split("model Customization {")[1].split("\n}")[0], /pdpExcludeSelector\s+String\s+@default\(""\)/);
  const sql = await readFile(path.join(root, "prisma/migrations/20261211120000_pdp_exclude_selector/migration.sql"), "utf8");
  assert.match(sql, /ADD COLUMN "pdpExcludeSelector" TEXT NOT NULL DEFAULT ''/);
});

test("the product page button skips cart drawers, cart pop-ups and the cart form, not quick views", async () => {
  const snippet = await readFile(snippetPath, "utf8");
  assert.ok(snippet.includes("if (inNoButtonArea(addBtn)) return;"), "injection checks the area first");
  assert.ok(snippet.includes("removeExcludedPdpButtons();"), "buttons already placed are removed when settings arrive");
  assert.ok(snippet.includes("el.closest(custom)") && snippet.includes("catch (e)"), "merchant selector is used and an invalid one is ignored");
  const areas = snippet.match(/const CART_AREAS = '([^']+)'/)[1];
  for (const name of ["cart-drawer", "#CartDrawer", ".side-cart", "cart-notification", 'form[action$="/cart"]']) assert.ok(areas.includes(name), name);
  const names = new RegExp(snippet.match(/const CART_BOX_NAME = \/(.+)\/i;/)[1], "i");
  for (const name of ["CartDrawer", "cart-drawer", "ajax-cart", "mini_cart", "side-cart", "cart-popup"]) assert.ok(names.test(name), name);
  for (const name of ["QuickAdd-123", "quick-add-modal", "product-modal", "menu-drawer", "add-to-cart-form"]) assert.ok(!names.test(name), name);
});

// A tiny element tree: enough of closest / matches / querySelectorAll / contains for findProductMedia.
function el(tag, classes = [], children = [], size = [400, 600]) {
  const node = { tag, classes, children, parentElement: null };
  for (const child of children) child.parentElement = node;
  node.matches = (sel) => sel.split(",").map((s) => s.trim()).some((s) => (s.startsWith(".") ? classes.includes(s.slice(1)) : s === tag));
  node.closest = (sel) => { for (let n = node; n; n = n.parentElement) if (n.matches(sel)) return n; return null; };
  node.querySelectorAll = (sel) => { const out = []; const walk = (n) => n.children.forEach((c) => { if (c.matches(sel)) out.push(c); walk(c); }); walk(node); return out; };
  node.contains = (other) => { for (let n = other; n; n = n.parentElement) if (n === node) return true; return false; };
  node.getClientRects = () => (size ? [{}] : []);
  node.getBoundingClientRect = () => ({ width: size ? size[0] : 0, height: size ? size[1] : 0 });
  return node;
}

async function loadFindProductMedia(customConfig = {}, document = el("html")) {
  const snippet = await readFile(snippetPath, "utf8");
  const selector = snippet.match(/const PRODUCT_MEDIA_SELECTOR = '([^']+)'/)[1];
  const usable = snippet.match(/const usableBox = (\(el\) => [^;]+);/)[1];
  const source = snippet.match(/const findProductMedia = (\(addBtn\) => \{[\s\S]*?\n {6}\};)/)[1];
  return new Function("PRODUCT_MEDIA_SELECTOR", "inNoButtonArea", "customConfig", "document", `const usableBox = ${usable}; return ${source.slice(0, -1)}`)(selector, () => false, customConfig, document);
}

test("'On product image' finds the photos beside <product-info> (Dawn-style themes)", async () => {
  const findProductMedia = await loadFindProductMedia();
  // Wholesale Dress Outlet: section > .product > [.product__media-wrapper > media-gallery, info > product-info > form > button]
  const addBtn = el("button");
  const wrapper = el("div", ["product__media-wrapper"], [el("media-gallery")]);
  el("section", ["shopify-section"], [el("div", ["product"], [wrapper, el("div", [], [el("product-info", [], [el("form", [], [addBtn])])])])]);
  assert.equal(findProductMedia(addBtn), wrapper);
});

test("'On product image' works on any theme: the biggest photo's column, else below the cart button", async () => {
  const findProductMedia = await loadFindProductMedia();
  // A theme with unknown class names: the photo column is found from its biggest photo.
  const addBtn = el("button");
  const column = el("div", ["pp-left"], [el("div", ["slider"], [el("img"), el("img", [], [], [80, 80])])]);
  el("div", ["shopify-section"], [el("div", ["pp"], [column, el("div", ["pp-right"], [el("form", [], [addBtn])])])]);
  assert.equal(findProductMedia(addBtn), column);
  // A hidden (mobile-only) gallery and small icons are skipped; no photo means below the cart button.
  const btn2 = el("button");
  el("div", ["shopify-section"], [el("div", ["product__media-wrapper"], [], null), el("img", [], [], [40, 40]), el("product-info", [], [btn2])]);
  assert.equal(findProductMedia(btn2), null);
});

test("the merchant's 'Photo area' selector wins, is stored, and a broken one is ignored", async () => {
  assert.equal(normalizePdpDesign().pdpMediaSelector, "");
  assert.equal(normalizePdpDesign({ pdpMediaSelector: " .my-gallery " }).pdpMediaSelector, ".my-gallery");
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  assert.match(schema.split("model Customization {")[1].split("\n}")[0], /pdpMediaSelector\s+String\s+@default\(""\)/);
  const sql = await readFile(path.join(root, "prisma/migrations/20261212120000_pdp_media_selector/migration.sql"), "utf8");
  assert.match(sql, /ADD COLUMN "pdpMediaSelector" TEXT NOT NULL DEFAULT ''/);

  const addBtn = el("button");
  const named = el("div", ["product__media-wrapper"]);
  const own = el("div", ["my-gallery"]);
  el("div", ["shopify-section"], [named, own, el("product-info", [], [addBtn])]);
  assert.equal((await loadFindProductMedia({ pdpMediaSelector: ".my-gallery" }))(addBtn), own);
  assert.equal((await loadFindProductMedia({ pdpMediaSelector: ".nothing-here" }))(addBtn), named);
  const broken = el("div");
  broken.querySelectorAll = () => { throw new SyntaxError("bad selector"); };
  const btn2 = el("button");
  const named2 = el("div", ["product__media-wrapper"]);
  const section2 = el("div", ["shopify-section"], [named2, el("product-info", [], [btn2])]);
  const realQuery = section2.querySelectorAll;
  section2.querySelectorAll = (sel) => { if (sel === "a[") throw new SyntaxError("bad selector"); return realQuery(sel); };
  assert.equal((await loadFindProductMedia({ pdpMediaSelector: "a[" }, broken))(btn2), named2);
});
