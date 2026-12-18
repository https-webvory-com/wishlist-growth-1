import db from "../db.server";
import { prepareMetaCampaignStops } from "./meta-campaign-stop-records.server";
import { prepareAdErasure } from "./ad-erasure.server";

const TX_OPTIONS = { maxWait: 10000, timeout: 60000 };
const BATCH = 1000;
const WISHLIST_BATCH = 200;

// Runs step (in its own short transaction) until it deletes less than a full batch.
async function inBatches(step, size = BATCH) {
  for (;;) {
    const deleted = await db.$transaction(step, TX_OPTIONS);
    if (deleted < size) return;
  }
}

// This store's event IDs among the customer's notifications. Notification rows carry no
// shop, so the events say which store they belong to. Starting from the customer's own
// notifications keeps the list short even when the store has many events.
async function shopEventIds(client, shop, customerIds) {
  const own = await client.notificationHistory.findMany({ where: { customerId: { in: customerIds } }, select: { eventId: true }, take: 10000 });
  const eventIds = [...new Set(own.map(row => row.eventId))];
  if (!eventIds.length) return [];
  const ids = [];
  for (let index = 0; index < eventIds.length; index += BATCH) {
    const rows = await client.wishlistEvent.findMany({ where: { shop, id: { in: eventIds.slice(index, index + BATCH) } }, select: { id: true } });
    ids.push(...rows.map(row => row.id));
  }
  return ids;
}

export async function redactCustomer(shop, customerId, requestedOrders = []) {
  const customerIds = [String(customerId), `gid://shopify/Customer/${customerId}`];
  return db.$transaction(async tx => {
    await prepareAdErasure(tx, shop, customerIds);
    // Forecast aggregates cannot isolate one customer; discard the whole shop job.
    await tx.forecastJob.deleteMany({ where: { shop } });
    const guestIds = (await tx.guestRecovery.findMany({ where: { shop, customerId: { in: customerIds } }, select: { wishlistId: true } })).map(row => row.wishlistId);
    const ownerScope = guestIds.length ? { OR: [{ customerId: { in: customerIds } }, { id: { in: guestIds } }] } : { customerId: { in: customerIds } };
    await tx.guestEmailProof.deleteMany({ where: { shop, customerId: { in: customerIds } } });
    const giftOrderIds = Array.isArray(requestedOrders) ? requestedOrders.map(String).filter(id => /^\d+$/.test(id)) : [];
    if (giftOrderIds.length) await tx.giftOrder.deleteMany({ where: { shop, orderId: { in: giftOrderIds } } });
    const orders = await tx.analytics.findMany({ where: { shop, wishlist: ownerScope }, select: { orderId: true } });
    await tx.analytics.deleteMany({ where: { shop, wishlist: ownerScope } });
    const orderIds = [...new Set(orders.map(row => row.orderId).filter(Boolean))];
    const affectedOrders = [...new Set([...orderIds, ...giftOrderIds])];
    if (affectedOrders.length) await tx.affiliateEarning.deleteMany({ where: { shop, orderId: { in: affectedOrders } } });
    if (orderIds.length) {
      const remaining = await tx.analytics.findMany({ where: { shop, orderId: { in: orderIds }, eventType: "PURCHASE" }, select: { orderId: true } });
      const retained = new Set(remaining.map(row => row.orderId));
      await tx.orderReconciliation.deleteMany({ where: { shop, orderId: { in: orderIds.filter(id => !retained.has(id)) } } });
    }
    await tx.notificationHistory.deleteMany({ where: { customerId: { in: customerIds }, eventId: { in: await shopEventIds(tx, shop, customerIds) } } });
    await tx.dataRequest.deleteMany({ where: { shop, customerId: { in: customerIds } } });
    await tx.recoveryOffer.deleteMany({ where: { shop, customerId: { in: customerIds } } });
    await tx.pushSubscription.deleteMany({ where: { shop, customerId: { in: customerIds } } });
    await tx.channelDispatch.deleteMany({ where: { shop, customerId: { in: customerIds } } });
    await tx.affiliatePayout.updateMany({ where: { shop, creator: { customerId: { in: customerIds } } }, data: { reference: "" } });
    await tx.campaign.deleteMany({ where: { shop, creator: { customerId: { in: customerIds } } } });
    await tx.wishlist.deleteMany({ where: { shop, ...ownerScope } });
  }, TX_OPTIONS);
}

