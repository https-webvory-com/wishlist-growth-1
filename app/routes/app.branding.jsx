import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import { useState } from "react";
import { randomBytes } from "node:crypto";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { validateBranding, verifyPortalDomain, cnameTarget } from "../utils/branding.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import styles from "../styles/analytics.css?url";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  return { portal: await db.brandPortal.findUnique({ where: { shop: session.shop } }), target: cnameTarget() };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request), form = await request.formData();
  if (form.get("intent") === "verify") {
    const row = await db.brandPortal.findUnique({ where: { shop: session.shop } });
    if (!row || !await verifyPortalDomain(row)) return { error: "The ownership TXT and platform CNAME records did not both match. Check DNS and try again." };
    const changed = await db.brandPortal.updateMany({ where: { id: row.id, shop: session.shop, domain: row.domain, challenge: row.challenge }, data: { verifiedUntil: new Date(Date.now() + 7 * 86400000) } });
    return changed.count ? { success: true } : { error: "Domain settings changed. Verify the new records." };
  }
  if (form.get("intent") !== "save") throw new Response("Invalid action", { status: 400 });
  const values = validateBranding(form);
  if (values.domain && values.domain === cnameTarget()) return { error: "Use your own subdomain, not the platform hostname." };
  await withWishlistLock(session.shop, async tx => {
    const existing = await tx.brandPortal.findUnique({ where: { shop: session.shop } });
    const changed = existing?.domain !== values.domain, proof = changed || !existing ? { challenge: randomBytes(24).toString("hex"), verifiedUntil: null } : {};
    await tx.brandPortal.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...values, ...proof }, update: { ...values, ...proof } });
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: "brand_portal_saved", target: "branding", details: { enabled: values.enabled, domainChanged: changed } } });
  }); return { success: true };
}
// Branded shared lists: three steps (brand, domain, turn on) with a live sketch of the
// public shared-list header. Opened from Wishlist features; not in the menu.
export default function Branding() {
  const { portal, target } = useLoaderData(), result = useActionData(), navigation = useNavigation();
  const [brand, setBrand] = useState({ name: portal?.name || "Wishlist", logoUrl: portal?.logoUrl || "", accent: portal?.accent || "#5c6ac4" });
  const busy = navigation.state !== "idle";
  const verified = Boolean(portal?.verifiedUntil && new Date(portal.verifiedUntil) > new Date());
  const live = Boolean(portal?.enabled && verified);
  const status = live ? ["is-on", "Branded sharing is live", `Shared lists open on ${portal.domain} with your brand.`]
    : !portal?.domain ? ["", "Not set up yet", "Add your brand and a domain, then turn it on."]
    : !verified ? ["is-warn", "Waiting for your domain", "Add the two DNS records on the right, then click Verify."]
    : ["", "Ready, but turned off", "Your domain is verified. Turn on branded sharing to use it."];
  const change = event => setBrand(current => ({ ...current, [event.target.name]: event.target.value }));
  return (
    <s-page inlineSize="large" heading="Branded shared lists">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Branded shared lists</h1>
          <p className="dashboard-subtitle">When shoppers share a wishlist, the public page can show your logo and colour on your own domain. Private wishlists, Shopify Admin and checkout are not changed.</p>
        </div></div>
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        {result?.success && <s-banner tone="success">Branding settings saved.</s-banner>}
        <section className={`table-card rp-card bp-status ${status[0]}`}><span className="bp-dot" aria-hidden="true" /><div><strong>{status[1]}</strong><small>{status[2]}</small></div></section>

        <div className="bp-layout">
          <Form method="post" className="table-card rp-card bp-form">
            <input type="hidden" name="intent" value="save" />
            <h2 className="panel-title"><span className="et-step">1</span>Your brand</h2>
            <div className="bp-grid">
              <div className="report-field"><label className="report-filter-label" htmlFor="brand-name">Brand name</label><input className="report-input" id="brand-name" name="name" value={brand.name} onChange={change} maxLength={80} /></div>
              <div className="report-field bp-color"><label className="report-filter-label" htmlFor="brand-accent">Brand colour</label><input id="brand-accent" name="accent" type="color" value={brand.accent} onChange={change} /></div>
              <div className="report-field bp-wide"><label className="report-filter-label" htmlFor="brand-logoUrl">Logo link (https, optional)</label><input className="report-input" id="brand-logoUrl" name="logoUrl" value={brand.logoUrl} onChange={change} maxLength={2048} placeholder="https://cdn.shopify.com/s/files/…/logo.png" /></div>
            </div>
            <h2 className="panel-title"><span className="et-step">2</span>Your domain</h2>
            <div className="report-field"><label className="report-filter-label" htmlFor="brand-domain">Sharing domain (a subdomain works best)</label><input className="report-input" id="brand-domain" name="domain" defaultValue={portal?.domain || ""} maxLength={253} placeholder="wishlist.yourstore.com" /></div>
            <p className="rp-muted">After saving, add the DNS records shown on the right. Changing the domain needs a new check.</p>
            <h2 className="panel-title"><span className="et-step">3</span>Turn it on</h2>
            <label className="rm-toggle" htmlFor="brand-enabled"><input id="brand-enabled" type="checkbox" name="enabled" defaultChecked={portal?.enabled || false} /><strong>Use branded sharing</strong><small>Only works once the domain is verified.</small></label>
            <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>Save</button></div>
          </Form>

          <div className="bp-side">
            <section className="table-card rp-card" aria-label="Preview">
              <p className="et-preview-label">Preview</p>
              <div className="bp-preview" aria-hidden="true">
                <div className="bp-preview-bar">{portal?.domain || "wishlist.yourstore.com"}</div>
                <div className="bp-preview-head" style={{ borderTopColor: brand.accent }}>
                  {/^https:\/\//.test(brand.logoUrl) ? <img src={brand.logoUrl} alt="" /> : <b style={{ color: brand.accent }}>{brand.name || "Wishlist"}</b>}
                  <i>Shared wishlist</i>
                </div>
                <div className="bp-preview-items"><span /><span /><span /></div>
                <span className="bp-preview-btn" style={{ background: brand.accent }}>View product</span>
              </div>
            </section>
            <section className="table-card rp-card">
              <h2 className="panel-title">DNS records</h2>
              {portal?.domain ? <>
                <p className="rp-sub">Add these at your domain provider, then verify. A check lasts 7 days; verify again to renew.</p>
                <dl className="bp-dns">
                  <div><dt>CNAME</dt><dd><code>{portal.domain}</code> → <code>{target || "not configured by the app operator"}</code></dd></div>
                  <div><dt>TXT</dt><dd><code>_wishlist-growth.{portal.domain}</code> = <code>wishlist-growth={portal.challenge}</code></dd></div>
                </dl>
                <p className="rp-muted">{verified ? `Verified until ${new Date(portal.verifiedUntil).toLocaleDateString()}.` : "Not verified yet."}</p>
                <Form method="post"><input type="hidden" name="intent" value="verify" /><button type="submit" className="report-btn" disabled={busy}>Verify DNS records</button></Form>
              </> : <p className="rp-sub">Save a domain first; its records appear here.</p>}
              <p className="rp-muted">Private lists are never shown on a custom domain. Your hosting operator must configure routing and HTTPS certificates before this hostname can serve the app.</p>
            </section>
          </div>
        </div>
      </div>
    </s-page>
  );
}
