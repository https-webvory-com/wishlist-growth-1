import { authenticate } from "../shopify.server";
import db from "../db.server";
import { hasIntegrationAccess } from "../utils/planLimit.server";
import { stockTransitions } from "../utils/wishlist-rules";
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
  const integrationAccess = await hasIntegrationAccess(shop);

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
  const wishlistItems = await db.wishlistItem.findMany({
    where: { variantId: { in: [...variants.keys()] }, wishlist: { shop } },
    include: { wishlist: true },
  });
  const sending = (settings.priceDropAlerts || settings.restockAlerts) && (settings.klaviyoPrivateKey || settings.shopifyFlowEnabled);

  for (const item of wishlistItems) {
    const variant = variants.get(item.variantId);
    if (!variant) continue;
    const newPrice = parseFloat(variant.price);
    const newInventory = variant.inventory_quantity;
    const lastPrice = item.lastPrice;
    const lastInventory = item.lastInventoryCount !== null
      ? item.lastInventoryCount
      : (variant.old_inventory_quantity !== undefined ? variant.old_inventory_quantity : newInventory);
    const transitions = stockTransitions(lastInventory, newInventory);
    const queue = [];
    if (sending && item.wishlist.customerId) {
      if (settings.priceDropAlerts && lastPrice !== null && newPrice < lastPrice) {
        queue.push(tx => queuePriceDrop(tx, { shop, item, product, variant }));
      }
      if (settings.restockAlerts && variant.inventory_management) {
        for (const eventType of transitions) queue.push(tx => queueStockAlert(tx, { shop, item, product, variant, eventType }));
      }
    }
    const persist = tx => tx.wishlistItem.update({ where: { id: item.id }, data: {
      lastPrice: newPrice, lastInventoryCount: newInventory,
      variantItem: { ...(item.variantItem || {}), price: Math.round(newPrice * 100),
        available: !variant.inventory_management || variant.inventory_policy === "continue" || newInventory > 0 },
    } });
    if (!queue.length) { await persist(db); continue; }
    // Queue and the new baseline are saved together: if Shopify retries the webhook after a
    // crash, the alert is queued once, not twice and not never.
    await db.$transaction(async tx => {
      for (const add of queue) await add(tx);
      await persist(tx);
    });
  }

  return new Response();
};
