import { Form, Link, useActionData, useLoaderData, useNavigation, useSubmit } from "react-router";
import { useState } from "react";
import PropTypes from "prop-types";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { canRole } from "../utils/roles.js";
import styles from "../styles/analytics.css?url";
export const links = () => [{ rel: "stylesheet", href: styles }];

// Wishlist features (/app/experience): the optional shopper tools the theme embed adds
// (extensions/theme-extension/assets/experience.js). Colours and labels are Appearance.
export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request);
  const settings = await db.customization.findUnique({ where: { shop: session.shop } }) || {};
  // Branded lists is an owner/administrator page; other roles do not get a link that would be refused.
  return { ...settings, canBranding: canRole(access?.role || "legacy", "security.manage") };
}
export async function action({ request }) {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const customCss = String(form.get("customCss") || "");
  if (customCss.length > 20000) return { error: "Custom CSS must be no more than 20,000 characters." };
  const updates = { customCss, floatingLauncher: form.get("floatingLauncher") === "on", wishlistDrawer: form.get("wishlistDrawer") === "on", stickyMobile: form.get("stickyMobile") === "on", recommendationsEnabled: form.get("recommendationsEnabled") === "on", guestCaptureEnabled: form.get("guestCaptureEnabled") === "on", listToolsEnabled: form.get("listToolsEnabled") === "on" };
  await db.customization.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...updates }, update: updates });
  return { success: true };
}

// Each switch, what shoppers see, and which switch it needs first.
const FEATURES = [
  { name: "floatingLauncher", color: "#e11d48", icon: "heart", title: "Floating wishlist button", text: "A “♡ Wishlist” button in the corner of every page, so shoppers always find their saved products." },
  { name: "wishlistDrawer", color: "#0284c7", icon: "panel", title: "Open as a side panel", text: "The floating button opens the wishlist in a panel on the same page, instead of going to the wishlist page.", needs: "floatingLauncher" },
  { name: "recommendationsEnabled", color: "#d97706", icon: "sparkle", title: "Product suggestions", text: "Shows “saved together” and related products under the shopper’s list in the wishlist panel." },
  { name: "stickyMobile", color: "#0d9488", icon: "phone", title: "Sticky button on phones", text: "Keeps the Add to wishlist button on screen while shoppers scroll a product page on a phone." },
  { name: "guestCaptureEnabled", color: "#7c3aed", icon: "mail", title: "Save guest wishlists", text: "After a guest saves a product, offers email updates and sign-in so the list is not lost." },
  { name: "listToolsEnabled", color: "#059669", icon: "lists", title: "Lists, gift registries & compare", text: "A “Manage lists, gifts & compare” button on the wishlist page: named lists (wedding, birthday, gift ideas), public registry links and product compare. Off keeps the wishlist page simple." },
];
const NEEDS_LABEL = { floatingLauncher: "Floating wishlist button" };
// Where in the store each tool shows, for the summary cards at the top.
const AREAS = [
  { key: "every", label: "Every page", icon: "heart", tone: "rose", note: "Floating button, side panel, suggestions", tools: ["floatingLauncher", "wishlistDrawer", "recommendationsEnabled"] },
  { key: "product", label: "Product page", icon: "phone", tone: "teal", note: "Sticky button on phones", tools: ["stickyMobile"] },
  { key: "guest", label: "After a guest saves", icon: "mail", tone: "violet", note: "Email updates and sign-in", tools: ["guestCaptureEnabled"] },
  { key: "page", label: "Wishlist page", icon: "lists", tone: "green", note: "Lists, gift registries, compare", tools: ["listToolsEnabled"] },
];


