import {
  useActionData,
  useLoaderData,
  useNavigation,
  useSubmit,
  Form,
  Link,
} from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { useEffect, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import styles from "../styles/analytics.css?url";
import { requireAlertAccess, checkPlanLimit } from "../utils/planLimit.server";
import { browserSettings } from "../utils/browser-settings.server";
import { sealSecrets } from "../utils/settings-secrets.server";

export const links = () => [{ rel: "stylesheet", href: styles }];

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const [settings, plan] = await Promise.all([
    db.settings.findUnique({ where: { shop } }),
    db.plan.findUnique({ where: { shop } }),
  ]);

  // Calculate Limit Status
  let limitStatus = null;
  if (plan) {
    limitStatus = await checkPlanLimit(shop);
  }

  const activePlanName = limitStatus?.planName || plan?.planName || "Free";
  const isFreePlan = activePlanName === "Free";

  return {
    ...browserSettings(settings || { shop }),
    currentPlan: activePlanName,
    isFreePlan,
    limitStatus,
  };
};


export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  await requireAlertAccess(session.shop);
  const formData = await request.formData();
  const data = Object.fromEntries(formData);
  const privateKey = String(data.klaviyoPrivateKey || "").trim();
  if (privateKey.length > 512 || /[\r\n]/.test(privateKey)) return { error: "Enter a valid Klaviyo private key." };
  const clear = formData.get("clearKlaviyoKey") === "on";
  if (clear && privateKey) return { error: "Choose either a replacement key or disconnect, then save." };
  const secretUpdate = clear ? { klaviyoPrivateKey: null } : privateKey ? sealSecrets(session.shop, { klaviyoPrivateKey: privateKey }) : {};

  const updatedSettings = await db.settings.upsert({
    where: { shop: session.shop },
    update: {
      klaviyoPublicId: data.klaviyoPublicId,
      ...secretUpdate,
      priceDropAlerts: data.priceDropAlerts === "true",
      restockAlerts: data.restockAlerts === "true",
      shopifyFlowEnabled: data.shopifyFlowEnabled === "true",
    },
    create: {
      shop: session.shop,
      klaviyoPublicId: data.klaviyoPublicId,
      ...secretUpdate,
      priceDropAlerts: data.priceDropAlerts === "true",
      restockAlerts: data.restockAlerts === "true",
      shopifyFlowEnabled: data.shopifyFlowEnabled === "true",
    },
  });

  return { success: true, settings: browserSettings(updatedSettings) };
};

// The two alert switches and the two services that send them. Alerts go out through
// Shopify Flow and/or Klaviyo (webhooks.products_update.jsx).
const ALERTS = [
  { name: "priceDropAlerts", aria: "Enable price drop notifications", icon: "↓", title: "Price drop", text: "When saved products get cheaper. One email an hour after the first drop, at most once a day, with up to 6 products.", template: "price_drop" },
  { name: "restockAlerts", aria: "Enable back-in-stock notifications", icon: "↺", title: "Stock alerts", text: "When a saved product is back in stock, running low or sold out.", template: "back_in_stock" },
];

