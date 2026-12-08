import { authenticate } from "../shopify.server";
import { deactivateShop } from "../utils/privacy.server";
export async function action({ request }) {
  const { shop } = await authenticate.webhook(request);
  // Data stays until shop/redact (48 hours later); see deactivateShop.
  await deactivateShop(shop);
  return new Response(null, { status: 200 });
}
