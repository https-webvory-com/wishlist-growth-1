import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { applyRetention, validatePolicy } from "../utils/retention.server";
import styles from "../styles/analytics.css?url";
import { formatCount } from "../components/ReportKit";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) { const { session } = await authenticate.admin(request); return { policy: await db.dataPolicy.findUnique({ where: { shop: session.shop } }) }; }
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request); const form = await request.formData();
  if (form.get("intent") === "apply") return { result: await applyRetention(session.shop) };
  if (form.get("intent") !== "save") throw new Response("Invalid action", { status: 400 });
  const policy = validatePolicy(form);
  await db.$transaction(async tx => {
    await tx.dataPolicy.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...policy }, update: policy });
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: "data_policy_saved", target: "data-policy", details: policy } });
  });
  return { success: true };
}
// Each period: form name, title, what it removes, what protects a record.
const PERIODS = [
  ["activityDays", "Shopper activity", "Old product views, removals and add-to-cart events.", "🕘"],
  ["guestDays", "Inactive guest wishlists", "Lists of shoppers who never logged in and stopped using them.", "👤"],
  ["auditDays", "Audit history", "Old entries in Settings → Audit history.", "🛡"],
];
const PRESETS = [[90, "3 months"], [180, "6 months"], [365, "1 year"], [730, "2 years"]];
const human = days => PRESETS.find(([value]) => value === Number(days))?.[1] || `${days} days`;

export default function Security() {
  const { policy } = useLoaderData(); const result = useActionData();
  const navigation = useNavigation(); const busy = navigation.state !== "idle";
  const [enabled, setEnabled] = useState(Boolean(policy?.enabled));
  const [days, setDays] = useState(() => Object.fromEntries(PERIODS.map(([name]) => [name, policy?.[name] || 365])));
  const saved = Boolean(policy?.enabled);
  const done = result?.result;
  return (
    <s-page inlineSize="large" heading="Data retention">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Data retention</h1>
          <p className="dashboard-subtitle">Choose how long old wishlist activity is kept. Anything older is deleted, so your data stays small and tidy.</p>
        </div></div>
        {result?.success && <s-banner tone="success">Retention policy saved.</s-banner>}
        <section className={`table-card rp-card bp-status ${saved ? "is-on" : ""}`}><span className="bp-dot" aria-hidden="true" /><div><strong>{saved ? "Automatic cleanup is on" : "Automatic cleanup is off"}</strong><small>{saved ? `Activity older than ${human(policy.activityDays)}, guest lists unused for ${human(policy.guestDays)} and audit entries older than ${human(policy.auditDays)} are deleted.` : "Nothing is deleted. Turn it on below if you want old records removed."}</small></div></section>

        {done && (
          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">{done.disabled ? "Cleanup did not run" : "Cleanup finished"}</h2><p className="rp-sub">{done.disabled ? "Retention is disabled. Turn on automatic cleanup and save first." : "These records were deleted in this run."}</p></div></div>
            {!done.disabled && <div className="dr-results">{[["Activity events", done.activity], ["Guest wishlists", done.guests], ["Old audit records", done.audit]].map(([label, count]) => <div key={label}><strong>{formatCount(count)}</strong><span>{label}</span></div>)}</div>}
          </section>
        )}

        <Form method="post">
          <input type="hidden" name="intent" value="save" />
          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">Retention policy</h2><p className="rp-sub">Pick a period for each kind of record, then save.</p></div></div>
            <div className="xp-list">
              <label className={`xp-feature${enabled ? " is-on" : ""}`} htmlFor="retention-enabled">
                <span className="xp-icon" aria-hidden="true">♻</span>
                <span className="xp-text"><strong>Enable retention cleanup</strong><small>When on, old records are deleted automatically in the background and you can also run it now.</small></span>
                <span className="xp-switch"><input type="checkbox" role="switch" id="retention-enabled" name="enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} /><span aria-hidden="true" /></span>
              </label>
            </div>
            <div className={`dr-periods${enabled ? "" : " is-off"}`}>
              {PERIODS.map(([name, title, text, icon]) => (
                <div className="dr-period" key={name}>
                  <div className="dr-period-head">
                    <span className="xp-icon" aria-hidden="true">{icon}</span>
                    <span className="xp-text"><label htmlFor={`retention-${name}`}><strong>{title}</strong></label><small>{text}</small></span>
                    <span className="dr-days"><input className="report-input" id={`retention-${name}`} name={name} type="number" min={30} max={730} required value={days[name]} onChange={event => setDays(current => ({ ...current, [name]: event.target.value }))} /><span>days</span></span>
                  </div>
                  <div className="dr-presets" role="group" aria-label={`${title} presets`}>
                    {PRESETS.map(([value, label]) => <button key={value} type="button" className={`dr-preset${Number(days[name]) === value ? " is-active" : ""}`} aria-pressed={Number(days[name]) === value} onClick={() => setDays(current => ({ ...current, [name]: value }))}>{label}</button>)}
                  </div>
                </div>
              ))}
            </div>
            <div className="dr-kept"><strong>Always kept</strong><small>Saves and purchases (ADD and PURCHASE records remain) for your plan limit and sales history. A guest list with recent saves or activity is never deleted.</small></div>
            <div><button type="submit" className="report-btn report-btn--primary" disabled={busy}>{busy ? "Saving…" : "Save policy"}</button></div>
          </section>
        </Form>

        <section className="table-card rp-card dr-danger">
          <div className="dr-danger-text"><strong>Run cleanup now</strong><small>Deletes records older than the saved periods right away. Deleted records cannot be brought back. Each run handles up to 1,000 records of each kind; run it again for more.</small></div>
          <Form method="post" onSubmit={event => { if (!window.confirm("Delete old records now? This cannot be undone.")) event.preventDefault(); }}>
            <input type="hidden" name="intent" value="apply" />
            <button type="submit" className="report-btn rp-btn-danger" disabled={!saved || busy}>Apply retention now</button>
          </Form>
        </section>
        {!saved && <p className="rp-muted dr-note">Save the policy with cleanup turned on to run it.</p>}
      </div>
    </s-page>
  );
}
