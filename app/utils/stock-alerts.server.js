import db from "../db.server";
import * as shopify from "../shopify.server";
import { hasAlertAccess } from "./planLimit.server";
import { trackKlaviyoEvent } from "./klaviyo.server";
import { marketingEmail } from "./email-consent.server";
import { handleWishlistEvent } from "./flow-alert.server";
import { openSecrets } from "./settings-secrets.server";

// Sold out, low stock and back in stock email alerts. The product webhook only queues them
// (StockAlertJob) and answers Shopify at once; the background worker sends them here,
// usually within a minute. Before sending, the alert is checked again: still true, shopper
// still subscribed, alerts still on.
export const MAX_AGE_MS = 86400000;
// Shopify Flow emails read the shopper's customer metafields when they run, so two Flow
// alerts for the same shopper are kept this far apart; otherwise the second could overwrite
// the first one's product before its email is built.
export const FLOW_GAP_MS = 120000;
const LOCK_MS = 300000;
const MAX_ATTEMPTS = 3;
const RETRY_MS = [300000, 1800000];

export const STOCK_EVENTS = {
  out_of_stock: { klaviyo: "Wishlist Out of Stock", flow: "wishlist-out-of-stock" },
  low_stock: { klaviyo: "Wishlist Low Stock", flow: "wishlist-low-stock" },
  back_in_stock: { klaviyo: "Wishlist Back in Stock", flow: "wishlist-back-in-stock" },
};

// Is the alert still true for the item's latest stock (saved by the webhook)?
export function stillTrue(eventType, inventory) {
  if (!Number.isFinite(inventory)) return false;
  if (eventType === "out_of_stock") return inventory <= 0;
  if (eventType === "low_stock") return inventory > 0 && inventory <= 5;
  if (eventType === "back_in_stock") return inventory > 0;
  return false;
}

// Called inside the webhook's transaction. A second alert of the same kind for the same
// saved item, before the first is sent, replaces it (one email, latest details).
export async function queueStockAlert(client, { shop, item, product, variant, eventType, now = new Date() }) {
  const data = {
    productId: String(product.id), variantId: String(variant.id),
    title: String(product.title || ""), variantTitle: String(variant.title || ""),
    handle: String(product.handle || ""), image: String(product.image?.src || ""),
    price: Number.isFinite(Number(variant.price)) ? Number(variant.price) : null,
    inventory: Number(variant.inventory_quantity),
    attempts: 0, nextAttemptAt: now, lockedUntil: null, klaviyoSentAt: null, createdAt: now,
  };
  const where = { itemId_eventType: { itemId: item.id, eventType } };
  if (await client.stockAlertJob.findUnique({ where })) return client.stockAlertJob.update({ where, data });
  try {
    return await client.stockAlertJob.create({ data: { shop, itemId: item.id, eventType, ...data } });
  } catch (error) {
    if (error?.code !== "P2002") throw error;
    return client.stockAlertJob.update({ where, data });
  }
}

// Did this shopper get a Shopify Flow alert in the last FLOW_GAP_MS? Also used by the price
// drop digest, which writes the same customer metafields.
export async function recentFlowAlert(client, customerId, now = new Date()) {
  return Boolean(await client.notificationHistory.findFirst({
    where: { customerId: String(customerId), channel: "shopify_email", status: "sent", sentAt: { gt: new Date(now.getTime() - FLOW_GAP_MS) } },
    select: { id: true },
  }));
}

const productUrl = (shop, job) => `https://${shop}/products/${job.handle}?variant=${job.variantId}`;

