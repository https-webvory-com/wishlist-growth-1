import db from "../db.server";
import * as shopify from "../shopify.server";
import { hasAlertAccess } from "./planLimit.server";
import { trackKlaviyoEvent } from "./klaviyo.server";
import { marketingEmail } from "./email-consent.server";
import { handleWishlistEvent } from "./flow-alert.server";
import { recentFlowAlert } from "./stock-alerts.server";
import { openSecrets } from "./settings-secrets.server";

// Price drops are not emailed one by one. The product webhook queues each drop here and the
// background worker sends one email per shopper: an hour after the first drop (so a store-wide
// sale arrives as one email), at most once a day, with up to 6 products.
export const DIGEST_WAIT_MS = 3600000;
export const DIGEST_GAP_MS = 86400000;
export const DIGEST_EMAIL_ITEMS = 6;
const KLAVIYO_ITEMS = 20;
const RETRY_MS = 3600000;
// Slots 2-6 of the email (slot 1 is the featured product in product_*).
const EXTRA_SLOTS = [2, 3, 4, 5, 6];
const EXTRA_FIELDS = ["t", "v", "u", "i", "o", "n"];

const money = value => Number(value).toFixed(2);
const productUrl = (shop, row) => `https://${shop}/products/${row.handle}?variant=${row.variantId}`;

// Called by the product webhook for a signed-in, subscribed shopper whose saved product got
// cheaper. A second drop before sending keeps the first old price and updates the new one.
export async function queuePriceDrop(client, { shop, item, product, variant, now = new Date() }) {
  const details = {
    title: String(product.title || ""),
    variantTitle: String(variant.title || ""),
    handle: String(product.handle || ""),
    image: String(product.image?.src || ""),
    newPrice: Number(variant.price),
  };
  const existing = await client.priceDropDigestItem.findUnique({ where: { itemId: item.id } });
  if (existing) return client.priceDropDigestItem.update({ where: { itemId: item.id }, data: details });
  try {
    return await client.priceDropDigestItem.create({ data: {
      shop, wishlistId: item.wishlistId || item.wishlist?.id, itemId: item.id,
      productId: String(product.id), variantId: String(variant.id), oldPrice: item.lastPrice, queuedAt: now, ...details,
    } });
  } catch (error) {
    if (error?.code !== "P2002") throw error;
    return client.priceDropDigestItem.update({ where: { itemId: item.id }, data: details });
  }
}

// The products that still belong in the email: still cheaper than before the first drop and
// not bought since they were saved. Biggest drop (in percent) first.
export function digestProducts(rows) {
  return rows
    .filter(row => row.item && typeof row.item.lastPrice === "number" && row.item.lastPrice >= 0 && row.item.lastPrice < row.oldPrice)
    .map(row => ({ ...row, newPrice: row.item.lastPrice }))
    .sort((a, b) => (b.oldPrice - b.newPrice) / b.oldPrice - (a.oldPrice - a.newPrice) / a.oldPrice);
}

// Customer metafields for products 2-6 (di2_t ... di6_n) and the "and N more" count.
// Unused slots are returned in clear, so an older email does not show stale products.
export function digestMetafields(shop, products) {
  const fields = [], clear = [];
  EXTRA_SLOTS.forEach((slot, index) => {
    const row = products[index + 1];
    const values = row ? { t: row.title, v: row.variantTitle, u: productUrl(shop, row), i: row.image, o: money(row.oldPrice), n: money(row.newPrice) } : {};
    for (const field of EXTRA_FIELDS) {
      const key = `di${slot}_${field}`, value = String(values[field] || "").trim();
      if (value) fields.push({ key, type: field === "u" || field === "i" ? "url" : "single_line_text_field", value });
      else clear.push(key);
    }
  });
  const more = Math.max(0, products.length - DIGEST_EMAIL_ITEMS);
  if (more) fields.push({ key: "digest_more", type: "single_line_text_field", value: String(more) });
  else clear.push("digest_more");
  return { fields, clear };
}

async function finish(wishlistId, previous) {
  await db.priceDropDigestItem.deleteMany({ where: { wishlistId } });
  if (previous !== undefined) await db.wishlist.update({ where: { id: wishlistId }, data: { priceDropDigestAt: previous } });
}