export default function Experience() {
  const settings = useLoaderData();
  const result = useActionData();
  const navigation = useNavigation();
  const submit = useSubmit();
  const [on, setOn] = useState(() => Object.fromEntries(FEATURES.map(item => [item.name, Boolean(settings[item.name])])));
  const [view, setView] = useState("desktop");
  // The tool under the mouse or keyboard focus is shown in the preview, even when it is off.
  const [peek, setPeek] = useState(null);
  const busy = navigation.state !== "idle";
  const count = FEATURES.filter(item => on[item.name]).length;

  // A switch saves at once: the whole form is sent, so the other values stay as they are.
  function toggle(event) {
    const { name, checked } = event.target;
    setOn(current => ({ ...current, [name]: checked }));
    submit(event.currentTarget.form, { method: "post" });
  }

  return (
    <s-page inlineSize="large" heading="Wishlist features">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Wishlist features</h1>
          <p className="dashboard-subtitle">Extra wishlist tools shoppers see in your store. Turn one on and it is live straight away. Colours and button text are on Appearance.</p>
        </div></div>
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        {result?.success && <s-banner tone="success">Saved. Your store shows the change on the next page load.</s-banner>}

        <div className="sf-cards sf-cards--4">
          {AREAS.map(area => {
            const live = area.tools.filter(name => on[name]).length;
            return (
              <div key={area.key} title={area.note} className={`sf-card sf-card--${area.tone}${live ? " is-live" : ""}`}>
                <span className="sf-card-icon"><FeatureIcon name={area.icon} /></span>
                <span className="sf-card-label">{area.label}</span>
                <span className="sf-card-value">{live} of {area.tools.length} on</span>
              </div>
            );
          })}
        </div>

        <div className="xp-layout">
          <Form method="post" className="xp-main">
            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Shopper tools</h2><p className="rp-sub">{count} of {FEATURES.length} on. Switches save by themselves. Point at a tool to see it in the preview.</p></div>
                <div className="xp-meter" aria-hidden="true">{FEATURES.map(item => <span key={item.name} style={on[item.name] ? { background: item.color } : undefined} />)}</div>
              </div>
              <div className="xp-list">
                {FEATURES.map(item => {
                  const blocked = item.needs && !on[item.needs];
                  return (
                    <label
                      key={item.name}
                      className={`xp-feature${on[item.name] ? " is-on" : ""}${blocked ? " is-blocked" : ""}`}
                      htmlFor={`xp-${item.name}`}
                      style={{ "--xp-c": item.color }}
                      onMouseEnter={() => setPeek(item.name)}
                      onMouseLeave={() => setPeek(null)}
                      onFocus={() => setPeek(item.name)}
                      onBlur={() => setPeek(null)}
                    >
                      <span className="xp-icon" aria-hidden="true"><FeatureIcon name={item.icon} /></span>
                      <span className="xp-text"><strong>{item.title}{on[item.name] && <span className="xp-live"><i aria-hidden="true" />Live</span>}</strong><small>{item.text}</small>{blocked && <em>Turn on “{NEEDS_LABEL[item.needs]}” first.</em>}</span>
                      <span className="xp-switch">
                        <input type="checkbox" role="switch" id={`xp-${item.name}`} name={item.name} checked={on[item.name]} disabled={busy} onChange={toggle} />
                        <span aria-hidden="true" />
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="xp-note">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.4" /></svg>
                <p>These tools need the <b>Wishlist Auto-Inject</b> app embed on in your theme (Appearance → Set up). Guest wishlists also need Shopify customer accounts. Reminder emails to guests are in <Link to="/app/recovery">Reminders</Link>.</p>
              </div>
            </section>

            <details className="table-card rp-card xp-advanced">
              <summary><span><strong>Custom CSS</strong><small>For developers: fine-tune how the wishlist looks in your theme.</small></span></summary>
              <label className="report-filter-label" htmlFor="wishlist-custom-css">Storefront CSS</label>
              <textarea id="wishlist-custom-css" name="customCss" rows={10} maxLength={20000} defaultValue={settings.customCss || ""} spellCheck={false} placeholder=".wg-experience-launcher { bottom: 90px; }" />
              <p className="rp-muted">Use .wg-experience for these tools, or your existing wishlist selectors. Up to 20,000 characters.</p>
              <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>Save CSS</button></div>
            </details>

            {settings.canBranding && (
              <section className="table-card rp-card xp-more">
                <div><strong>Branded shared lists</strong><small>Show shared wishlists with your logo and colour on your own domain.</small></div>
                <Link className="report-btn" to="/app/branding">Set up →</Link>
              </section>
            )}
          </Form>

          <section className="table-card rp-card xp-preview" aria-label="Preview">
            <div className="et-preview-head">
              <div><p className="et-preview-label">Preview</p><h2 className="panel-title">Your store</h2></div>
              <div className="et-view" role="group" aria-label="Device">
                {[["desktop", "Desktop"], ["phone", "Phone"]].map(([id, label]) => <button key={id} type="button" className={view === id ? "is-active" : undefined} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
              </div>
            </div>
            <StorePreview on={on} phone={view === "phone"} peek={peek} />
            <p className="et-frame-note">A sketch of your store with the tools that are on. Your theme’s own look is kept.</p>
          </section>
        </div>
      </div>
    </s-page>
  );
}

// A simple drawn store page that shows which tools are on.
function StorePreview({ on, phone, peek }) {
  // A tool being pointed at is drawn too: faded and dashed if it is off, glowing if it is on.
  const show = { ...on };
  if (peek) {
    show[peek] = true;
    if (peek === "wishlistDrawer" || peek === "recommendationsEnabled") { show.floatingLauncher = true; show.wishlistDrawer = true; }
  }
  const mark = (name) => (peek === name ? (on[name] ? " is-peek" : " is-peek is-ghost") : "");
  const panelName = peek === "recommendationsEnabled" ? "recommendationsEnabled" : "wishlistDrawer";
  const panel = show.floatingLauncher && show.wishlistDrawer;
  const peeked = FEATURES.find(item => item.name === peek);
  return (
    <div className={`xp-store${phone ? " is-phone" : ""}`} aria-hidden="true">
      <div className="xp-store-bar"><span /><span /><span /></div>
      <div className="xp-store-page">
        <div className="xp-store-head"><b>YOUR STORE</b><i>♡ 2</i></div>
        <div className="xp-product">
          <div className="xp-product-img" />
          <div className="xp-product-info"><b>Silk slip dress</b><i>$240.00</i><span className="xp-btn">Add to cart</span><span className="xp-btn xp-btn--line">♡ Add to wishlist</span></div>
        </div>
        {peeked && <div className="xp-peek-tag" style={{ "--xp-c": peeked.color }}>{peeked.title}{on[peek] ? " · on" : " · off, preview only"}{peek === "stickyMobile" && !phone ? " (phones)" : ""}</div>}
        {(phone || peek === "stickyMobile") && show.stickyMobile && <div className={`xp-sticky${mark("stickyMobile")}`}>♡ Add to wishlist</div>}
        {show.listToolsEnabled && <div className={`xp-lists${mark("listToolsEnabled")}`}>Manage lists, gifts &amp; compare</div>}
        {show.guestCaptureEnabled && <div className={`xp-guest${mark("guestCaptureEnabled")}`}><b>Keep your wishlist</b><i>Get updates by email or sign in.</i></div>}
        {show.floatingLauncher && <div className={`xp-launcher${mark("floatingLauncher")}`}>♡ Wishlist</div>}
        {panel && (
          <div className={`xp-panel${mark(panelName)}`}>
            <b>Your wishlist</b>
            <div className="xp-panel-item"><span /><i>Silk slip dress</i></div>
            <div className="xp-panel-item"><span /><i>Gold ring</i></div>
            {show.recommendationsEnabled && <><b className="xp-panel-sub">You may also like</b><div className="xp-panel-recs"><span /><span /><span /></div></>}
          </div>
        )}
      </div>
    </div>
  );
}
StorePreview.propTypes = { on: PropTypes.object.isRequired, phone: PropTypes.bool, peek: PropTypes.string };

// Line icons for the feature rows (same stroke style as the rest of the admin).
const FEATURE_ICONS = {
  heart: <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />,
  panel: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M14 4.5v15" /></>,
  sparkle: <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />,
  phone: <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M10.5 17.5h3" /></>,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  lists: <><path d="M9 6.5h11M9 12h11M9 17.5h11" /><circle cx="4.75" cy="6.5" r="1" /><circle cx="4.75" cy="12" r="1" /><circle cx="4.75" cy="17.5" r="1" /></>,
};
const FeatureIcon = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FEATURE_ICONS[name]}</svg>
);
FeatureIcon.propTypes = { name: PropTypes.string.isRequired };

