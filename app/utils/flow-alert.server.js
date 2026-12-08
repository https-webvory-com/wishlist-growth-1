import { triggerShopifyFlowEvent } from "./flow.server";
import { DELETE_CUSTOMER_METAFIELDS, SET_CUSTOMER_METAFIELDS } from "../graphQl/mutations";

const OPTIONAL_LINK_SLOTS = ["hnav5", "hnav6", "fnav4", "fnav5"];

// Writes the email data for one alert to the customer's wishlist metafields, then fires the
// Shopify Flow trigger whose workflow sends the email. Used by the stock alert worker
// (app/utils/stock-alerts.server.js) and by the price drop digest. Returns "sent" or "failed". extraMetafields: more { key, type, value } fields;
// clearKeys: keys to delete because they must read as blank in the email.
export async function handleWishlistEvent({
  admin, db, shop, customerId, customerEmail, product, variant,
  eventType, oldPrice, newPrice, newInventory, flowTriggerHandle,
  extraMetafields = [], clearKeys = [], flowPayload = {}
}) {
  const productIdStr = typeof product.id === "string" ? product.id.split("/").pop() : String(product.id);
  const variantIdStr = typeof variant.id === "string" ? variant.id.split("/").pop() : String(variant.id);

  // 1. Create WishlistEvent in DB
  const wishlistEvent = await db.wishlistEvent.create({
    data: {
      shop,
      eventType,
      productId: productIdStr,
      variantId: variantIdStr,
      oldPrice,
      newPrice,
      inventory: newInventory
    }
  });

  const eventId = wishlistEvent.id;

  // 2. Fetch Settings from Database
  let appSettings = await db.settings.findUnique({ where: { shop } });
  if (!appSettings) {
    appSettings = {
      emailLogoUrl: "",
      emailSocialFacebook: "",
      emailSocialInstagram: "",
      emailSocialTwitter: "",
      emailSocialPinterest: "",
      emailSocialYoutube: "",
      headerNav1Label: "NEW ARRIVALS",
      headerNav1Url: "/collections/new-arrivals",
      headerNav2Label: "DRESSES",
      headerNav2Url: "/collections/dresses",
      headerNav3Label: "ACCESSORIES",
      headerNav3Url: "/collections/accessories",
      headerNav4Label: "SALE",
      headerNav4Url: "/collections/sale",
      footerNav1Label: "Contact Us",
      footerNav1Url: "/pages/contact",
      footerNav2Label: "Privacy Policy",
      footerNav2Url: "/policies/privacy-policy",
      footerNav3Label: "Unsubscribe",
      footerNav3Url: "#",
      headerNav5Label: "",
      headerNav5Url: "",
      headerNav6Label: "",
      headerNav6Url: "",
      footerNav4Label: "",
      footerNav4Url: "",
      footerNav5Label: "",
      footerNav5Url: "",
      emailSocialTiktok: "",
      emailSocialLinkedin: "",
    };
  }
  // 3. Set Unified Customer Metafields
  let metafieldsStatus = "failed";
  try {
    const allMetafields = [
          {
            key: "product_reference",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "product_reference",
            value: `gid://shopify/Product/${productIdStr}`
          },
          {
            namespace: "wishlist",
            key: "product_title",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: String(product.title)
          },
          {
            namespace: "wishlist",
            key: "product_url",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: `https://${shop}/products/${product.handle}?variant=${variantIdStr}`
          },
          {
            namespace: "wishlist",
            key: "product_image",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: product.image?.src || "https://cdn.shopify.com/s/assets/no-image-2048-5e88c1b20e087fb7bbe9a3771824e743c244f437e4f8ba93bbf7b11b53f7824c_600x600.gif"
          },
          {
            namespace: "wishlist",
            key: "shop_logo",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailLogoUrl || "https://cdn.shopify.com/s/assets/no-image.gif"
          },
          {
            namespace: "wishlist",
            key: "social_facebook",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialFacebook || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "social_instagram",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialInstagram || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "social_twitter",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialTwitter || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "social_pinterest",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialPinterest || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "social_youtube",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialYoutube || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "hnav1_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav1Label || "NEW ARRIVALS"
          },
          {
            namespace: "wishlist",
            key: "hnav1_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav1Url || "/collections/new-arrivals"
          },
          {
            namespace: "wishlist",
            key: "hnav2_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav2Label || "DRESSES"
          },
          {
            namespace: "wishlist",
            key: "hnav2_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav2Url || "/collections/dresses"
          },
          {
            namespace: "wishlist",
            key: "hnav3_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav3Label || "ACCESSORIES"
          },
          {
            namespace: "wishlist",
            key: "hnav3_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav3Url || "/collections/accessories"
          },
          {
            namespace: "wishlist",
            key: "hnav4_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav4Label || "SALE"
          },
          {
            namespace: "wishlist",
            key: "hnav4_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav4Url || "/collections/sale"
          },
          {
            namespace: "wishlist",
            key: "fnav1_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav1Label || "Contact Us"
          },
          {
            namespace: "wishlist",
            key: "fnav1_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav1Url || "/pages/contact"
          },
          {
            namespace: "wishlist",
            key: "fnav2_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav2Label || "Privacy Policy"
          },
          {
            namespace: "wishlist",
            key: "fnav2_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav2Url || "/policies/privacy-policy"
          },
          {
            namespace: "wishlist",
            key: "fnav3_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav3Label || "Unsubscribe"
          },
          {
            namespace: "wishlist",
            key: "fnav3_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav3Url || "#"
          },
          {
            namespace: "wishlist",
            key: "hnav5_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav5Label || ""
          },
          {
            namespace: "wishlist",
            key: "hnav5_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav5Url || "#"
          },
          {
            namespace: "wishlist",
            key: "hnav6_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav6Label || ""
          },
          {
            namespace: "wishlist",
            key: "hnav6_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.headerNav6Url || "#"
          },
          {
            namespace: "wishlist",
            key: "fnav4_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav4Label || ""
          },
          {
            namespace: "wishlist",
            key: "fnav4_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav4Url || "#"
          },
          {
            namespace: "wishlist",
            key: "fnav5_l",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav5Label || ""
          },
          {
            namespace: "wishlist",
            key: "fnav5_u",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: appSettings.footerNav5Url || "#"
          },
          {
            namespace: "wishlist",
            key: "social_tiktok",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialTiktok || "https://hidden.com"
          },
          {
            namespace: "wishlist",
            key: "social_linkedin",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "url",
            value: appSettings.emailSocialLinkedin || "https://hidden.com"
          },
          {
            key: "variant_reference",
            namespace: "wishlist",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "variant_reference",
            value: `gid://shopify/ProductVariant/${variantIdStr}`
          },
          {
            key: "event_type",
            namespace: "wishlist",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: eventType
          },
          {
            key: "event_id",
            namespace: "wishlist",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: eventId
          },
          {
            key: "old_price",
            namespace: "wishlist",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: String(oldPrice?.toFixed(2) || "0.00")
          },
          {
            key: "new_price",
            namespace: "wishlist",
            ownerId: `gid://shopify/Customer/${customerId}`,
            type: "single_line_text_field",
            value: String(newPrice?.toFixed(2) || "0.00")
          }
    ];

    for (const field of extraMetafields) allMetafields.push({ namespace: "wishlist", ownerId: `gid://shopify/Customer/${customerId}`, ...field });

    // Optional links (header 5-6, footer 4-5) left empty must read as blank in the email.
    // Shopify rejects blank values and metafieldsSet is all-or-nothing, so empty slots are
    // not set; they are deleted instead, so a label removed in the app disappears too.
    const emptyLinkKeys = OPTIONAL_LINK_SLOTS
      .filter(slot => !String(allMetafields.find(field => field.key === `${slot}_l`)?.value || "").trim())
      .flatMap(slot => [`${slot}_l`, `${slot}_u`])
      .concat(clearKeys);
    const metafieldsToSet = allMetafields.filter(field => !emptyLinkKeys.includes(field.key));
    if (emptyLinkKeys.length) {
      try {
        const deleteResponse = await admin.graphql(DELETE_CUSTOMER_METAFIELDS, { variables: {
          metafields: emptyLinkKeys.map(key => ({ ownerId: `gid://shopify/Customer/${customerId}`, namespace: "wishlist", key })),
        } });
        const deleteJson = await deleteResponse.json();
        if (deleteJson.errors?.length || deleteJson.data?.metafieldsDelete?.userErrors?.length) console.error(`Unused email link cleanup failed (${eventType})`);
      } catch (e) {
        console.error(`Unused email link cleanup failed (${eventType}):`, e);
      }
    }

    // Shopify limits metafieldsSet to 25 items per mutation
    const chunkSize = 25;
    let hasError = false;

    for (let i = 0; i < metafieldsToSet.length; i += chunkSize) {
      const chunk = metafieldsToSet.slice(i, i + chunkSize);
      const mfResponse = await admin.graphql(SET_CUSTOMER_METAFIELDS, {
        variables: {
          metafields: chunk
        }
      });
      const mfJson = await mfResponse.json();
      if (mfJson.errors?.length || !mfJson.data?.metafieldsSet) {
        console.error(`Metafield update failed (${eventType})`);
        hasError = true;
      }
      if (mfJson.data?.metafieldsSet?.userErrors?.length > 0) {
        console.error(`Metafield Set Errors (${eventType}) Chunk ${Math.floor(i/chunkSize) + 1}:`, JSON.stringify(mfJson.data.metafieldsSet.userErrors));
        hasError = true;
      }
    }

    if (!hasError) {
      metafieldsStatus = "success";
      console.log(`Successfully set V1 architecture customer metafields for ${eventType}.`);
    }
  } catch (e) {
    console.error(`Error setting customer metafields for ${eventType}:`, e);
  }

  // 3. Trigger Shopify Flow
  let flowStatus = "failed";
  if (metafieldsStatus === "success") {
    const success = await triggerShopifyFlowEvent(admin, flowTriggerHandle, {
      customer_id: Number(customerId),
      customerEmail,
      product_id: Number(productIdStr),
      productTitle: product.title,
      variantTitle: variant.title,
      productUrl: `https://${shop}/products/${product.handle}?variant=${variantIdStr}`,
      event_id: eventId,
      event_type: eventType,
      oldPrice: oldPrice?.toFixed(2) || "0.00",
      newPrice: newPrice?.toFixed(2) || "0.00",
      inventory: String(newInventory),
      ...flowPayload
    });
    if (success) {
      flowStatus = "sent";
    }
  }

  // 4. Log Notification History
  await db.notificationHistory.create({
    data: {
      eventId,
      customerId: String(customerId),
      channel: "shopify_email",
      status: flowStatus
    }
  });
  return flowStatus;
}
