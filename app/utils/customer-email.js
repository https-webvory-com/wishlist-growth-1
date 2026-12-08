// The shopper's email and email marketing state as Shopify's Admin API returns them.
// Customer.email and Customer.emailMarketingConsent are deprecated; these read the
// replacement, Customer.defaultEmailAddress (checked against API 2026-04).
export const EMAIL_FIELDS = "defaultEmailAddress { emailAddress marketingState }";
export const customerEmailAddress = customer => customer?.defaultEmailAddress?.emailAddress || "";
export const emailSubscribed = customer => customer?.defaultEmailAddress?.marketingState === "SUBSCRIBED";
