import { data } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { normalizeId } from "../utils/wishlist-rules";

// Flow sends the "customer_reference" field as properties.customer_id (numeric or GID).
// The optional "Customer ID" text field (customerId) still wins when a merchant filled it.
// return_value matches WishlistCheckResult in extensions/check-item-in-wishlist/schema.graphql.
const result = (isInWishlist, extra = {}) => data({ ...extra, is_in_wishlist: isInWishlist, isInWishlist, return_value: { isInWishlist } });

export async function action({ request }) {
  const { session, payload } = await authenticate.flow(request);
  try {
    const { variantId, productId } = payload.properties || {};
    const customerId = payload.properties?.customerId || payload.properties?.customer_id;
    if (!customerId) return result(false, { success: false, reason: "Missing customerId" });
    const item = await db.wishlistItem.findFirst({ where: {
      wishlist: { shop: session.shop, customerId: normalizeId(customerId) },
      ...(variantId ? { variantId: normalizeId(variantId) } : productId ? { productId: normalizeId(productId) } : {}),
    } });
    return result(!!item, { success: true });
  } catch (error) {
    console.error("Wishlist Flow check failed", error);
    return data({ error: "Unable to check wishlist" }, { status: 500 });
  }
}
export function loader() {
  return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
}
