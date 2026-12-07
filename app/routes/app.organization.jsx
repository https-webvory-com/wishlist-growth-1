import { Form, Link, useActionData, useLoaderData } from "react-router";
import { useState } from "react";
import { randomUUID } from "node:crypto";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { loadWorkspace } from "../utils/workspace.server";
import { campaignStores, createWorkspaceCampaigns } from "../utils/workspace-campaigns.server";
import { CAMPAIGN_PROVIDERS } from "../utils/campaigns";
import styles from "../styles/analytics.css?url";
import { EmptyState } from "../components/EmptyState.js";
import { Notes, formatCount } from "../components/ReportKit";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) { const context = await authenticate.admin(request); const [stores, writable] = await Promise.all([loadWorkspace(db, context), campaignStores(db, context)]); return { stores, writable, operationId: randomUUID() }; }
export async function action({ request }) { const context = await authenticate.admin(request); const form = await request.formData(); return { results: await createWorkspaceCampaigns(db, context, form), operationId: String(form.get("operationId") || "") }; }
// Stores (/app/organization): every store this staff member can report on, side by side,
// and optional campaign links created in several stores at once.
const storeName = shop => shop.replace(/\.myshopify\.com$/, "");
const pct = (part, whole) => whole ? `${Math.round(part / whole * 1000) / 10}%` : "—";
// "12450" USD -> "USD 12,450"; amounts stay per currency.
const money = ({ currency, amount }) => { const value = Number(amount); return `${currency} ${Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: 2 }) : amount}`; };
const rate = row => row.adds ? row.purchases / row.adds : 0;
// Sortable columns of the store list.
const COLUMNS = [
  ["name", "Store", row => row.shop],
  ["wishlists", "Wishlists", row => Number(row.wishlists) || 0],
  ["adds", "Saved", row => Number(row.adds) || 0],
  ["purchases", "Bought", row => Number(row.purchases) || 0],
  ["rate", "Buy rate", rate],
];