// Deletes all of a store's data (shop/redact, 48 hours after uninstall, or the worker's
// fallback 7 days after uninstall). Large tables are deleted in batches, each in its own
// short transaction, so a big store cannot time out; if Shopify retries, it continues
// where it stopped.
export async function redactShop(shop) {
  await db.$transaction(async tx => {
    await tx.adOAuthAttempt.deleteMany({ where: { shop } });
    await tx.forecastJob.deleteMany({ where: { shop } });
    await prepareMetaCampaignStops(tx, shop);
    await tx.adCampaignDraft.deleteMany({ where: { shop } });
    await prepareAdErasure(tx, shop);
    await tx.guestEmailProof.deleteMany({ where: { shop } });
  }, TX_OPTIONS);
  await inBatches(async tx => {
    const ids = (await tx.wishlistEvent.findMany({ where: { shop }, select: { id: true }, take: BATCH })).map(row => row.id);
    if (ids.length) {
      await tx.notificationHistory.deleteMany({ where: { eventId: { in: ids } } });
      await tx.wishlistEvent.deleteMany({ where: { id: { in: ids } } });
    }
    return ids.length;
  });
  await inBatches(async tx => {
    const ids = (await tx.analytics.findMany({ where: { shop }, select: { id: true }, take: BATCH })).map(row => row.id);
    if (ids.length) await tx.analytics.deleteMany({ where: { id: { in: ids } } });
    return ids.length;
  });
  // Product views per variant per day: a large store has many rows, so a batch at a time.
  await inBatches(async tx => {
    const rows = await tx.variantViewDay.findMany({ where: { shop }, select: { variantId: true, day: true }, take: BATCH });
    if (rows.length) await tx.variantViewDay.deleteMany({ where: { shop, OR: rows.map(row => ({ variantId: row.variantId, day: row.day })) } });
    return rows.length;
  });
  // Each wishlist also removes its saved items, jobs and lists (cascade), so fewer at a time.
  await inBatches(async tx => {
    const ids = (await tx.wishlist.findMany({ where: { shop }, select: { id: true }, take: WISHLIST_BATCH })).map(row => row.id);
    if (ids.length) await tx.wishlist.deleteMany({ where: { id: { in: ids } } });
    return ids.length;
  }, WISHLIST_BATCH);
  return db.$transaction(async tx => {
    await tx.orderReconciliation.deleteMany({ where: { shop } });
    await tx.teamMember.deleteMany({ where: { shop } });
    await tx.dataPolicy.deleteMany({ where: { shop } });
    await tx.auditEntry.deleteMany({ where: { shop } });
    await tx.reportSchedule.deleteMany({ where: { shop } });
    await tx.giftOrder.deleteMany({ where: { shop } });
    await tx.recoveryOffer.deleteMany({ where: { shop } });
    await tx.pushSubscription.deleteMany({ where: { shop } });
    await tx.channelDispatch.deleteMany({ where: { shop } });
    await tx.headlessNonce.deleteMany({ where: { shop } });
    await tx.brandPortal.deleteMany({ where: { shop } });
    await tx.agencyClient.deleteMany({ where: { OR: [{ shop }, { targetShop: shop }] } });
    await tx.affiliatePayout.deleteMany({ where: { shop } });
    await tx.creator.deleteMany({ where: { shop } });
    // Anything written while the batches ran.
    await tx.analytics.deleteMany({ where: { shop } });
    await tx.variantViewDay.deleteMany({ where: { shop } });
    await tx.productViewDay.deleteMany({ where: { shop } });
    await tx.wishlist.deleteMany({ where: { shop } });
    await tx.campaign.deleteMany({ where: { shop } });
    await tx.dataRequest.deleteMany({ where: { shop } });
    await tx.plan.deleteMany({ where: { shop } });
    await tx.wishlistPage.deleteMany({ where: { shop } });
    await tx.settings.deleteMany({ where: { shop } });
    await tx.customization.deleteMany({ where: { shop } });
    await tx.uninstalledShop.deleteMany({ where: { shop } });
    await tx.session.deleteMany({ where: { shop } });
  }, TX_OPTIONS);
}

