import { data } from "react-router";
import db from "../db.server";
import { authenticateStorefront, privateHeaders } from "../utils/storefront.server";
import { normalizeId } from "../utils/wishlist-rules";

// A product view is recorded once per product per browser visit (experience.js). On a large
// store that is millions of views, so this route stays light:
// - search engines and other bots are not counted (they render pages but are not shoppers);
// - a variant already confirmed to belong to its product is remembered for a day, instead of
//   asking Shopify again on every view.
export const BOT_PATTERN = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|prerender|python-requests|curl\/|wget|httpclient|axios|node-fetch|go-http|java\//i;
const CONFIRMED_MS = 24 * 3600000;
const confirmed = new Map();

// A request without a User-Agent still counts: the app proxy may not pass every header on.
export function isBot(userAgent) {
  return typeof userAgent === "string" && BOT_PATTERN.test(userAgent);
}

export async function action({ request }) {
  const { shop, admin } = await authenticateStorefront(request);
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return new Response("JSON required", { status: 415 });
  let productId, variantId;
  try { const body = await request.json(); productId = normalizeId(body.productId); variantId = normalizeId(body.variantId); } catch { return data({ error: "Invalid product or variant" }, { status: 400, headers: privateHeaders }); }
  if (isBot(request.headers.get("User-Agent"))) return data({ success: true, counted: false }, { headers: privateHeaders });
  const key = `${shop}:${variantId}`, now = Date.now(), hit = confirmed.get(key);
  if (!(hit && hit.productId === productId && hit.expires > now)) {
    const response = await admin.graphql(`query ViewVariant($id: ID!) { productVariant(id: $id) { product { id } } }`, { variables: { id: `gid://shopify/ProductVariant/${variantId}` } });
    const json = await response.json();
    if (json.errors || json.data?.productVariant?.product?.id !== `gid://shopify/Product/${productId}`) return data({ error: "Product not found" }, { status: 404, headers: privateHeaders });
    if (confirmed.size > 50000) confirmed.clear();
    confirmed.set(key, { productId, expires: now + CONFIRMED_MS });
  }
  await db.analytics.create({ data: { shop, eventType: "VIEW", productId, variantId } });
  return data({ success: true }, { headers: privateHeaders });
}
