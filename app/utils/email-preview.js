// Preview of the ready-made Shopify Email templates (app/constants/emailTemplates.js)
// inside the admin. It fills the small Liquid subset those templates use - {{ value }},
// {% if a != b [and|or ...] %}, {% else %}, {% endif %} - with the merchant's brand
// settings and a sample product. It is a preview only; Shopify renders the real email.

// Same fallbacks the app writes to the customer metafields (webhooks.products_update.jsx).
const BRAND_DEFAULTS = {
  shop_logo: ["emailLogoUrl", "https://cdn.shopify.com/s/assets/no-image.gif"],
  hnav1_l: ["headerNav1Label", "NEW ARRIVALS"], hnav1_u: ["headerNav1Url", "/collections/new-arrivals"],
  hnav2_l: ["headerNav2Label", "DRESSES"], hnav2_u: ["headerNav2Url", "/collections/dresses"],
  hnav3_l: ["headerNav3Label", "ACCESSORIES"], hnav3_u: ["headerNav3Url", "/collections/accessories"],
  hnav4_l: ["headerNav4Label", "SALE"], hnav4_u: ["headerNav4Url", "/collections/sale"],
  fnav1_l: ["footerNav1Label", "Contact Us"], fnav1_u: ["footerNav1Url", "/pages/contact"],
  fnav2_l: ["footerNav2Label", "Privacy Policy"], fnav2_u: ["footerNav2Url", "/policies/privacy-policy"],
  fnav3_l: ["footerNav3Label", "Unsubscribe"], fnav3_u: ["footerNav3Url", "#"],
  hnav5_l: ["headerNav5Label", " "], hnav5_u: ["headerNav5Url", "#"],
  hnav6_l: ["headerNav6Label", " "], hnav6_u: ["headerNav6Url", "#"],
  fnav4_l: ["footerNav4Label", " "], fnav4_u: ["footerNav4Url", "#"],
  fnav5_l: ["footerNav5Label", " "], fnav5_u: ["footerNav5Url", "#"],
  social_tiktok: ["emailSocialTiktok", "https://hidden.com"],
  social_linkedin: ["emailSocialLinkedin", "https://hidden.com"],
  social_facebook: ["emailSocialFacebook", "https://hidden.com"],
  social_instagram: ["emailSocialInstagram", "https://hidden.com"],
  social_twitter: ["emailSocialTwitter", "https://hidden.com"],
  social_pinterest: ["emailSocialPinterest", "https://hidden.com"],
  social_youtube: ["emailSocialYoutube", "https://hidden.com"],
};
export const BRAND_PLACEHOLDERS = Object.fromEntries(Object.values(BRAND_DEFAULTS).map(([field, fallback]) => [field, fallback]));

const SAMPLE_IMAGE = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='600' height='720'><rect width='600' height='720' fill='#eef2ff'/><path d='M300 230c-40 0-60 30-60 60l-70 260h260l-70-260c0-30-20-60-60-60z' fill='#c7d2fe'/><circle cx='300' cy='200' r='34' fill='#c7d2fe'/></svg>");

export function previewValues(brand, shopName) {
  const values = { "shop.name": shopName || "Your store", "shop.url": "#", unsubscribe_link: "#", open_tracking_block: "" };
  for (const [key, [field, fallback]] of Object.entries(BRAND_DEFAULTS)) values[`customer.metafields.wishlist.${key}`] = String(brand?.[field] || "").trim() || fallback;
  Object.assign(values, {
    "customer.metafields.wishlist.product_title": "Sample saved product",
    "customer.metafields.wishlist.product_url": "#",
    "customer.metafields.wishlist.product_image": SAMPLE_IMAGE,
    "customer.metafields.wishlist.old_price": "249.00",
    "customer.metafields.wishlist.new_price": "199.00",
    "customer.metafields.wishlist.inventory_quantity": "2",
  });
  // Two more products, so the price drop preview shows the "More from your wishlist" list.
  [["Sample saved dress", "Small", "180.00", "135.00"], ["Sample saved top", "Medium", "60.00", "48.00"]].forEach(([title, variant, oldPrice, newPrice], index) => {
    const slot = `customer.metafields.wishlist.di${index + 2}_`;
    Object.assign(values, { [`${slot}t`]: title, [`${slot}v`]: variant, [`${slot}u`]: "#", [`${slot}i`]: SAMPLE_IMAGE, [`${slot}o`]: oldPrice, [`${slot}n`]: newPrice });
  });
  return values;
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function test(condition, values) {
  // Liquid evaluates and/or right to left without precedence; the templates only chain
  // one kind, so a left-to-right fold gives the same result.
  const parts = condition.split(/\s+(and|or)\s+/);
  let result = clause(parts[0], values);
  for (let index = 1; index < parts.length; index += 2) {
    const next = clause(parts[index + 1], values);
    result = parts[index] === "and" ? result && next : result || next;
  }
  return result;
}
function clause(text, values) {
  const match = text.trim().match(/^([\w.]+)\s*(==|!=)\s*(blank|"[^"]*"|'[^']*')$/);
  if (!match) return Boolean(values[text.trim()]);
  const left = values[match[1]] ?? "", right = match[3] === "blank" ? "" : match[3].slice(1, -1);
  const equal = match[3] === "blank" ? String(left).trim() === "" : String(left) === right;
  return match[2] === "==" ? equal : !equal;
}

export function renderEmailPreview(html, values) {
  const tokens = String(html).split(/({%-?\s*(?:if\s[^%]*?|else|endif)\s*-?%})/);
  const out = [], stack = [];
  const active = () => stack.every(frame => frame.on);
  for (const token of tokens) {
    const tag = token.match(/^{%-?\s*(if\s([^%]*?)|else|endif)\s*-?%}$/);
    if (!tag) { if (active()) out.push(token); continue; }
    if (tag[1] === "else") { const frame = stack.at(-1); if (frame) frame.on = !frame.matched; continue; }
    if (tag[1] === "endif") { stack.pop(); continue; }
    const matched = active() && test(tag[2], values);
    stack.push({ on: matched, matched });
  }
  return out.join("").replace(/{{\s*([^}]+?)\s*}}/g, (_, expression) => escapeHtml(output(expression, values)));
}

// `name`, optionally followed by `| default: other` filters (the only filter used).
function output(expression, values) {
  const [first, ...filters] = expression.split("|").map(part => part.trim());
  const read = token => /^(["']).*\1$/.test(token) ? token.slice(1, -1) : values[token] ?? "";
  let value = first === "open_tracking_block" ? "" : read(first);
  for (const filter of filters) {
    const match = filter.match(/^default:\s*(.+)$/);
    if (match && String(value).trim() === "") value = read(match[1].trim());
  }
  return value;
}
