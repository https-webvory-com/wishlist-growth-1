import { Form, useActionData, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { validateReportSchedule } from "../utils/report-schedules.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import { requireIntegrationAccess } from "../utils/planLimit.server";
import styles from "../styles/analytics.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { CustomDateTime } from "../components/CustomDateTime.js";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const [schedules, settings] = await Promise.all([db.reportSchedule.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 12 }), db.settings.findUnique({ where: { shop: session.shop }, select: { shopifyFlowEnabled: true } })]);
  return { schedules, flowEnabled: Boolean(settings?.shopifyFlowEnabled), nextDefault: new Date(Date.now() + 86400000).toISOString().slice(0, 16) };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request); const form = await request.formData(); const intent = form.get("intent");
  if (!["create", "remove", "toggle"].includes(intent)) throw new Response("Invalid action", { status: 400 });
  let config;
  if (intent === "create") config = validateReportSchedule(form);
  const enabling = intent === "create" ? config.enabled : intent === "toggle" && form.get("enabled") === "true";
  if (enabling) {
    await requireIntegrationAccess(session.shop);
    const settings = await db.settings.findUnique({ where: { shop: session.shop } });
    if (!settings?.shopifyFlowEnabled) return { error: "Enable Shopify Flow in Settings or Recovery before enabling report dispatch." };
  }
  await withWishlistLock(session.shop, async tx => {
    if (intent === "create") {
      if (await tx.reportSchedule.count({ where: { shop: session.shop } }) >= 12) throw new Response("Maximum 12 report schedules.", { status: 400 });
      await tx.reportSchedule.create({ data: { shop: session.shop, ...config } });
    } else {
      const id = String(form.get("id") || ""); if (!id || id.length > 128) throw new Response("Invalid schedule", { status: 400 });
      const result = intent === "remove" ? await tx.reportSchedule.deleteMany({ where: { id, shop: session.shop } }) : await tx.reportSchedule.updateMany({ where: { id, shop: session.shop }, data: { enabled: enabling, attempts: 0, lockedUntil: null } });
      if (!result.count) throw new Response("Schedule not found", { status: 404 });
    }
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: `report_schedule_${intent}`, target: "report-schedules", details: { enabled: Boolean(enabling) } } });
  });
  return { success: true };
}
export default function ReportSchedules() {
  const { schedules, flowEnabled, nextDefault } = useLoaderData(); const result = useActionData();
  return <s-page inlineSize="large" heading="Scheduled Reports"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Report Delivery</h1><p className="dashboard-subtitle">Schedule secure report links for your team using Shopify Flow.</p></div>
    {result?.success && <s-banner tone="success">Report schedule saved.</s-banner>}{result?.error && <s-banner tone="critical">{result.error}</s-banner>}
    <details className="report-methodology">
      <summary>Shopify Flow setup instructions</summary>
      <p>In Shopify Flow, trigger on <strong>Wishlist report ready</strong> and send an internal email containing <code>reportUrl</code>. Staff with app access can open the link to export CSV or Excel. {flowEnabled ? "Shopify Flow is enabled." : "Enable Shopify Flow in Settings or Recovery first."}</p>
      <p>Publish a Flow workflow with the Wishlist report ready trigger and Send internal email to fixed staff recipients. Include the reportUrl variable in the message. Links open the report page for the scheduled period. Staff then choose Export CSV or Export Excel. Shopify authentication and app permissions are required; customer exports are not attached to the event.</p>
      <p>The link fixes the activity window end time. Financial and inventory snapshots reflect the latest recorded state when opened.</p>
    </details>
    <div className="report-section-card">
      <h2>Create schedule</h2>
      <Form method="post">
        <input type="hidden" name="intent" value="create" />
        <div className="report-form-grid">
          {[["report", "Report", [["products", "Product performance"], ["customers", "Customer intent"], ["inventory", "Inventory demand"], ["options", "Size/color options"], ["collections", "Collection performance"], ["campaigns", "Campaign attribution"], ["cohorts", "Owner cohorts and retention"]]], ["format", "Format", [["csv", "CSV"], ["xlsx", "Excel"]]], ["days", "Reporting window", [["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "365 days"]]], ["intervalDays", "Repeat", [["1", "Every day"], ["7", "Every 7 days"], ["30", "Every 30 days"]]]].map(([name, label, options]) => <div className="report-field" key={name}><label className="report-filter-label" htmlFor={`schedule-${name}`}>{label}</label><CustomSelect id={`schedule-${name}`} name={name} options={options.map(([value, text]) => ({ value, label: text }))} /></div>)}
          <div className="report-field"><label className="report-filter-label" htmlFor="schedule-first">First run (UTC)</label><CustomDateTime id="schedule-first" name="nextRunAt" defaultValue={nextDefault} /></div>
        </div>
        <p style={{ marginBottom: "12px" }}><label><input type="checkbox" name="enabled" /> Enable schedule</label></p>
        <button type="submit" className="report-btn report-btn--primary">Create schedule</button>
      </Form>
    </div>
    <div className="table-card">
      <div className="card-title-bar"><h2 className="panel-title">Active &amp; paused schedules</h2></div>
      {!schedules.length ? <EmptyState icon="calendar" title="No report schedules yet" description="Create a schedule above to send automated report links to your team via Shopify Flow." /> : (
        <div className="table-responsive"><table className="luxury-table"><thead><tr><th>Report</th><th>Format</th><th>Repeat</th><th>Next run (UTC)</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {schedules.map(row => <tr key={row.id}><td>{row.report}</td><td>{row.format.toUpperCase()}</td><td>Every {row.intervalDays}d</td><td>{new Date(row.nextRunAt).toISOString().slice(0, 16).replace("T", " ")}</td><td>{row.enabled ? "Enabled" : "Paused"} ({row.lastStatus})</td><td><div className="report-filter-form"><Form method="post"><input type="hidden" name="intent" value="toggle" /><input type="hidden" name="id" value={row.id} /><input type="hidden" name="enabled" value={row.enabled ? "false" : "true"} /><button type="submit" className="report-btn">{row.enabled ? "Pause" : "Enable / retry"}</button></Form><Form method="post"><input type="hidden" name="intent" value="remove" /><input type="hidden" name="id" value={row.id} /><button type="submit" className="report-btn">Delete</button></Form></div></td></tr>)}
        </tbody></table></div>
      )}
    </div>
  </div></s-page>;
}
