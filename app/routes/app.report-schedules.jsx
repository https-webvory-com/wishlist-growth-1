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
import { Card, Notes, ReportHeader, StatusChip, formatDay } from "../components/ReportKit";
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
  const active = schedules.filter(row => row.enabled).length;
  return (
    <s-page inlineSize="large" heading="Scheduled Reports">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Scheduled reports" subtitle="Send your team a link to a fresh report on a regular day, through Shopify Flow." />
        {result?.success && <s-banner tone="success">Report schedule saved.</s-banner>}
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        {!flowEnabled && <s-banner tone="warning">Shopify Flow is off, so schedules can be created but not turned on. Enable Shopify Flow in Settings or Recovery first.</s-banner>}

        <Card title="New schedule" sub="Pick a report and how often it should go out. You can pause or delete it later.">
          <Form method="post">
            <input type="hidden" name="intent" value="create" />
            <div className="report-form-grid">
              {SCHEDULE_FIELDS.map(([name, label, options]) => <div className="report-field" key={name}><label className="report-filter-label" htmlFor={`schedule-${name}`}>{label}</label><CustomSelect id={`schedule-${name}`} name={name} options={options.map(([value, text]) => ({ value, label: text }))} /></div>)}
              <div className="report-field"><label className="report-filter-label" htmlFor="schedule-first">First run (UTC)</label><CustomDateTime id="schedule-first" name="nextRunAt" defaultValue={nextDefault} /></div>
            </div>
            <label className="rp-confirm"><input type="checkbox" name="enabled" defaultChecked={flowEnabled} disabled={!flowEnabled} /> <span>Turn it on now{flowEnabled ? "" : " (needs Shopify Flow)"}</span></label>
            <button type="submit" className="report-btn report-btn--primary">Create schedule</button>
          </Form>
        </Card>

        <Card title="Your schedules" sub={schedules.length ? `${active} on, ${schedules.length - active} paused · up to 12` : null}>
          {!schedules.length ? <EmptyState icon="calendar" title="No report schedules yet" description="Create a schedule above to send automated report links to your team via Shopify Flow." /> : (
            <div className="table-responsive">
              <table className="luxury-table rp-table">
                <thead><tr><th>Report</th><th>Repeats</th><th>Next run</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {schedules.map(row => {
                    const status = scheduleStatus(row);
                    return (
                      <tr key={row.id}>
                        <td><span className="rp-product-text"><span className="rp-product-title">{REPORT_NAMES[row.report] || row.report}</span><span className="rp-product-variant">{String(row.format).toUpperCase() === "XLSX" ? "Excel" : "CSV"} · last {row.days} days</span></span></td>
                        <td>{REPEAT_NAMES[row.intervalDays] || `Every ${row.intervalDays} days`}</td>
                        <td>{formatDay(new Date(row.nextRunAt).toISOString(), true)}</td>
                        <td><StatusChip tone={status.tone}>{status.label}</StatusChip></td>
                        <td>
                          <div className="rp-row-actions">
                            <Form method="post"><input type="hidden" name="intent" value="toggle" /><input type="hidden" name="id" value={row.id} /><input type="hidden" name="enabled" value={row.enabled ? "false" : "true"} /><button type="submit" className="report-btn rp-toggle-btn">{row.enabled ? "Pause" : row.lastStatus === "failed" ? "Retry" : "Turn on"}</button></Form>
                            <Form method="post" onSubmit={event => { if (!window.confirm("Delete this schedule?")) event.preventDefault(); }}><input type="hidden" name="intent" value="remove" /><input type="hidden" name="id" value={row.id} /><button type="submit" className="report-btn rp-btn-danger">Delete</button></Form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Notes summary="How to set it up in Shopify Flow">
          <p>In Shopify Flow, trigger on <strong>Wishlist report ready</strong> and send an internal email containing <code>reportUrl</code>. Staff with app access can open the link to export CSV or Excel. {flowEnabled ? "Shopify Flow is enabled." : "Enable Shopify Flow in Settings or Recovery first."}</p>
          <p>Publish a Flow workflow with the Wishlist report ready trigger and Send internal email to fixed staff recipients. Include the reportUrl variable in the message. Links open the report page for the scheduled period. Staff then choose Export CSV or Export Excel. Shopify authentication and app permissions are required; customer exports are not attached to the event.</p>
          <p>The link fixes the activity window end time. Financial and inventory snapshots reflect the latest recorded state when opened.</p>
        </Notes>
      </div>
    </s-page>
  );
}

const REPORT_OPTIONS = [["products", "Product performance"], ["customers", "Customer intent"], ["inventory", "Inventory demand"], ["options", "Size/color options"], ["collections", "Collection performance"], ["campaigns", "Campaign attribution"], ["cohorts", "Owner cohorts and retention"]];
const REPORT_NAMES = Object.fromEntries(REPORT_OPTIONS);
const REPEAT_NAMES = { 1: "Every day", 7: "Every week", 30: "Every 30 days" };
const SCHEDULE_FIELDS = [["report", "Report", REPORT_OPTIONS], ["format", "Format", [["csv", "CSV"], ["xlsx", "Excel"]]], ["days", "Reporting window", [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "Last 12 months"]]], ["intervalDays", "Repeat", [["1", "Every day"], ["7", "Every week"], ["30", "Every 30 days"]]]];

function scheduleStatus(row) {
  if (row.lastStatus === "failed") return { tone: "critical", label: row.enabled ? "Last send failed" : "Stopped after failures" };
  if (!row.enabled) return { tone: "neutral", label: "Paused" };
  if (row.lastStatus === "accepted") return { tone: "good", label: "On · last sent OK" };
  return { tone: "good", label: "On · not sent yet" };
}
