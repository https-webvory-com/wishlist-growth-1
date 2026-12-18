import db from "../db.server";
import { recoverySchedule } from "./recovery-schedule.js";
import { createManySkippingDuplicates } from "./create-many.server.js";

const sqliteQueues = new Map();

function isSqliteDatabase() {
  const url = typeof process !== "undefined" ? process.env?.DATABASE_URL || "" : "";
  return url.startsWith("file:");
}

function serializeShopInProcess(shop, fn) {
  const previous = sqliteQueues.get(shop) || Promise.resolve();
  const current = previous.catch(() => {}).then(fn);
  const cleanup = current.finally(() => {
    if (sqliteQueues.get(shop) === cleanup) sqliteQueues.delete(shop);
  });
  sqliteQueues.set(shop, cleanup);
  return current;
}

// Serialize per shop across processes, including usage checks and guest merges.
export function withWishlistLock(shop, operation) {
  if (isSqliteDatabase()) {
    // SQLite lacks pg_advisory_xact_lock/::casts; serialize per shop in-process inside a bounded transaction.
    return serializeShopInProcess(shop, () =>
      db.$transaction(async tx => operation(tx), { maxWait: 10000, timeout: 15000 }),
    );
  }
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${shop})::bigint)::text`;
    return operation(tx);
  }, { maxWait: 10000, timeout: 15000 });
}

// What a page load needs: the shopper's list, read without the store-wide lock. A guest list,
// or a signed-in list with no guest list from this browser to merge, is only read; locking
// made every shopper's page load on a busy store wait in one line. Only a real merge (signed in
// with a guest list from this browser) takes the lock, and findOrMergeWishlist reads again
// inside it.
export async function readOrMergeWishlist(shop, customerId, sessionId, client = db) {
  const include = { items: true, guestRecovery: true };
  const guest = sessionId ? await client.wishlist.findFirst({ where: { shop, sessionId, customerId: null }, include }) : null;
  if (!customerId) return guest;
  if (!guest) return client.wishlist.findFirst({ where: { shop, customerId }, include });
  return withWishlistLock(shop, tx => findOrMergeWishlist(tx, shop, customerId, sessionId));
}

export async function findOrMergeWishlist(tx, shop, customerId, sessionId, create = false) {
  const include = { items: true, guestRecovery: true };
  let wishlist = customerId ? await tx.wishlist.findFirst({ where: { shop, customerId }, include }) : null;
  const guest = sessionId ? await tx.wishlist.findFirst({ where: { shop, sessionId, customerId: null }, include }) : null;
  if (customerId && guest) {
    // Email proof authorizes only this guest list. Once a Shopify account claims
    // it, remove the old contact association before the normal account merge.
    if (guest.guestRecovery) await tx.guestRecovery.deleteMany({ where: { wishlistId: guest.id, shop } });
    const existingVariants = new Set(wishlist?.items.map(item => item.variantId) || []);
    const recoveredIds = guest.items.filter(item => !existingVariants.has(item.variantId)).map(item => item.id);
    if (!wishlist) {
      wishlist = await tx.wishlist.update({ where: { id: guest.id }, data: { customerId, sessionId: null }, include });
    } else {
      const variants = new Set(wishlist.items.map(item => item.variantId));
      for (const item of guest.items) {
        if (!variants.has(item.variantId)) {
          await tx.wishlistItem.update({ where: { id: item.id }, data: { wishlistId: wishlist.id } });
          variants.add(item.variantId);
        } else {
          const retained = wishlist.items.find(saved => saved.variantId === item.variantId);
          if (retained) await tx.savedListEntry.updateMany({ where: { itemId: item.id }, data: { itemId: retained.id } });
        }
      }
      await tx.savedList.updateMany({ where: { wishlistId: guest.id }, data: { wishlistId: wishlist.id } });
      const guestPreference = await tx.emailPreference.findUnique({ where: { wishlistId: guest.id } });
      if (guestPreference) {
        const existingPreference = await tx.emailPreference.findUnique({ where: { wishlistId: wishlist.id } });
        if (!existingPreference) await tx.emailPreference.update({ where: { id: guestPreference.id }, data: { wishlistId: wishlist.id } });
        else if (!guestPreference.subscribed) await tx.emailPreference.update({ where: { id: existingPreference.id }, data: { subscribed: false } });
      }
      await tx.analytics.updateMany({ where: { wishlistId: guest.id }, data: { wishlistId: wishlist.id } });
      await tx.campaignTouch.updateMany({ where: { wishlistId: guest.id }, data: { wishlistId: wishlist.id } });
      await tx.wishlist.delete({ where: { id: guest.id } });
      wishlist = await tx.wishlist.findUnique({ where: { id: wishlist.id }, include });
    }
    // Only verified account merges enqueue recovery; newsletter email alone never does.
    if (recoveredIds.length && (await tx.settings.findUnique({ where: { shop }, select: { recoveryEnabled: true } }))?.recoveryEnabled) {
      const now = new Date();
      await createManySkippingDuplicates(tx.recoveryJob, recoveredIds.flatMap(id => recoverySchedule(shop, id, now)));
    }
  }
  wishlist ||= guest;
  if (!wishlist && create) wishlist = await tx.wishlist.create({ data: { shop, customerId, sessionId: customerId ? null : sessionId }, include });
  return wishlist;
}