export default function Organization() {
  const { stores = [], writable = [], operationId } = useLoaderData(); const outcome = useActionData();
  const total = key => stores.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
  const adds = total("adds"), purchases = total("purchases");
  const [sort, setSort] = useState({ key: "adds", desc: true });
  const sortBy = key => setSort(current => ({ key, desc: current.key === key ? !current.desc : key !== "name" }));
  const value = COLUMNS.find(column => column[0] === sort.key)[2];
  const sorted = [...stores].sort((a, b) => { const x = value(a), y = value(b); const order = x < y ? -1 : x > y ? 1 : 0; return sort.desc ? -order : order; });
  const most = key => Math.max(1, ...stores.map(row => Number(row[key]) || 0));
  const bar = (row, key) => <span className="ws-bar" aria-hidden="true"><i style={{ width: `${Math.round((Number(row[key]) || 0) / most(key) * 100)}%` }} /></span>;
  return (
    <s-page inlineSize="large" heading="Stores">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Your stores</h1>
          <p className="dashboard-subtitle">Compare wishlist results across all the stores you manage, in one place.</p>
        </div></div>

        <div className="ws-kpis">
          {[
            ["▦", stores.length > 1 ? "Stores" : "Store", formatCount(stores.length), "is-indigo"],
            ["♡", "Wishlists", formatCount(total("wishlists")), "is-pink"],
            ["★", "Products saved", formatCount(adds), "is-amber"],
            ["✓", "Bought after saving", formatCount(purchases), "is-green"],
            ["%", "Buy rate", pct(purchases, adds), "is-sky"],
          ].map(([icon, label, number, tone]) => (
            <div key={label} className={`ws-kpi ${tone}`}><span className="ws-kpi-icon" aria-hidden="true">{icon}</span><div><strong>{number}</strong><span>{label}</span></div></div>
          ))}
        </div>

        <section className="table-card rp-card">
          <div className="card-title-bar"><div><h2 className="panel-title">{stores.length === 1 ? "Your store" : "Compare stores"}</h2><p className="rp-sub">All time.{stores.length > 1 ? " Click a column to sort." : ""} Buy rate = products bought after saving ÷ products saved.</p></div></div>
          {stores.length > 0 ? (
            <div className="ws-table" role="table" aria-label="Stores">
              <div className="ws-row ws-row--head" role="row">
                {COLUMNS.map(([key, label]) => (
                  <span key={key} role="columnheader" aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}>
                    <button type="button" className={`ws-sort${sort.key === key ? " is-active" : ""}`} onClick={() => sortBy(key)}>{label}<i aria-hidden="true">{sort.key === key ? (sort.desc ? "↓" : "↑") : "↕"}</i></button>
                  </span>
                ))}
                <span role="columnheader">Paid for saved products</span>
              </div>
              {sorted.map((row, index) => (
                <div className="ws-row" role="row" key={row.shop}>
                  <span role="cell" className="ws-name"><span className={`ws-avatar ws-avatar--${index % 5}`} aria-hidden="true">{storeName(row.shop).slice(0, 1).toUpperCase()}</span><span><strong>{storeName(row.shop)}</strong><small>{row.shop}</small></span></span>
                  <span role="cell" data-label="Wishlists">{formatCount(row.wishlists)}</span>
                  <span role="cell" data-label="Saved" className="ws-num">{formatCount(row.adds)}{stores.length > 1 && bar(row, "adds")}</span>
                  <span role="cell" data-label="Bought" className="ws-num">{formatCount(row.purchases)}{stores.length > 1 && bar(row, "purchases")}</span>
                  <span role="cell" data-label="Buy rate" className="ws-num"><b className="ws-rate">{pct(row.purchases, row.adds)}</b><span className="ws-bar ws-bar--rate" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round(rate(row) * 100))}%` }} /></span></span>
                  <span role="cell" data-label="Paid" className="ws-paid">{row.paid?.length ? row.paid.map(item => <span key={item.currency}>{money(item)}</span>) : <small>No paid orders yet</small>}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState icon="folder" title="No linked stores available" description="Open this app inside each Shopify store with a reporting role to view it in your portfolio." />}
          <AddStoreCard />
        </section>

        {writable.length > 0 && (
          <details className="table-card rp-card xp-advanced" open={Boolean(outcome?.results)}>
            <summary><span><strong>Campaign link in several stores</strong><small>Create the same tracking link in up to 10 stores at once.</small></span></summary>
            <Form method="post" className="ws-campaign">
              <input type="hidden" name="operationId" value={outcome?.operationId || operationId} />
              <div className="bp-grid">
                <div className="report-field"><label className="report-filter-label" htmlFor="workspace-campaign-name">Campaign name</label><input className="report-input" id="workspace-campaign-name" name="name" maxLength={80} required placeholder="Summer sale" /></div>
                <div className="report-field"><label className="report-filter-label" htmlFor="workspace-campaign-provider">Source</label><select className="report-input" id="workspace-campaign-provider" name="provider">{CAMPAIGN_PROVIDERS.map(provider => <option key={provider} value={provider}>{provider}</option>)}</select></div>
              </div>
              <fieldset className="ws-pick"><legend className="report-filter-label">Stores</legend>
                {writable.map(shop => <label key={shop} className="rm-check"><input type="checkbox" name="shops" value={shop} /> {storeName(shop)}</label>)}
              </fieldset>
              <div><button type="submit" className="report-btn report-btn--primary">Create registered links</button></div>
              <p className="rp-muted">This only creates tracking links. It does not publish an ad, send email or spend money. A failed store can be retried without making duplicates.</p>
            </Form>
            {outcome?.results && (
              <ul className="ws-results">
                {outcome.results.map(row => <li key={row.shop}><strong>{storeName(row.shop)}</strong>{row.status === "failed" ? <span className="is-bad">Failed or access expired. Open the app in that store, then try again.</span> : <a href={row.url} target="_blank" rel="noreferrer">Open tracking link ↗</a>}</li>)}
              </ul>
            )}
            <p><Link to="/app/organization">Start another campaign</Link></p>
          </details>
        )}

        <Notes summary="Why is a store missing?">
          <p>A store shows here only after you open this app inside that store with a reporting role. Access is checked each time and expires after a few minutes; being in the same organization never gives access to another store. Figures are lifetime counts, and each currency stays separate.</p>
          <p>Agencies and resellers can keep client notes in <Link to="/app/agency">Client records</Link>.</p>
        </Notes>
      </div>
    </s-page>
  );
}

// How another store joins this page; shown under the list.
function AddStoreCard() {
  return (
    <div className="ws-add">
      <strong><span aria-hidden="true">+</span> Add another store</strong>
      <ol>
        <li>Install Wishlist Growth in the other store.</li>
        <li>Give yourself the Owner, Admin, Marketing or Analyst role there.</li>
        <li>Open the app in that store once. It then shows here.</li>
      </ol>
    </div>
  );
}
