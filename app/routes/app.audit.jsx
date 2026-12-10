import { Form, Link, useLoaderData, useSubmit } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import styles from "../styles/analytics.css?url";
import { EmptyState } from "../components/EmptyState.js";
import { CustomSelect } from "../components/CustomSelect.js";
import { Notes, formatDay } from "../components/ReportKit";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request); const params = new URL(request.url).searchParams;
  const raw = params.get("page") || "1", action = params.get("action") || "";
  if (!/^\d{1,4}$/.test(raw) || Number(raw) < 1 || Number(raw) > 1000 || !/^[a-z_]{0,60}$/.test(action)) throw new Response("Invalid audit filters.", { status: 400 });
  const page = Number(raw); const entries = await db.auditEntry.findMany({ where: { shop: session.shop, ...(action ? { action } : {}) }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 50, take: 51 });
  return { entries: entries.slice(0, 50), page, action, hasNext: entries.length > 50 };
}
// Plain names for the recorded actions; anything else is shown from its code.
const ACTIONS = {
  team_role_saved: ["Team role saved", "👥"], team_member_removed: ["Team member removed", "👥"],
  data_policy_saved: ["Retention policy saved", "♻"], retention_applied: ["Old records deleted", "♻"],
  connection_pos_updated: ["POS access changed", "🛍"], connection_headless_updated: ["Hydrogen access changed", "⚡"],
  pos_wishlist_read: ["POS opened a wishlist", "🛍"], pos_wishlist_write: ["POS changed a wishlist", "🛍"],
  report_schedule_create: ["Report schedule created", "📅"], report_schedule_toggle: ["Report schedule turned on or off", "📅"], report_schedule_remove: ["Report schedule deleted", "📅"],
  agency_client_saved: ["Client record saved", "🗂"], brand_portal_saved: ["Branded list settings saved", "🎨"],
  campaign_create: ["Campaign link created", "🔗"], campaign_toggle: ["Campaign paused or resumed", "🔗"],
  workspace_campaign_created: ["Cross-store campaign links created", "🔗"], campaign_costs_reviewed: ["Campaign costs reviewed", "💰"],
  recovery_offer_created: ["Recovery offer created", "🎁"], recovery_offer_policy_saved: ["Recovery offer rules saved", "🎁"], recovery_offer_reserved: ["Recovery offer reserved", "🎁"],
  advertising_connection_saved: ["Ad account connected", "📣"], advertising_oauth_connected: ["Ad account connected", "📣"], ad_draft_created: ["Ad draft created", "📣"],
  meta_image_uploaded: ["Ad image uploaded", "📣"], meta_ad_published_paused: ["Ad published (paused)", "📣"], meta_campaign_pause: ["Ad campaign paused", "📣"], meta_campaign_refresh: ["Ad campaign refreshed", "📣"],
  export_attempt: ["Export requested", "⬇"], admin_request_attempt: ["Change submitted", "✎"], access_denied: ["Access denied", "⛔"],
};
const nameOf = action => ACTIONS[action]?.[0] || String(action || "").replace(/_/g, " ").replace(/^./, letter => letter.toUpperCase());
const iconOf = action => ACTIONS[action]?.[1] || "•";
const actorOf = actor => !actor ? "Unknown" : actor === "shop-admin" ? "Store admin" : /^\d+$/.test(actor) ? `Staff ${actor}` : actor;
const detailText = value => value === null || value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default function Audit() {
  const { entries, page, action, hasNext } = useLoaderData();
  const submit = useSubmit();
  const options = [{ value: "", label: "All actions" }, ...Object.keys(ACTIONS).map(value => ({ value, label: nameOf(value) }))];
  if (action && !ACTIONS[action]) options.push({ value: action, label: nameOf(action) });
  return (
    <s-page inlineSize="large" heading="Audit history">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Audit history</h1>
          <p className="dashboard-subtitle">Who changed what in the app, newest first. Use it to check a change or see who opened something.</p>
        </div></div>

        <section className="table-card rp-card">
          <div className="card-title-bar au-bar">
            <div><h2 className="panel-title">{action ? nameOf(action) : "All activity"}</h2><p className="rp-sub">{entries.length ? `Page ${page} · ${entries.length} ${entries.length === 1 ? "entry" : "entries"}` : `Page ${page}`}</p></div>
            <Form method="get" className="au-filter">
              <label className="report-filter-label" htmlFor="audit-action">Show</label>
              <CustomSelect id="audit-action" name="action" value={action} options={options} onChange={value => submit({ action: value }, { method: "get" })} />
              <noscript><button type="submit" className="report-btn">Filter</button></noscript>
            </Form>
          </div>
          {entries.length > 0 ? (
            <ol className="au-list">
              {entries.map(row => {
                const details = row.details && typeof row.details === "object" ? Object.entries(row.details) : [];
                return (
                  <li key={row.id} className={`au-item${row.action === "access_denied" ? " is-bad" : ""}`}>
                    <span className="au-icon" aria-hidden="true">{iconOf(row.action)}</span>
                    <div className="au-main">
                      <div className="au-top"><strong>{nameOf(row.action)}</strong><time dateTime={new Date(row.createdAt).toISOString()}>{formatDay(new Date(row.createdAt).toISOString(), true)}</time></div>
                      <small>By <b>{actorOf(row.actor)}</b>{row.target ? <> · on <code>{row.target}</code></> : null}</small>
                      {details.length > 0 && <div className="ag-tags au-details">{details.slice(0, 6).map(([key, value]) => <span key={key} className="st-chip">{key}: {detailText(value)}</span>)}</div>}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <EmptyState icon="shield" title="No audit records found" description={action ? "Nothing with this action yet. Choose All actions to see everything." : "Changes made in the app will be listed here."} />}
          {(page > 1 || hasNext) && (
            <nav className="au-pages" aria-label="Pages">
              {page > 1 ? <Link className="report-btn" to={`?page=${page - 1}&action=${encodeURIComponent(action)}`}>Previous</Link> : <span />}
              <span className="rp-muted">Page {page}</span>
              {hasNext ? <Link className="report-btn" to={`?page=${page + 1}&action=${encodeURIComponent(action)}`}>Next</Link> : <span />}
            </nav>
          )}
        </section>

        <Notes summary="What is recorded">
          <p>Request attempts and denials are recorded without request bodies, keys, or customer exports. An attempt does not prove an operation succeeded. Policy and role changes have separate completed records.</p>
          <p>Old entries are deleted only if you turn on cleanup in Data retention.</p>
        </Notes>
      </div>
    </s-page>
  );
}