export default function Settings() {
  const { isFreePlan, limitStatus, ...settings } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const submit = useSubmit();
  const shopify = useAppBridge();
  const [on, setOn] = useState(() => ({ priceDropAlerts: Boolean(settings.priceDropAlerts), restockAlerts: Boolean(settings.restockAlerts), shopifyFlowEnabled: Boolean(settings.shopifyFlowEnabled) }));
  const [showKey, setShowKey] = useState(false);
  const busy = navigation.state !== "idle";
  // Over the monthly save limit, alerts keep running and stay editable; only Free is locked.
  const locked = isFreePlan;
  const klaviyo = Boolean(settings.klaviyoConnected);
  const alertsOn = on.priceDropAlerts || on.restockAlerts;
  const services = [on.shopifyFlowEnabled && "Shopify Flow", klaviyo && "Klaviyo"].filter(Boolean);
  const status = !alertsOn ? ["", "Product alerts are off", "Turn on an alert below to tell shoppers when a saved product changes."]
    : services.length ? ["is-on", "Product alerts are on", `Sent through ${services.join(" and ")}.`]
    : ["is-warn", "Alerts are on, but nothing sends them", "Turn on Shopify Flow or connect Klaviyo below."];

  useEffect(() => {
    if (actionData?.success) shopify.toast.show("Saved");
  }, [actionData, shopify]);

  // A switch saves at once; the whole form is sent so the other values stay.
  function toggle(event) {
    const { name, checked } = event.target;
    setOn(current => ({ ...current, [name]: checked }));
    submit(event.currentTarget.form, { method: "post" });
  }
  const sw = (name, aria, id = name) => (
    <span className="xp-switch">
      <input type="checkbox" role="switch" id={id} name={name} value="true" aria-label={aria} checked={on[name]} disabled={busy} onChange={toggle} />
      <span aria-hidden="true" />
    </span>
  );

  return (
    <s-page inlineSize="large" heading="Alerts & integrations">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Alerts &amp; integrations</h1>
          <p className="dashboard-subtitle">When a saved product drops in price or comes back in stock, the app can tell the shopper. Choose the alerts and the service that sends them.</p>
        </div></div>
        {actionData?.error && <s-banner tone="critical">{actionData.error}</s-banner>}
        {(locked || limitStatus?.isExceeded) && (
          <section className="table-card rp-card st-lock">
            <div><strong>{locked ? "Alerts and integrations are on paid plans" : "Monthly save limit reached"}</strong><small>{locked ? "Upgrade to send price drop and stock alerts through Shopify Flow or Klaviyo." : "New saves are paused until next month or an upgrade. Alerts and reminders to shoppers who already saved products keep running."}</small></div>
            <Link className="report-btn report-btn--primary" to="/app/pricing">See plans</Link>
          </section>
        )}
        <section className={`table-card rp-card bp-status ${status[0]}`}><span className="bp-dot" aria-hidden="true" /><div><strong>{status[1]}</strong><small>{status[2]}</small></div></section>

        <Form method="post" className="st-form">
          <fieldset disabled={locked} className="st-fieldset">
            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Alerts</h2><p className="rp-sub">Sent only to signed-in shoppers who saved the product and are subscribed to email marketing. Switches save by themselves.</p></div></div>
              <div className="xp-list">
                {ALERTS.map(item => (
                  <label key={item.name} className={`xp-feature${on[item.name] ? " is-on" : ""}`} htmlFor={item.name}>
                    <span className="xp-icon" aria-hidden="true">{item.icon}</span>
                    <span className="xp-text"><strong>{item.title}</strong><small>{item.text} <Link to={`/app/template_customize?template=${item.template}`}>Email design →</Link></small></span>
                    {sw(item.name, item.aria)}
                  </label>
                ))}
              </div>
            </section>

            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Where alerts are sent</h2><p className="rp-sub">Use one or both. Most stores use Shopify Flow with Shopify Email.</p></div></div>
              <div className="xp-list">
                <label className={`xp-feature${on.shopifyFlowEnabled ? " is-on" : ""}`} htmlFor="shopifyFlowEnabled">
                  <span className="xp-icon" aria-hidden="true">⇄</span>
                  <span className="xp-text"><strong>Shopify Flow <span className="st-chip">Free</span></strong><small>Sends wishlist events to Shopify Flow, where a workflow emails the shopper with Shopify Email. Reminders and scheduled reports use it too.</small></span>
                  {sw("shopifyFlowEnabled", "Enable Shopify Flow triggers")}
                </label>
                <div className={`st-klaviyo${klaviyo ? " is-on" : ""}`}>
                  <div className="st-klaviyo-head">
                    <span className="xp-icon" aria-hidden="true">K</span>
                    <span className="xp-text"><strong>Klaviyo <span className={`st-chip${klaviyo ? " is-ok" : ""}`}>{klaviyo ? "Connected" : "Not connected"}</span></strong><small>Sends alert events to your Klaviyo flows. Your Klaviyo reminder flows use this key too.</small></span>
                  </div>
                  <div className="bp-grid st-klaviyo-fields">
                    <div className="report-field"><label className="report-filter-label" htmlFor="klaviyoPublicId">Public API key (Site ID)</label><input className="report-input" id="klaviyoPublicId" name="klaviyoPublicId" defaultValue={settings.klaviyoPublicId || ""} autoComplete="off" placeholder="AbC123" /></div>
                    <div className="report-field"><label className="report-filter-label" htmlFor="klaviyoPrivateKey">Private API key</label>
                      <div className="st-key"><input className="report-input" id="klaviyoPrivateKey" name="klaviyoPrivateKey" type={showKey ? "text" : "password"} autoComplete="new-password" placeholder={klaviyo ? "Saved - leave blank to keep" : "pk_…"} /><button type="button" className="et-link-btn" onClick={() => setShowKey(value => !value)}>{showKey ? "Hide" : "Show"}</button></div>
                    </div>
                    {klaviyo && <label className="rm-check bp-wide" htmlFor="clearKlaviyoKey"><input id="clearKlaviyoKey" type="checkbox" name="clearKlaviyoKey" /> Disconnect Klaviyo (removes the saved private key)</label>}
                  </div>
                  <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>{busy ? "Saving…" : "Save Klaviyo"}</button></div>
                  <details className="st-help">
                    <summary>How to set up Klaviyo</summary>
                    <ol>
                      <li>In Klaviyo, open <b>Settings → API keys</b>.</li>
                      <li>Copy the <b>Public API key (Site ID)</b> into the first box.</li>
                      <li>Click <b>Create private API key</b> with full access, copy it into the second box and save.</li>
                      <li>Build flows triggered by these metrics: <b>Wishlist Price Drop</b>, <b>Wishlist Back in Stock</b>, <b>Wishlist Low Stock</b>, <b>Wishlist Out of Stock</b>.</li>
                    </ol>
                    <a href="https://help.klaviyo.com" target="_blank" rel="noreferrer">Klaviyo help ↗</a>
                  </details>
                </div>
              </div>
            </section>
          </fieldset>
        </Form>
      </div>
    </s-page>
  );
}
