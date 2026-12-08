import db from "../db.server";
import { GET_CUSTOMER_EMAIL } from "../graphQl/query";
import { customerEmailAddress, emailSubscribed } from "./customer-email";

// The shopper's email, but only when they agreed to email marketing in Shopify
// (SUBSCRIBED) and have not unsubscribed from wishlist emails in the app.
// Otherwise "", so no alert or marketing event is sent. Reminders use the same rule.
export async function marketingEmail(admin, customerId, wishlistId) {
  if (!admin || !customerId) return "";
  const response = await admin.graphql(GET_CUSTOMER_EMAIL, { variables: { id: `gid://shopify/Customer/${customerId}` } });
  const json = await response.json();
  const customer = json.data?.customer;
  const email = customerEmailAddress(customer);
  if (!email || !emailSubscribed(customer)) return "";
  if (wishlistId && (await db.emailPreference.findUnique({ where: { wishlistId } }))?.subscribed === false) return "";
  return email;
}