export async function runPriceDropDigests(shop, now = new Date()) {
  const result = { sent: 0, skipped: 0, waiting: 0, failed: 0 };
  const due = new Date(now.getTime() - DIGEST_WAIT_MS);
  const settings = openSecrets(await db.settings.findUnique({ where: { shop } }), shop);
  if (!settings?.priceDropAlerts || (!settings.klaviyoPrivateKey && !settings.shopifyFlowEnabled) || !(await hasAlertAccess(shop))) {
    const { count } = await db.priceDropDigestItem.deleteMany({ where: { shop, queuedAt: { lte: due } } });
    return { ...result, disabled: true, skipped: count };
  }
  const groups = await db.priceDropDigestItem.findMany({ where: { shop, queuedAt: { lte: due } }, distinct: ["wishlistId"], select: { wishlistId: true }, take: 50 });
  const deadline = Date.now() + 60000;
  let admin;
  for (const { wishlistId } of groups) {
    if (Date.now() >= deadline) break;
    const wishlist = await db.wishlist.findFirst({ where: { id: wishlistId, shop } });
    if (!wishlist?.customerId) { await finish(wishlistId); result.skipped++; continue; }
    const previous = wishlist.priceDropDigestAt;
    const gapStart = new Date(now.getTime() - DIGEST_GAP_MS);
    if (previous && previous > gapStart) { result.waiting++; continue; }
    // A Flow alert sent to this shopper a moment ago may not have built its email yet.
    if (settings.shopifyFlowEnabled && await recentFlowAlert(db, wishlist.customerId, now)) { result.waiting++; continue; }
    // Claiming the day's slot also stops a second worker from sending the same digest.
    const claimed = await db.wishlist.updateMany({ where: { id: wishlistId, shop, OR: [{ priceDropDigestAt: null }, { priceDropDigestAt: { lte: gapStart } }] }, data: { priceDropDigestAt: now } });
    if (!claimed.count) { result.waiting++; continue; }
    try {
      const rows = await db.priceDropDigestItem.findMany({ where: { wishlistId }, include: { item: true } });
      const bought = new Set();
      for (const row of rows) {
        if (row.item && await db.analytics.findFirst({ where: { shop, wishlistId, variantId: row.variantId, eventType: "PURCHASE", createdAt: { gte: row.item.createdAt } }, select: { id: true } })) bought.add(row.id);
      }
      const products = digestProducts(rows.filter(row => !bought.has(row.id)));
      if (!products.length) { await finish(wishlistId, previous); result.skipped++; continue; }
      admin ||= (await shopify.unauthenticated.admin(shop)).admin;
      const email = await marketingEmail(admin, wishlist.customerId, wishlistId);
      if (!email) { await finish(wishlistId, previous); result.skipped++; continue; }
      const [first] = products;
      // Flow first: if it fails, nothing was sent and the retry sends both.
      if (settings.shopifyFlowEnabled) {
        const extra = digestMetafields(shop, products);
        const status = await handleWishlistEvent({
          admin, db, shop, customerId: wishlist.customerId, customerEmail: email,
          product: { id: first.productId, title: first.title, handle: first.handle, image: first.image ? { src: first.image } : null },
          variant: { id: first.variantId, title: first.variantTitle },
          eventType: "price_drop", oldPrice: first.oldPrice, newPrice: first.newPrice, newInventory: first.item.lastInventoryCount,
          flowTriggerHandle: "wishlist-price-drop", extraMetafields: extra.fields, clearKeys: extra.clear,
        });
        if (status !== "sent") throw new Error("Shopify Flow price drop alert not sent");
      }
      if (settings.klaviyoPrivateKey) {
        await trackKlaviyoEvent(settings.klaviyoPrivateKey, email, "Wishlist Price Drop", {
          productTitle: first.title, variantTitle: first.variantTitle, oldPrice: money(first.oldPrice), newPrice: money(first.newPrice), productUrl: productUrl(shop, first),
          itemCount: products.length,
          items: products.slice(0, KLAVIYO_ITEMS).map(row => ({ productTitle: row.title, variantTitle: row.variantTitle, oldPrice: money(row.oldPrice), newPrice: money(row.newPrice), productUrl: productUrl(shop, row), imageUrl: row.image })),
        });
      }
      await db.priceDropDigestItem.deleteMany({ where: { wishlistId } });
      result.sent++;
    } catch (error) {
      console.error("Price drop digest failed:", error);
      // Keep the products and try again in an hour.
      await db.wishlist.update({ where: { id: wishlistId }, data: { priceDropDigestAt: new Date(now.getTime() - DIGEST_GAP_MS + RETRY_MS) } }).catch(() => {});
      result.failed++;
    }
  }
  return result;
}
