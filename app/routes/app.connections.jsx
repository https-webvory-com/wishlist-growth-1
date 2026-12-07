import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import { useState } from "react";
import { randomBytes } from "node:crypto";
import db from "../db.server";
import { authenticate } from "../shopify.server";
import { credentialVaultReady, sealCredential } from "../utils/credential-vault.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import styles from "../styles/analytics.css?url";
import { formatCount } from "../components/ReportKit";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const row = await db.settings.findUnique({ where: { shop: session.shop }, select: { headlessEnabled: true, headlessKeyEncrypted: true, posEnabled: true, posUserIds: true } });
  return { shop: session.shop, headlessEnabled: row?.headlessEnabled || false, headlessConnected: Boolean(row?.headlessKeyEncrypted), posEnabled: row?.posEnabled || false, posUsers: Array.isArray(row?.posUserIds) ? row.posUserIds.join(", ") : "", vaultReady: credentialVaultReady() };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request), form = await request.formData(), intent = form.get("intent");
  let values, secret;
  if (intent === "headless") {
    const enabled = form.get("enabled") === "on", rotate = form.get("rotate") === "on";
    if ((rotate || enabled) && !credentialVaultReady()) return { error: "Configure server credential encryption before enabling access or generating a key." };
    const current = await db.settings.findUnique({ where: { shop: session.shop }, select: { headlessKeyEncrypted: true } });
    if (enabled && !rotate && !current?.headlessKeyEncrypted) return { error: "Generate a server key before enabling Hydrogen access." };
    secret = rotate ? randomBytes(32).toString("base64url") : null;
    values = { headlessEnabled: enabled, ...(secret ? { headlessKeyEncrypted: sealCredential(secret, session.shop, "headless") } : {}) };
  } else if (intent === "pos") {
    const users = [...new Set(String(form.get("users") || "").split(/[\s,]+/).filter(Boolean))];
    if (users.length > 100 || users.some(id => !/^[1-9]\d{0,31}$/.test(id)) || form.get("enabled") === "on" && !users.length) return { error: "Enter up to 100 numeric authenticated POS user IDs before enabling access." };
    values = { posEnabled: form.get("enabled") === "on", posUserIds: users };
  } else throw new Response("Invalid action", { status: 400 });
  await withWishlistLock(session.shop, async tx => {
    await tx.settings.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...values }, update: values });
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: `connection_${intent}_updated`, target: "connections", details: { enabled: intent === "pos" ? values.posEnabled : values.headlessEnabled, rotated: Boolean(secret) } } });
  });
  return { success: true, ...(secret ? { serverKey: secret } : {}) };
}
export default function Connections() {
  const value = useLoaderData(), result = useActionData();
  const navigation = useNavigation(); const busy = navigation.state !== "idle";
  const [tab, setTab] = useState("pos");
  const [posOn, setPosOn] = useState(Boolean(value.posEnabled));
  const [headlessOn, setHeadlessOn] = useState(Boolean(value.headlessEnabled));
  const [users, setUsers] = useState(value.posUsers || "");
  const [copied, setCopied] = useState(false);
  const ids = [...new Set(users.split(/[\s,]+/).filter(Boolean))];
  const badIds = ids.filter(id => !/^[1-9]\d{0,31}$/.test(id));
  const cards = [
    ["pos", "🛍", "Shopify POS", "Staff see and edit a customer's wishlist at the counter.", value.posEnabled, value.posEnabled ? `On · ${formatCount(ids.length)} approved ${ids.length === 1 ? "user" : "users"}` : "Off"],
    ["headless", "⚡", "Hydrogen / headless", "A custom storefront server reads and saves wishlists.", value.headlessEnabled, value.headlessEnabled ? "On · server key saved" : value.headlessConnected ? "Off · server key saved" : "Off"],
  ];
  async function copyKey() {
    try { await navigator.clipboard.writeText(result.serverKey); setCopied(true); } catch { setCopied(false); }
  }
  return (
    <s-page inlineSize="large" heading="POS & Hydrogen">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">POS &amp; Hydrogen</h1>
          <p className="dashboard-subtitle">Use wishlists outside your online store: at your shop counter with Shopify POS, or on a custom Hydrogen storefront. Most stores don&apos;t need this.</p>
        </div></div>
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        {result?.success && <s-banner tone="success">Connection settings saved.</s-banner>}
        {result?.serverKey && (
          <section className="table-card rp-card cn-key">
            <div className="card-title-bar"><div><h2 className="panel-title">New server key</h2><p className="rp-sub">This key is shown only in this save response. Store it in your Hydrogen server secret storage. It grants trusted server access to customers in this shop; never put it in browser code, logs, URLs or a public repository.</p></div></div>
            <label className="report-filter-label" htmlFor="generated-server-key">Server key</label>
            <div className="st-key"><input className="report-input" id="generated-server-key" value={result.serverKey} readOnly type="password" autoComplete="off" /><button type="button" className="report-btn" onClick={copyKey}>{copied ? "Copied" : "Copy key"}</button></div>
          </section>
        )}

        <div className="cn-tabs" role="tablist" aria-label="Connection">
          {cards.map(([id, icon, title, text, on, status]) => (
            <button key={id} type="button" role="tab" id={`cn-tab-${id}`} aria-controls={`cn-panel-${id}`} aria-selected={tab === id} className={`cn-tab${tab === id ? " is-active" : ""}`} onClick={() => setTab(id)}>
              <span className="xp-icon" aria-hidden="true">{icon}</span>
              <span className="xp-text"><strong>{title}</strong><small>{text}</small></span>
              <span className={`st-chip${on ? " is-ok" : ""}`}>{status}</span>
            </button>
          ))}
        </div>

        <section className="table-card rp-card" role="tabpanel" id="cn-panel-pos" aria-labelledby="cn-tab-pos" hidden={tab !== "pos"}>
          <div className="card-title-bar"><div><h2 className="panel-title">Shopify POS</h2><p className="rp-sub">Only approved authenticated POS users can read or change a selected customer&apos;s wishlist. This permission belongs to the authenticated POS account, not the staff member currently using a PIN.</p></div></div>
          <ol className="ap-steps cn-steps">
            <li><span className="et-step">1</span><div><strong>Add the app to POS</strong><small>Install Shopify POS on the device. The Wishlist action shows on a customer&apos;s details screen.</small></div></li>
            <li><span className="et-step">2</span><div><strong>Add POS user IDs</strong><small>Find them in Shopify admin → Settings → Users. Paste them below.</small></div></li>
            <li><span className="et-step">3</span><div><strong>Turn on and test</strong><small>Save, then open a customer in POS, tap the wishlist action and check it.</small></div></li>
          </ol>
          <Form method="post" className="tm-form">
            <input type="hidden" name="intent" value="pos" />
            <div className="report-field">
              <label className="report-filter-label" htmlFor="pos-users">Approved POS user IDs (comma-separated)</label>
              <textarea className="report-input cn-users" id="pos-users" name="users" value={users} onChange={event => setUsers(event.target.value)} maxLength={3300} placeholder="12345, 67890" />
              {ids.length > 0 && <div className="ag-tags cn-ids">{ids.slice(0, 20).map(id => <span key={id} className={`st-chip${badIds.includes(id) ? " is-bad" : ""}`}>{id}</span>)}{ids.length > 20 && <span className="st-chip">+{ids.length - 20} more</span>}</div>}
              {badIds.length > 0 && <small className="cn-error">Only numbers are allowed. Check the red IDs.</small>}
            </div>
            <label className={`xp-feature${posOn ? " is-on" : ""}`} htmlFor="pos-enabled">
              <span className="xp-icon" aria-hidden="true">✓</span>
              <span className="xp-text"><strong>Enable approved POS user access</strong><small>{ids.length ? `${formatCount(ids.length)} ${ids.length === 1 ? "user" : "users"} will have access.` : "Add at least one user ID first."}</small></span>
              <span className="xp-switch"><input type="checkbox" role="switch" id="pos-enabled" name="enabled" checked={posOn} onChange={event => setPosOn(event.target.checked)} /><span aria-hidden="true" /></span>
            </label>
            <div><button type="submit" className="report-btn report-btn--primary" disabled={busy || badIds.length > 0 || (posOn && !ids.length)}>{busy ? "Saving…" : "Save POS access"}</button></div>
          </Form>
        </section>

        <section className="table-card rp-card" role="tabpanel" id="cn-panel-headless" aria-labelledby="cn-tab-headless" hidden={tab !== "headless"}>
          <div className="card-title-bar"><div><h2 className="panel-title">Hydrogen / headless</h2><p className="rp-sub">For developers. Your Hydrogen server talks to the app with a secret server key.</p></div></div>
          <div className="ag-tags cn-facts">
            <span className="st-chip">Shop: {value.shop}</span>
            <span className={`st-chip${value.headlessConnected ? " is-ok" : ""}`}>{value.headlessConnected ? "A server key is saved" : "No server key is saved"}</span>
            <span className={`st-chip${value.vaultReady ? " is-ok" : " is-bad"}`}>{value.vaultReady ? "Credential encryption is configured" : "Credential encryption not configured"}</span>
          </div>
          {!value.vaultReady && <p className="rp-muted">Configure credential encryption on the app server before generating a key.</p>}
          <Form method="post" className="tm-form">
            <input type="hidden" name="intent" value="headless" />
            <label className={`xp-feature${headlessOn ? " is-on" : ""}`} htmlFor="headless-enabled">
              <span className="xp-icon" aria-hidden="true">🔑</span>
              <span className="xp-text"><strong>Enable trusted server wishlist access</strong><small>{value.headlessConnected ? "Your server can read and save wishlists with its key." : "Generate a server key below at the same time."}</small></span>
              <span className="xp-switch"><input type="checkbox" role="switch" id="headless-enabled" name="enabled" checked={headlessOn} onChange={event => setHeadlessOn(event.target.checked)} /><span aria-hidden="true" /></span>
            </label>
            <label className="rm-check" htmlFor="headless-rotate"><input id="headless-rotate" type="checkbox" name="rotate" /> Generate or rotate the server key (previous key stops working)</label>
            <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>{busy ? "Saving…" : "Save headless connection"}</button></div>
          </Form>
          <details className="st-help">
            <summary>How the connection is secured</summary>
            <p>Your server must derive customer identity from a verified Shopify customer-account session and manage a private guest-session cookie. Requests use an HMAC signature, one-minute timestamp and single-use nonce. Never let browser input choose the signed customer identity.</p>
            <p>Use the supplied server adapter and setup guide in integrations/hydrogen. Country-specific prices and availability come from your Storefront API context.</p>
          </details>
        </section>
      </div>
    </s-page>
  );
}