// App uninstalled. The store's data is kept until shop/redact (Shopify sends it 48 hours
// later unless the app is installed again), so a quick reinstall does not reset the Free
// plan's lifetime save count or lose settings. Right away: the access tokens go, ads are
// stopped and their audiences scheduled for removal (as before), waiting emails are
// cancelled and the paid plan is marked cancelled (Shopify cancels the charge).
export async function deactivateShop(shop, now = new Date()) {
  return db.$transaction(async tx => {
    await tx.adOAuthAttempt.deleteMany({ where: { shop } });
    await prepareMetaCampaignStops(tx, shop);
    await tx.adCampaignDraft.deleteMany({ where: { shop } });
    await prepareAdErasure(tx, shop);
    await tx.stockAlertJob.deleteMany({ where: { shop } });
    await tx.priceDropDigestItem.deleteMany({ where: { shop } });
    await tx.productAlertJob.updateMany({ where: { shop, status: { in: ["pending", "sending"] } }, data: { status: "skipped", lockedUntil: null } });
    await tx.recoveryJob.updateMany({ where: { shop, status: { in: ["pending", "sending"] } }, data: { status: "skipped", lockedUntil: null } });
    await tx.reportSchedule.updateMany({ where: { shop }, data: { enabled: false } });
    // Only paid plans end with the uninstall; a store given "Custom Free" keeps it.
    await tx.plan.updateMany({ where: { shop, planName: { notIn: ["Free", "Custom Free"] } }, data: { status: "CANCELLED" } });
    await tx.uninstalledShop.upsert({ where: { shop }, create: { shop, uninstalledAt: now }, update: { uninstalledAt: now } });
    await tx.session.deleteMany({ where: { shop } });
  }, TX_OPTIONS);
}

export async function exportCustomer(shop, customerId, requestedOrders = []) {
  const customerIds = [String(customerId), `gid://shopify/Customer/${customerId}`];
  const guestIds = (await db.guestRecovery.findMany({ where: { shop, customerId: { in: customerIds } }, select: { wishlistId: true } })).map(row => row.wishlistId);
  const wishlists = await db.wishlist.findMany({
    where: { shop, ...(guestIds.length ? { OR: [{ customerId: { in: customerIds } }, { id: { in: guestIds } }] } : { customerId: { in: customerIds } }) },
    include: {
      items: { include: { recoveryJobs: true, productAlertJobs: true } }, analytics: true, emailPreference: true,
      guestRecovery: { select: { verifiedAt: true, expiresAt: true } },
      campaignTouches: { select: { createdAt: true, expiresAt: true, revokedAt: true, campaign: { select: { name: true, provider: true } } } },
      lists: { include: { entries: { include: { giftPurchases: { select: { quantity: true } } } } } },
    },
  });
  const notifications = await db.notificationHistory.findMany({ where: { customerId: { in: customerIds }, eventId: { in: await shopEventIds(db, shop, customerIds) } } });
  const orderIds = [...new Set(wishlists.flatMap(row => (row.analytics || []).map(event => event.orderId)).filter(Boolean))];
  const orderReconciliations = orderIds.length ? await db.orderReconciliation.findMany({ where: { shop, orderId: { in: orderIds } } }) : [];
  const giftOrderIds = Array.isArray(requestedOrders) ? requestedOrders.map(String).filter(id => /^\d+$/.test(id)) : [];
  let forecastProcessing = null;
  if (giftOrderIds.length) {
    const requested = giftOrderIds.map(id => `gid://shopify/Order/${id}`);
    const job = await db.forecastJob.findUnique({ where: { shop } });
    if (job) {
      const pendingOrders = (job.state?.page?.nodes || []).filter(order => requested.includes(order.id));
      const processed = await db.forecastOrderSeen.findMany({ where: { jobId: job.id, orderId: { in: requested } }, select: { orderId: true } });
      if (pendingOrders.length || processed.length) forecastProcessing = { status: job.status, requestedAt: job.requestedAt, pendingOrders, processedOrderIds: processed.map(row => row.orderId) };
    }
  }
  const giftOrders = giftOrderIds.length ? await db.giftOrder.findMany({ where: { shop, orderId: { in: giftOrderIds } }, select: { orderId: true, sourceDate: true, purchases: { select: { quantity: true } } } }) : [];
  const recoveryOffers = await db.recoveryOffer.findMany({ where: { shop, customerId: { in: customerIds } } });
  const creatorPrograms = await db.creator.findMany({ where: { shop, customerId: { in: customerIds } }, include: { earnings: true, payouts: true } });
  const browserReminders = await db.pushSubscription.findMany({ where: { shop, customerId: { in: customerIds } }, select: { consentAt: true, expiresAt: true, createdAt: true } });
  const channelAttempts = await db.channelDispatch.findMany({ where: { shop, customerId: { in: customerIds } }, select: { channel: true, createdAt: true } });
  const advertisingConsent = await db.adConsent.findUnique({ where: { shop_customerId: { shop, customerId: String(customerId) } }, select: { granted: true, providers: true, version: true, updatedAt: true, expiresAt: true } });
  const guestEmailRequests = await db.guestEmailProof.findMany({ where: { shop, customerId: { in: customerIds } }, select: { createdAt: true, expiresAt: true, consumedAt: true } });
  return { shop, customerId: String(customerId), wishlists, notifications, orderReconciliations, giftOrders, recoveryOffers, creatorPrograms, browserReminders, channelAttempts, advertisingConsent, guestEmailRequests, forecastProcessing };
}
