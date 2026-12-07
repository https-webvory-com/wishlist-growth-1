import test from "node:test";
import assert from "node:assert/strict";
import { EMAIL_HTML_TEMPLATES } from "../app/constants/emailTemplates.js";
import { previewValues, renderEmailPreview } from "../app/utils/email-preview.js";
import { renderAdmin } from "./helpers/render-admin.mjs";

const render = (brand, key = "reminder_24h") => renderEmailPreview(EMAIL_HTML_TEMPLATES[key].html, previewValues(brand, "Demo Boutique"));

test("every email template has the extra header, footer and social slots", () => {
  for (const [key, template] of Object.entries(EMAIL_HTML_TEMPLATES)) {
    for (const token of ["hnav5_l", "hnav6_l", "fnav4_l", "fnav5_l", "social_tiktok", "social_linkedin"]) assert.ok(template.html.includes(token), `${key}: ${token}`);
  }
});

test("extra links show when filled and stay hidden when empty", () => {
  const filled = render({ headerNav5Label: "SWIM", headerNav5Url: "/collections/swim", headerNav6Label: "BRIDAL", headerNav6Url: "/collections/bridal", footerNav4Label: "Shipping", footerNav4Url: "/policies/shipping", footerNav5Label: "FAQ", footerNav5Url: "/pages/faq", emailSocialLinkedin: "https://linkedin.com/company/demo", emailSocialTiktok: "https://tiktok.com/@demo" });
  assert.match(filled, />SWIM</); assert.match(filled, /href="[^"]*\/collections\/bridal"/);
  assert.match(filled, />Shipping</); assert.match(filled, />FAQ</);
  assert.match(filled, /href="https:\/\/linkedin\.com\/company\/demo"/); assert.match(filled, />TikTok</);
  const empty = render({});
  assert.doesNotMatch(empty, /SWIM|BRIDAL|Shipping|LinkedIn|TikTok/);
  assert.doesNotMatch(empty, /undefined|hidden\.com/);
});

test("extra footer links appear before Unsubscribe so it stays last", () => {
  const html = render({ footerNav4Label: "Shipping", footerNav4Url: "/policies/shipping" });
  // The unsubscribe slot renders as the unsubscribe_link span; the new link must come before it.
  const unsubscribe = html.indexOf('<span style="margin: 0 8px;">');
  assert.ok(html.indexOf(">Shipping<") > -1 && unsubscribe > html.indexOf(">Shipping<"));
});

test("email templates page shows only rows in use and a + button for more", async () => {
  const html = await renderAdmin("app.template_customize", { settings: { headerNav5Label: "SWIM", headerNav5Url: "/collections/swim" }, shopName: "demo", template: "reminder_24h" });
  assert.match(html, /Link 5 text/); assert.doesNotMatch(html, /Link 6 text/);
  assert.match(html, /\+ Add link/); assert.match(html, /aria-label="Add a social platform"/);
});
