import {
  useActionData,
  useLoaderData,
  useSubmit,
  useNavigation,
  Form,
  Link,
} from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { requireIntegrationAccess } from "../utils/planLimit.server";
import { browserSettings } from "../utils/browser-settings.server";
import { useState, useCallback, useEffect } from "react";
import styles from "../styles/analytics.css?url";

import { EMAIL_HTML_TEMPLATES } from "../constants/emailTemplates";
import { BRAND_PLACEHOLDERS, previewValues, renderEmailPreview } from "../utils/email-preview";

export const links = () => [{ rel: "stylesheet", href: styles }];
// Email templates (/app/template_customize): how the wishlist emails look - brand fields
// for the Flow emails and the ready-made HTML templates to copy into Shopify Email.
// When the emails go out is set on Reminders (reminders) and Settings (product alerts).

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  let settings = await db.settings.findUnique({
    where: { shop },
  });

  if (!settings) {
    settings = await db.settings.create({
      data: { shop },
    });
  }

  // ?template=reminder_3d opens that email (the Reminders page links here per step).
  const template = new URL(request.url).searchParams.get("template");
  return { settings: browserSettings(settings), shopName: shop.replace(/\.myshopify\.com$/, ""), template: Object.hasOwn(EMAIL_HTML_TEMPLATES, template || "") ? template : "reminder_24h" };
}

