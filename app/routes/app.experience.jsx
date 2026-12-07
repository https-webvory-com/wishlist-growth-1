import { Form, Link, useActionData, useLoaderData, useNavigation, useSubmit } from "react-router";
import { useState } from "react";
import PropTypes from "prop-types";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import styles from "../styles/analytics.css?url";
export const links = () => [{ rel: "stylesheet", href: styles }];

// Wishlist features (/app/experience): the optional shopper tools the theme embed adds
// (extensions/theme-extension/assets/experience.js). Colours and labels are Appearance.
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  return await db.customization.findUnique({ where: { shop: session.shop } }) || {};
}
export async function action({ request }) {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const customCss = String(form.get("customCss") || "");
  if (customCss.length > 20000) return { error: "Custom CSS must be no more than 20,000 characters." };
  const updates = { customCss, floatingLauncher: form.get("floatingLauncher") === "on", wishlistDrawer: form.get("wishlistDrawer") === "on", stickyMobile: form.get("stickyMobile") === "on", recommendationsEnabled: form.get("recommendationsEnabled") === "on", guestCaptureEnabled: form.get("guestCaptureEnabled") === "on" };
  await db.customization.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...updates }, update: updates });
  return { success: true };
}

// Each switch, what shoppers see, and which switch it needs first.
const FEATURES = [
  { name: "floatingLauncher", icon: "♡", title: "Floating wishlist button", text: "A “♡ Wishlist” button in the corner of every page, so shoppers always find their saved products." },
  { name: "wishlistDrawer", icon: "▤", title: "Open as a side panel", text: "The floating button opens the wishlist in a panel on the same page, instead of going to the wishlist page.", needs: "floatingLauncher" },
  { name: "recommendationsEnabled", icon: "✦", title: "Product suggestions", text: "Shows “saved together” and related products under the shopper’s list in the wishlist panel." },
  { name: "stickyMobile", icon: "▯", title: "Sticky button on phones", text: "Keeps the Add to wishlist button on screen while shoppers scroll a product page on a phone." },
  { name: "guestCaptureEnabled", icon: "✉", title: "Save guest wishlists", text: "After a guest saves a product, offers email updates and sign-in so the list is not lost." },
];
const NEEDS_LABEL = { floatingLauncher: "Floating wishlist button" };

export default function Experience() {
  const settings = useLoaderData();
  const result = useActionData();
  const navigation = useNavigation();
  const submit = useSubmit();
  const [on, setOn] = useState(() => Object.fromEntries(FEATURES.map(item => [item.name, Boolean(settings[item.name])])));
  const [view, setView] = useState("desktop");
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

        <div className="xp-layout">
          <Form method="post" className="xp-main">
            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Shopper tools</h2><p className="rp-sub">{count} of {FEATURES.length} on. Switches save by themselves.</p></div></div>
              <div className="xp-list">
                {FEATURES.map(item => {
                  const blocked = item.needs && !on[item.needs];
                  return (
                    <label key={item.name} className={`xp-feature${on[item.name] ? " is-on" : ""}${blocked ? " is-blocked" : ""}`} htmlFor={`xp-${item.name}`}>
                      <span className="xp-icon" aria-hidden="true">{item.icon}</span>
                      <span className="xp-text"><strong>{item.title}</strong><small>{item.text}</small>{blocked && <em>Turn on “{NEEDS_LABEL[item.needs]}” first.</em>}</span>
                      <span className="xp-switch">
                        <input type="checkbox" role="switch" id={`xp-${item.name}`} name={item.name} checked={on[item.name]} disabled={busy} onChange={toggle} />
                        <span aria-hidden="true" />
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="rp-muted">These tools need the “Wishlist Auto-Inject” app embed turned on in your theme (Appearance → Set up). Guest wishlists also need Shopify customer accounts; reminder emails to guests are turned on in <Link to="/app/recovery">Reminders</Link>.</p>
            </section>

            <details className="table-card rp-card xp-advanced">
              <summary><span><strong>Custom CSS</strong><small>For developers: fine-tune how the wishlist looks in your theme.</small></span></summary>
              <label className="report-filter-label" htmlFor="wishlist-custom-css">Storefront CSS</label>
              <textarea id="wishlist-custom-css" name="customCss" rows={10} maxLength={20000} defaultValue={settings.customCss || ""} spellCheck={false} placeholder=".wg-experience-launcher { bottom: 90px; }" />
              <p className="rp-muted">Use .wg-experience for these tools, or your existing wishlist selectors. Up to 20,000 characters.</p>
              <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>Save CSS</button></div>
            </details>

            <section className="table-card rp-card xp-more">
              <div><strong>Branded shared lists</strong><small>Show shared wishlists with your logo and colour on your own domain.</small></div>
              <Link className="report-btn" to="/app/branding">Set up →</Link>
            </section>
          </Form>

          <section className="table-card rp-card xp-preview" aria-label="Preview">
            <div className="et-preview-head">
              <div><p className="et-preview-label">Preview</p><h2 className="panel-title">Your store</h2></div>
              <div className="et-view" role="group" aria-label="Device">
                {[["desktop", "Desktop"], ["phone", "Phone"]].map(([id, label]) => <button key={id} type="button" className={view === id ? "is-active" : undefined} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
              </div>
            </div>
            <StorePreview on={on} phone={view === "phone"} />
            <p className="et-frame-note">A sketch of your store with the tools that are on. Your theme’s own look is kept.</p>
          </section>
        </div>
      </div>
    </s-page>
  );
}

// A simple drawn store page that shows which tools are on.
function StorePreview({ on, phone }) {
  const panel = on.floatingLauncher && on.wishlistDrawer;
  return (
    <div className={`xp-store${phone ? " is-phone" : ""}`} aria-hidden="true">
      <div className="xp-store-bar"><span /><span /><span /></div>
      <div className="xp-store-page">
        <div className="xp-store-head"><b>YOUR STORE</b><i>♡ 2</i></div>
        <div className="xp-product">
          <div className="xp-product-img" />
          <div className="xp-product-info"><b>Silk slip dress</b><i>$240.00</i><span className="xp-btn">Add to cart</span><span className="xp-btn xp-btn--line">♡ Add to wishlist</span></div>
        </div>
        {phone && on.stickyMobile && <div className="xp-sticky">♡ Add to wishlist</div>}
        {on.guestCaptureEnabled && <div className="xp-guest"><b>Keep your wishlist</b><i>Get updates by email or sign in.</i></div>}
        {on.floatingLauncher && <div className="xp-launcher">♡ Wishlist</div>}
        {panel && (
          <div className="xp-panel">
            <b>Your wishlist</b>
            <div className="xp-panel-item"><span /><i>Silk slip dress</i></div>
            <div className="xp-panel-item"><span /><i>Gold ring</i></div>
            {on.recommendationsEnabled && <><b className="xp-panel-sub">You may also like</b><div className="xp-panel-recs"><span /><span /><span /></div></>}
          </div>
        )}
      </div>
    </div>
  );
}
StorePreview.propTypes = { on: PropTypes.object.isRequired, phone: PropTypes.bool };
