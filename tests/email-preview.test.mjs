import test from "node:test";
import assert from "node:assert/strict";
import { EMAIL_HTML_TEMPLATES } from "../app/constants/emailTemplates.js";
import { previewValues, renderEmailPreview } from "../app/utils/email-preview.js";

test("email preview fills brand values, uses the app's defaults and hides empty social icons", () => {
  const values = previewValues({ headerNav2Label: "PROM", emailSocialInstagram: "https://instagram.com/example" }, "demo-boutique");
  const html = renderEmailPreview(EMAIL_HTML_TEMPLATES.reminder_24h.html, values);
  assert.match(html, /demo-boutique/); assert.match(html, /PROM/); assert.match(html, /NEW ARRIVALS/); // default for an empty link
  assert.match(html, /instagram\.com\/example/); assert.doesNotMatch(html, /hidden\.com/);
  assert.doesNotMatch(html, /{%|{{/); // every Liquid tag was handled
});

test("every template renders without leftover Liquid, and the logo replaces the store name when set", () => {
  for (const template of Object.values(EMAIL_HTML_TEMPLATES)) {
    const plain = renderEmailPreview(template.html, previewValues({}, "demo-boutique"));
    assert.doesNotMatch(plain, /{%|{{/, template.id);
    const logo = renderEmailPreview(template.html, previewValues({ emailLogoUrl: "https://cdn.example.test/logo.png" }, "demo-boutique"));
    assert.match(logo, /cdn\.example\.test\/logo\.png/, template.id);
  }
});

test("conditions follow if/else and values are escaped", () => {
  const values = { a: "x", b: "", name: "<b>" };
  assert.equal(renderEmailPreview("{% if a != blank %}A{% else %}N{% endif %}{% if b != blank %}B{% else %}E{% endif %}", values), "AE");
  assert.equal(renderEmailPreview("{% if a != blank and a != 'x' %}1{% else %}2{% endif %}", values), "2");
  assert.equal(renderEmailPreview("{% if b != blank %}{% if a != blank %}in{% endif %}{% else %}out{% endif %}", values), "out");
  assert.equal(renderEmailPreview("{{ name }}", values), "&lt;b&gt;");
});
