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