export async function action({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  await requireIntegrationAccess(shop);

  const formData = await request.formData();

  await db.settings.update({
    where: { shop },
    data: {
      emailLogoUrl: formData.get("emailLogoUrl") || "",

      headerNav1Label: formData.get("headerNav1Label") || "",
      headerNav1Url: formData.get("headerNav1Url") || "",
      headerNav2Label: formData.get("headerNav2Label") || "",
      headerNav2Url: formData.get("headerNav2Url") || "",
      headerNav3Label: formData.get("headerNav3Label") || "",
      headerNav3Url: formData.get("headerNav3Url") || "",
      headerNav4Label: formData.get("headerNav4Label") || "",
      headerNav4Url: formData.get("headerNav4Url") || "",

      footerNav1Label: formData.get("footerNav1Label") || "",
      footerNav1Url: formData.get("footerNav1Url") || "",
      footerNav2Label: formData.get("footerNav2Label") || "",
      footerNav2Url: formData.get("footerNav2Url") || "",
      footerNav3Label: formData.get("footerNav3Label") || "",
      footerNav3Url: formData.get("footerNav3Url") || "",
      headerNav5Label: formData.get("headerNav5Label") || "",
      headerNav5Url: formData.get("headerNav5Url") || "",
      headerNav6Label: formData.get("headerNav6Label") || "",
      headerNav6Url: formData.get("headerNav6Url") || "",
      footerNav4Label: formData.get("footerNav4Label") || "",
      footerNav4Url: formData.get("footerNav4Url") || "",
      footerNav5Label: formData.get("footerNav5Label") || "",
      footerNav5Url: formData.get("footerNav5Url") || "",

      emailSocialFacebook: formData.get("emailSocialFacebook") || "",
      emailSocialInstagram: formData.get("emailSocialInstagram") || "",
      emailSocialTwitter: formData.get("emailSocialTwitter") || "",
      emailSocialPinterest: formData.get("emailSocialPinterest") || "",
      emailSocialYoutube: formData.get("emailSocialYoutube") || "",
      emailSocialTiktok: formData.get("emailSocialTiktok") || "",
      emailSocialLinkedin: formData.get("emailSocialLinkedin") || "",
    },
  });

  return { status: "success" };
}

// Emails in the order a merchant sets them up, with short names and when each is sent.
const TEMPLATE_GROUPS = [
  { title: "Reminders", items: [["reminder_24h", "1-day reminder"], ["reminder_3d", "3-day reminder"], ["reminder_7d", "7-day reminder"]] },
  { title: "Product alerts", items: [["back_in_stock", "Back in stock"], ["price_drop", "Price drop"], ["low_stock", "Low stock"], ["out_of_stock", "Out of stock"]] },
];
const TEMPLATE_NAMES = Object.fromEntries(TEMPLATE_GROUPS.flatMap(group => group.items));
// When each email is sent, and the page where it is turned on and timed.
const REMINDERS = ["Reminders", "/app/recovery"], ALERTS = ["Alerts & integrations", "/app/settings"];
const SENT_WHEN = {
  reminder_24h: ["1 hour and 1 day after a shopper saves a product", REMINDERS, "1d"],
  reminder_3d: ["3 days after a save, with the discount code if it is on", REMINDERS, "3d"],
  reminder_7d: ["7 days after a save, as the last reminder", REMINDERS, "7d"],
  back_in_stock: ["When a saved product is back in stock", ALERTS],
  price_drop: ["When the price of a saved product drops", ALERTS],
  low_stock: ["When a saved product is running low", ALERTS],
  out_of_stock: ["When a saved product sells out", ALERTS],
};
const BRAND_TABS = [{ id: "logo", label: "Logo" }, { id: "top", label: "Top links" }, { id: "footer", label: "Footer links" }, { id: "social", label: "Social" }];
const TOP_LINKS = ["headerNav1", "headerNav2", "headerNav3", "headerNav4", "headerNav5", "headerNav6"];
const FOOTER_LINKS = ["footerNav1", "footerNav2", "footerNav3", "footerNav4", "footerNav5"];
const SOCIAL = [["emailSocialFacebook", "Facebook"], ["emailSocialInstagram", "Instagram"], ["emailSocialYoutube", "YouTube"], ["emailSocialTwitter", "Twitter / X"], ["emailSocialPinterest", "Pinterest"], ["emailSocialTiktok", "TikTok"], ["emailSocialLinkedin", "LinkedIn"]];
const FIELD_NAMES = ["emailLogoUrl", ...[...TOP_LINKS, ...FOOTER_LINKS].flatMap(key => [`${key}Label`, `${key}Url`]), ...SOCIAL.map(([name]) => name)];

// Rows to show: up to the last slot in use, at least one.
function shownCount(keys, values) {
  let last = 0;
  keys.forEach((key, index) => { if (String(values?.[`${key}Label`] || "").trim() || String(values?.[`${key}Url`] || "").trim()) last = index + 1; });
  return Math.max(1, last);
}

// File name of a logo link, e.g. "logo.png" from https://cdn.shopify.com/s/files/1/…/logo.png?v=1
function logoFileName(url) {
  try { return decodeURIComponent(new URL(url).pathname.split("/").pop() || "logo") || "logo"; } catch { return "logo"; }
}

// Thin, light scrollbar inside the preview frame (the frame is its own document).
const PREVIEW_STYLE = "<style>html{scrollbar-width:thin;scrollbar-color:#cbd5e1 transparent}::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:6px}::-webkit-scrollbar-thumb:hover{background:#94a3b8}body{margin:0}</style>";

export default function TemplateCustomize() {
  const { settings, shopName, template = "reminder_24h" } = useLoaderData();
  const actionData = useActionData();
  const submit = useSubmit();
  const navigation = useNavigation();
  const isSaving = navigation.state === "submitting";
  const [formState, setFormState] = useState(() => Object.fromEntries(FIELD_NAMES.map(name => [name, settings[name] || ""])));
  const [brandTab, setBrandTab] = useState("logo");
  const [selectedTopic, setSelectedTopic] = useState(template);
  const [isCopied, setIsCopied] = useState(false);
  const [view, setView] = useState("preview");
  // Links and socials show only the rows in use, plus one more when the merchant clicks "+".
  const [topShown, setTopShown] = useState(() => shownCount(TOP_LINKS, settings));
  const [footerShown, setFooterShown] = useState(() => shownCount(FOOTER_LINKS, settings));
  const [socialShown, setSocialShown] = useState(() => SOCIAL.filter(([name]) => settings[name]).map(([name]) => name));

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  }, []);
  const handleSave = (e) => {
    e.preventDefault();
    submit(formState, { method: "post" });
  };
  useEffect(() => {
    if (actionData?.status === "success") shopify.toast.show("Brand saved for all emails");
  }, [actionData]);

  const activeTemplate = EMAIL_HTML_TEMPLATES[selectedTopic] || EMAIL_HTML_TEMPLATES.reminder_24h;
  const handleCopyHtml = () => {
    navigator.clipboard.writeText(activeTemplate.html);
    setIsCopied(true);
    shopify.toast.show("Email copied");
    setTimeout(() => setIsCopied(false), 2500);
  };
  const [sentWhen, [pageName, pageUrl], step] = SENT_WHEN[selectedTopic] || SENT_WHEN.reminder_24h;
  const preview = PREVIEW_STYLE + renderEmailPreview(activeTemplate.html, previewValues(formState, shopName));

  const input = (name, label, placeholder = BRAND_PLACEHOLDERS[name]) => (
    <div className="report-field" key={name}>
      <label className="report-filter-label" htmlFor={name}>{label}</label>
      <input id={name} name={name} className="report-input" value={formState[name]} onChange={handleChange} placeholder={placeholder} autoComplete="off" />
    </div>
  );
  const linkRows = (keys, shown, setShown, title) => (
    <>
      {keys.slice(0, shown).map((key, index) => (
        <div className="et-link-row" key={key}>
          {input(`${key}Label`, `${title} ${index + 1} text`)}
          {input(`${key}Url`, "Goes to")}
        </div>
      ))}
      <div className="et-add-row">
        {shown < keys.length && <button type="button" className="et-add-btn" onClick={() => setShown(shown + 1)}>+ Add {title.toLowerCase()}</button>}
        {shown > 1 && <button type="button" className="et-link-btn" onClick={() => { const key = keys[shown - 1]; setFormState(prev => ({ ...prev, [`${key}Label`]: "", [`${key}Url`]: "" })); setShown(shown - 1); }}>Remove last {title.toLowerCase()}</button>}
      </div>
    </>
  );
  const removeSocial = name => { setFormState(prev => ({ ...prev, [name]: "" })); setSocialShown(list => list.filter(item => item !== name)); };
  const availableSocials = SOCIAL.filter(([name]) => !socialShown.includes(name));
  const socialRows = (
    <>
      {SOCIAL.filter(([name]) => socialShown.includes(name)).map(([name, label]) => (
        <div className="et-social-row" key={name}>
          {input(name, label, `https://${label.split(" ")[0].toLowerCase()}.com/yourbrand`)}
          <button type="button" className="et-link-btn" onClick={() => removeSocial(name)}>Remove</button>
        </div>
      ))}
      {availableSocials.length > 0 && (
        <div className="et-add-row">
          <select className="report-input" aria-label="Add a social platform" value="" onChange={event => { const name = event.target.value; if (name) setSocialShown(list => [...list, name]); }}>
            <option value="">+ Add a platform</option>
            {availableSocials.map(([name, label]) => <option key={name} value={name}>{label}</option>)}
          </select>
        </div>
      )}
    </>
  );

  return (
    <s-page inlineSize="large" heading="Email templates">
      <div className="analytics-dashboard rp-page et-page">
        <div className="dash-head">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Email templates</h1>
            <p className="dashboard-subtitle">How your wishlist emails look. Pick one, add your logo and links, then copy it into Shopify Flow. When they are sent is set on Reminders and Settings.</p>
          </div>
        </div>

        <div className="et-layout">
          <div className="et-side">
            <section className="table-card rp-card">
              <h2 className="panel-title"><span className="et-step">1</span>Pick an email</h2>
              <div className="et-template-list">
                {TEMPLATE_GROUPS.map(group => (
                  <div key={group.title} role="group" aria-label={group.title}>
                    <p className="et-group-title">{group.title}</p>
                    <div className="et-template-grid">
                      {group.items.map(([id, label]) => (
                        <button key={id} type="button" className={`et-template-btn${selectedTopic === id ? " is-active" : ""}`} aria-pressed={selectedTopic === id} onClick={() => { setSelectedTopic(id); setIsCopied(false); }}>{label}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="table-card rp-card">
              <h2 className="panel-title"><span className="et-step">2</span>Add your brand</h2>
              <p className="rp-sub">Used in every email. Empty fields use the grey example.</p>
              <div className="et-tabs" role="tablist" aria-label="Brand settings">
                {BRAND_TABS.map(tab => (
                  <button key={tab.id} type="button" role="tab" id={`et-tab-${tab.id}`} aria-selected={brandTab === tab.id} aria-controls={`et-panel-${tab.id}`} className={`et-tab${brandTab === tab.id ? " is-active" : ""}`} onClick={() => setBrandTab(tab.id)}>{tab.label}</button>
                ))}
              </div>
              <Form method="post" onSubmit={handleSave} className="et-form">
                <div role="tabpanel" id="et-panel-logo" aria-labelledby="et-tab-logo" hidden={brandTab !== "logo"}>
                  {input("emailLogoUrl", "Logo image URL", "https://cdn.shopify.com/s/files/…/logo.png")}
                  {formState.emailLogoUrl && /^https:\/\//.test(formState.emailLogoUrl) ? (
                    <div className="et-logo-preview">
                      <img src={formState.emailLogoUrl} alt="Logo used in the emails" onError={event => { event.currentTarget.hidden = true; }} />
                      <div><strong>Logo in use</strong><small>{logoFileName(formState.emailLogoUrl)}</small></div>
                    </div>
                  ) : null}
                  <p className="rp-muted">Empty shows your store name. Upload the logo in Shopify → Content → Files and paste its link.</p>
                </div>
                <div role="tabpanel" id="et-panel-top" aria-labelledby="et-tab-top" hidden={brandTab !== "top"}>{linkRows(TOP_LINKS, topShown, setTopShown, "Link")}</div>
                <div role="tabpanel" id="et-panel-footer" aria-labelledby="et-tab-footer" hidden={brandTab !== "footer"}>{linkRows(FOOTER_LINKS, footerShown, setFooterShown, "Footer link")}</div>
                <div role="tabpanel" id="et-panel-social" aria-labelledby="et-tab-social" hidden={brandTab !== "social"}>
                  {socialRows}
                  <p className="rp-muted">Empty ones get no icon.</p>
                </div>
                <div><button type="submit" className="report-btn report-btn--primary" disabled={isSaving}>{isSaving ? "Saving…" : "Save brand"}</button></div>
              </Form>
            </section>

            <section className="table-card rp-card">
              <h2 className="panel-title"><span className="et-step">3</span>Use it in Shopify</h2>
              <ol className="et-how">
                <li>Click <strong>Copy email</strong>.</li>
                <li>In Shopify Flow, open the workflow for <strong>{TEMPLATE_NAMES[selectedTopic]}</strong> and edit its <strong>Send marketing email</strong> step.</li>
                <li>In Shopify Email, add a <strong>Custom HTML</strong> (code) section, paste, and save.</li>
              </ol>
              <button type="button" onClick={handleCopyHtml} className={`report-btn report-btn--primary et-copy${isCopied ? " is-copied" : ""}`}>{isCopied ? "✓ Copied" : "Copy email"}</button>
              <button type="button" className="et-link-btn" onClick={() => setView("code")}>View the HTML code →</button>
            </section>
          </div>

          <section className="table-card rp-card et-preview" aria-label="Email preview">
            <div className="et-preview-head">
              <div>
                <p className="et-preview-label">Preview</p>
                <h2 className="panel-title">{TEMPLATE_NAMES[selectedTopic]}</h2>
                <p className="et-sent-when">{sentWhen}. <Link to={step ? `${pageUrl}?step=${step}` : pageUrl}>Turn on or off in {pageName} →</Link></p>
              </div>
              <div className="et-view" role="group" aria-label="Show">
                {[["preview", "Preview"], ["code", "HTML code"]].map(([id, label]) => <button key={id} type="button" className={view === id ? "is-active" : undefined} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
              </div>
            </div>
            {view === "preview" ? <>
              <iframe className="et-frame" title={`Preview: ${TEMPLATE_NAMES[selectedTopic]}`} sandbox="" srcDoc={preview} />
              <p className="et-frame-note">Shown with a sample product. Shoppers see their own saved product.</p>
            </> : (
              <div className="et-code-view">
                <div className="et-code-bar"><span>This is what <strong>Copy email</strong> copies. You do not need to edit it.</span><button type="button" onClick={handleCopyHtml} className={`report-btn report-btn--primary et-copy${isCopied ? " is-copied" : ""}`}>{isCopied ? "✓ Copied" : "Copy email"}</button></div>
                <textarea id="email-template-html" aria-label="Selected email template HTML" readOnly spellCheck={false} value={activeTemplate.html} />
              </div>
            )}
          </section>
        </div>
      </div>
    </s-page>
  );
}
