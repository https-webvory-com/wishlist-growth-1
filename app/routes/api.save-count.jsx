import { data } from "react-router";
import db from "../db.server";
import { authenticateStorefront } from "../utils/storefront.server";
import { normalizePdpDesign } from "../utils/pdp-design";

// /apps/wishlist/save-count?productId=123: how many shoppers saved this product, for the
// "Add to wishlist (23)" count on the product page. Answers { count: null } unless the
// merchant turned the count on and at least their minimum number of shoppers saved it, so a
// small exact number is never shown. Counts distinct wishlists (one shopper with two sizes
// saved counts once). Kept for 5 minutes per product: it is social proof, not a live total.
const TTL_MS = 300000;
const cache = new Map();
const headers = { "Cache-Control": "public, max-age=300" };

export async function loader({ request }) {
  const { shop } = await authenticateStorefront(request);
  const productId = new URL(request.url).searchParams.get("productId") || "";
  if (!/^\d{1,20}$/.test(productId)) throw new Response("Invalid product", { status: 400 });
  const settings = normalizePdpDesign(await db.customization.findUnique({ where: { shop }, select: { pdpShowSaveCount: true, pdpSaveCountMin: true } }) || {});
  if (!settings.pdpShowSaveCount) return data({ count: null }, { headers });
  const key = `${shop}:${productId}`, now = Date.now(), hit = cache.get(key);
  let count = hit && hit.expires > now ? hit.count : null;
  if (count === null) {
    // The database counts the wishlists; loading one row per saver of a popular product on
    // every product page view would not scale.
    count = await db.wishlist.count({ where: { shop, items: { some: { productId } } } });
    if (cache.size > 20000) cache.clear();
    cache.set(key, { count, expires: now + TTL_MS });
  }
  return data({ count: count >= settings.pdpSaveCountMin ? count : null }, { headers });
}