export async function runStockAlerts(shop, now = new Date()) {
  const result = { sent: 0, skipped: 0, waiting: 0, failed: 0 };
  const settings = openSecrets(await db.settings.findUnique({ where: { shop } }), shop);
  if (!settings?.restockAlerts || (!settings.klaviyoPrivateKey && !settings.shopifyFlowEnabled) || !(await hasAlertAccess(shop))) {
    const { count } = await db.stockAlertJob.deleteMany({ where: { shop } });
    return { ...result, disabled: true, skipped: count };
  }
  const jobs = await db.stockAlertJob.findMany({
    where: { shop, nextAttemptAt: { lte: now }, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
    orderBy: { createdAt: "asc" }, take: 100,
    include: { item: { include: { wishlist: true } } },
  });
  const deadline = Date.now() + 60000;
  const flowThisRun = new Set();
  let admin;
  const drop = async job => { await db.stockAlertJob.deleteMany({ where: { id: job.id } }); result.skipped++; };
  for (const job of jobs) {
    if (Date.now() >= deadline) break;
    if (now.getTime() - new Date(job.createdAt).getTime() > MAX_AGE_MS) { await drop(job); continue; }
    // Claim the job so a second worker cannot send it at the same time.
    const claimed = await db.stockAlertJob.updateMany({ where: { id: job.id, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] }, data: { lockedUntil: new Date(now.getTime() + LOCK_MS) } });
    if (!claimed.count) continue;
    const item = job.item, customerId = item?.wishlist?.customerId;
    if (!customerId || item.wishlist.shop !== shop || !stillTrue(job.eventType, item.lastInventoryCount)) { await drop(job); continue; }
    const event = STOCK_EVENTS[job.eventType];
    if (!event) { await drop(job); continue; }
    const needFlow = Boolean(settings.shopifyFlowEnabled);
    if (needFlow && (flowThisRun.has(customerId) || await recentFlowAlert(db, customerId, now))) {
      await db.stockAlertJob.update({ where: { id: job.id }, data: { lockedUntil: null, nextAttemptAt: new Date(now.getTime() + FLOW_GAP_MS) } });
      result.waiting++;
      continue;
    }
    try {
      admin ||= (await shopify.unauthenticated.admin(shop)).admin;
      const email = await marketingEmail(admin, customerId, item.wishlist.id);
      if (!email) { await drop(job); continue; }
      if (settings.klaviyoPrivateKey && !job.klaviyoSentAt) {
        const properties = { productTitle: job.title, variantTitle: job.variantTitle, productUrl: productUrl(shop, job) };
        if (job.eventType !== "out_of_stock") properties.inventory = job.inventory;
        // unique_id makes Klaviyo ignore a repeat of the same alert after a retry.
        const ok = await trackKlaviyoEvent(settings.klaviyoPrivateKey, email, event.klaviyo, properties, `stock-${job.id}`);
        if (!ok) throw new Error("Klaviyo event not sent");
        await db.stockAlertJob.update({ where: { id: job.id }, data: { klaviyoSentAt: now } });
      }
      if (needFlow) {
        flowThisRun.add(customerId);
        const status = await handleWishlistEvent({
          admin, db, shop, customerId, customerEmail: email,
          product: { id: job.productId, title: job.title, handle: job.handle, image: job.image ? { src: job.image } : null },
          variant: { id: job.variantId, title: job.variantTitle },
          eventType: job.eventType, oldPrice: job.price, newPrice: job.price, newInventory: job.inventory,
          flowTriggerHandle: event.flow,
        });
        if (status !== "sent") throw new Error("Shopify Flow alert not sent");
      }
      await db.stockAlertJob.deleteMany({ where: { id: job.id } });
      result.sent++;
    } catch (error) {
      console.error(`Stock alert failed (${job.eventType}):`, error?.message || error);
      const attempts = job.attempts + 1;
      result.failed++;
      if (attempts >= MAX_ATTEMPTS) await db.stockAlertJob.deleteMany({ where: { id: job.id } });
      else await db.stockAlertJob.update({ where: { id: job.id }, data: { attempts, lockedUntil: null, nextAttemptAt: new Date(now.getTime() + RETRY_MS[attempts - 1]) } }).catch(() => {});
    }
  }
  return result;
}
