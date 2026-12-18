import { authenticate } from "../shopify.server";
import db from "../db.server";
import { hasAlertAccess } from "../utils/planLimit.server";
import { stockTracked, stockTransitions } from "../utils/wishlist-rules";
import { queueStockAlert } from "../utils/stock-alerts.server";
import { queuePriceDrop } from "../utils/price-drop-digest.server";
import { queueProductAlerts } from "../utils/product-alerts.server";

export const action = async ({ request }) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  if (topic !== "PRODUCTS_UPDATE") {
    return new Response();
  }


  const product = payload;
  const settings = await db.settings.findUnique({ where: { shop } }) || {};
  const integrationAccess = await hasAlertAccess(shop);

  if (!integrationAccess) { settings.priceDropAlerts = false; settings.restockAlerts = false; }
  if (["twilio", "push"].includes(settings.recoveryProvider) && settings.recoveryEnabled && integrationAccess) {
    await queueProductAlerts(shop, product); return new Response();
  }

  // Alerts are only queued here, so Shopify gets its answer quickly even when many shoppers
  // saved the product. The background worker checks consent and sends them:
  // stock alerts within about a minute (app/utils/stock-alerts.server.js), price drops as
  // one digest per shopper (app/utils/price-drop-digest.server.js).
  const variants = new Map((product.variants || []).map(variant => [variant.id.toString(), variant]));
  if (!variants.size) return new Response();
  const sending = (settings.priceDropAlerts || settings.restockAlerts) && (settings.klaviyoPrivateKey || settings.shopifyFlowEnabled);

  // Shopify sends this webhook for every product edit and stock change, often with nothing that
  // matters here. Saved items are read in pages (never every holder of a popular product at
  // once) and written only when their price, stock or availability actually changed.
  let cursor;
  for (;;) {
    const wishlistItems = await db.wishlistItem.findMany({
      where: { variantId: { in: [...variants.keys()] }, wishlist: { shop } },
      orderBy: { id: "asc" }, take: ITEM_PAGE, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { wishlist: { select: { id: true, customerId: true, shop: true } } },
    });
    for (const item of wishlistItems) await updateItem(item);
    if (wishlistItems.length < ITEM_PAGE) break;
    cursor = wishlistItems[wishlistItems.length - 1].id;
  }
  return new Response();

  async function updateItem(item) {
    const variant = variants.get(item.variantId);
    if (!variant) return;
    const newPrice = parseFloat(variant.price);
    const newInventory = variant.inventory_quantity;
    const newAvailable = !variant.inventory_management || variant.inventory_policy === "continue" || newInventory > 0;
    const lastPrice = item.lastPrice;
    const snapshot = item.variantItem || {};
    const unchanged = lastPrice === newPrice && item.lastInventoryCount === newInventory
      && snapshot.price === Math.round(newPrice * 100) && snapshot.available === newAvailable;
    // Nothing moved: no alert can be due (no price drop, no stock transition), and no write.
    if (unchanged) return;
    const lastInventory = item.lastInventoryCount !== null
      ? item.lastInventoryCount
      : (variant.old_inventory_quantity !== undefined ? variant.old_inventory_quantity : newInventory);
    const transitions = stockTransitions(lastInventory, newInventory);
    const queue = [];
    if (sending && item.wishlist.customerId) {
      if (settings.priceDropAlerts && lastPrice !== null && newPrice < lastPrice) {
        queue.push(tx => queuePriceDrop(tx, { shop, item, product, variant }));
      }
      if (settings.restockAlerts && stockTracked(variant)) {
        for (const eventType of transitions) queue.push(tx => queueStockAlert(tx, { shop, item, product, variant, eventType }));
      }
    }
    const persist = tx => tx.wishlistItem.update({ where: { id: item.id }, data: {
      lastPrice: newPrice, lastInventoryCount: newInventory,
      variantItem: { ...snapshot, price: Math.round(newPrice * 100), available: newAvailable },
    } });
    if (!queue.length) { await persist(db); return; }
    // Queue and the new baseline are saved together: if Shopify retries the webhook after a
    // crash, the alert is queued once, not twice and not never.
    await db.$transaction(async tx => {
      for (const add of queue) await add(tx);
      await persist(tx);
    });
  }
};

const ITEM_PAGE = 500;
