import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { CARD_ICON_DEFAULTS, normalizeCardIcon } from "../app/utils/card-icon.js";
import { root } from "./helpers/modules.mjs";

test("card heart background and outline colour keep only known values", () => {
  assert.deepEqual(normalizeCardIcon(), { cardIconBackground: "circle", cardIconOutlineColor: "#121212", wishlistPageRemoveBg: "circle" });
  assert.deepEqual(normalizeCardIcon({ cardIconBackground: "shadow", cardIconOutlineColor: " #FFF ", wishlistPageRemoveBg: "none" }), { cardIconBackground: "shadow", cardIconOutlineColor: "#FFF", wishlistPageRemoveBg: "none" });
  assert.equal(normalizeCardIcon({ wishlistPageRemoveBg: "big" }).wishlistPageRemoveBg, "circle");
  assert.equal(normalizeCardIcon({ cardIconBackground: "none" }).cardIconBackground, "none");
  assert.equal(normalizeCardIcon({ cardIconBackground: "square" }).cardIconBackground, "circle");
  assert.equal(normalizeCardIcon({ cardIconOutlineColor: "red;}" }).cardIconOutlineColor, "#121212");
  assert.deepEqual(CARD_ICON_DEFAULTS, normalizeCardIcon({}));
});

test("the settings are stored with a white-circle default and a migration", async () => {
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  const model = schema.split("model Customization {")[1].split("\n}")[0];
  assert.match(model, /cardIconBackground\s+String\s+@default\("circle"\)/);
  assert.match(model, /cardIconOutlineColor\s+String\s+@default\("#121212"\)/);
  const sql = await readFile(path.join(root, "prisma/migrations/20261216120000_card_icon_background/migration.sql"), "utf8");
  assert.match(sql, /ADD COLUMN "cardIconBackground" TEXT NOT NULL DEFAULT 'circle'/);
  assert.match(sql, /ADD COLUMN "cardIconOutlineColor" TEXT NOT NULL DEFAULT '#121212'/);
});

test("the admin saves and resets both settings", async () => {
  const route = await readFile(path.join(root, "app/routes/app.customization.jsx"), "utf8");
  assert.equal(route.split("...normalizeCardIcon(data),").length - 1, 2, "saved on update and create");
  assert.equal(route.split("...CARD_ICON_DEFAULTS,").length - 1, 2, "loader default and reset");
  assert.ok(route.includes('name="cardIconBackground"') && route.includes('name="cardIconOutlineColor"'));
});

test("storefront card hearts use the white circle unless the shop picked another look", async () => {
  const snippet = await readFile(path.join(root, "extensions/theme-extension/snippets/wishlistIconInProducts.liquid"), "utf8");
  assert.ok(snippet.includes('html:not([data-wg-card-bg="none"]):not([data-wg-card-bg="shadow"]) .wishlist-btn-container .wishlist-toggle-btn'), "circle is the default before settings load");
  assert.ok(snippet.includes('html[data-wg-card-bg="shadow"]'));
  assert.ok(snippet.includes("stroke: var(--wishlist-card-icon-outline, #121212);"));
  assert.equal(snippet.split("applyCardIconLook(").length - 1, 3, "defined once, used for cached and fresh settings");
});

test("the wishlist page remove (X) button has its own background setting, white circle by default", async () => {
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  assert.match(schema.split("model Customization {")[1].split("\n}")[0], /wishlistPageRemoveBg\s+String\s+@default\("circle"\)/);
  const sql = await readFile(path.join(root, "prisma/migrations/20261216130000_wishlist_remove_bg/migration.sql"), "utf8");
  assert.match(sql, /ADD COLUMN "wishlistPageRemoveBg" TEXT NOT NULL DEFAULT 'circle'/);
  const route = await readFile(path.join(root, "app/routes/app.customization.jsx"), "utf8");
  assert.ok(route.includes('name="wishlistPageRemoveBg"'));
  const css = await readFile(path.join(root, "extensions/theme-extension/assets/wishlist.css"), "utf8");
  assert.ok(css.includes('html:not([data-wg-remove-bg="none"]):not([data-wg-remove-bg="shadow"]) .wishlist__remove-btn'), "circle by default");
  assert.ok(css.includes('html[data-wg-remove-bg="shadow"] .wishlist__remove-btn svg'));
  const js = await readFile(path.join(root, "extensions/theme-extension/assets/wishlist.js"), "utf8");
  assert.ok(js.includes('root.setAttribute("data-wg-remove-bg", data.wishlistPageRemoveBg);'));
});
