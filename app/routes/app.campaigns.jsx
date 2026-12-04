import { AdminDownload } from "../components/AdminDownload";
import { Form, Link, useActionData, useLoaderData } from "react-router";
import { randomBytes } from "node:crypto";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import { canRole } from "../utils/roles";
import { validateCampaign, loadCampaignReports } from "../utils/campaigns.server";
import { CAMPAIGN_PROVIDERS } from "../utils/campaigns";
import { reportWindow, reportRows, csv } from "../utils/reports";
import { spreadsheet } from "../utils/spreadsheet.server";
import styles from "../styles/analytics.css?url";
import settingsStyles from "../styles/settings.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }, { rel: "stylesheet", href: settingsStyles }];
export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request), params = new URL(request.url).searchParams, window = reportWindow(params);
  const report = { campaigns: await loadCampaignReports(db, session.shop, window), days: window.days, asOf: params.get("asOf"), shop: session.shop, canManage: canRole(access?.role || "legacy", "marketing.manage") };
  if (params.has("download")) {
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, "campaigns");
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-campaigns-${window.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  if (!canRole(access?.role || "legacy", "marketing.manage")) throw new Response("Marketing access required", { status: 403 });
  const form = await request.formData(), intent = form.get("intent");
  if (!["create", "toggle"].includes(intent)) throw new Response("Unknown action", { status: 400 });
  const config = intent === "create" ? validateCampaign(form) : null;
  await withWishlistLock(session.shop, async tx => {
    if (intent === "create") {
      if (await tx.campaign.count({ where: { shop: session.shop } }) >= 100) throw new Response("Maximum 100 campaigns", { status: 400 });
      await tx.campaign.create({ data: { shop: session.shop, ...config, linkToken: randomBytes(24).toString("hex") } });
    } else {
      const id = String(form.get("id") || ""); if (!/^[\w-]{1,128}$/.test(id) || !["true", "false"].includes(form.get("active"))) throw new Response("Invalid campaign", { status: 400 });
      if (!(await tx.campaign.updateMany({ where: { shop: session.shop, id }, data: { active: form.get("active") === "true" } })).count) throw new Response("Campaign not found", { status: 404 });
    }
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: `campaign_${intent}`, target: "campaigns", details: { ...(config ? { provider: config.provider } : {}) } } });
  });
  return { success: true };
}
export default function Campaigns() {
  const report = useLoaderData(), result = useActionData(), [head, ...rows] = reportRows(report, "campaigns");
  const query = new URLSearchParams({ days: String(report.days), download: "campaigns", ...(report.asOf ? { asOf: report.asOf } : {}) });
  return <s-page inlineSize="large" heading="Campaign Attribution"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Campaign Performance</h1><p className="dashboard-subtitle">Measure observed wishlist purchases assisted by your registered campaign links.</p></div>
    {result?.success && <s-banner tone="success">Campaign saved.</s-banner>}
    <details className="report-methodology">
      <summary>How campaign attribution works</summary>
      <p>Consented visits from your tracking link carry a 7-day proof through checkout. Revenue reflects attributed wishlist purchases only.</p>
      <p>A registered link creates a seven-day proof only when Shopify allows analytics and marketing processing. Wishlist cart lines must carry that proof through checkout. All marked lines of a variant must agree; shared gifts, missing proofs, and ambiguous matches are excluded. Source names are merchant labels, not ad-platform verified revenue, incremental lift or ROI. Pausing stops new visits; existing proofs remain valid until expiry. Visits count distinct wishlist/campaign proofs, not every click.</p>
    </details>
    <div className="report-toolbar">
      <Form method="get" className="report-filter-form">
        <span className="report-filter-label">Reporting period</span>
        <div className="period-segmented" role="group" aria-label="Reporting period">
          {[7, 30, 90, 365].map((days) => (
            <button
              key={days}
              type="submit"
              name="days"
              value={String(days)}
              className={`period-seg-btn${Number(report.days) === days ? " is-active" : ""}`}
            >
              {days}D
            </button>
          ))}
        </div>
      </Form>
      <Link className="report-btn" to="/app/campaign-profit">Review campaign costs, profit and ROI</Link>
    </div>
    {report.canManage && <div className="report-section-card"><h2>Register a campaign</h2><Form method="post"><input type="hidden" name="intent" value="create" /><div className="report-form-grid"><div className="report-field"><label className="report-filter-label" htmlFor="campaign-name">Campaign name</label><input className="report-input" id="campaign-name" name="name" maxLength={80} required /></div><div className="report-field"><label className="report-filter-label" htmlFor="campaign-provider">Source label</label><CustomSelect id="campaign-provider" name="provider" options={CAMPAIGN_PROVIDERS} /></div></div><button type="submit" className="report-btn report-btn--primary">Create tracking link</button></Form><p className="report-cutoff-note" style={{ marginTop: "10px" }}>Use the generated link in your published email or ad campaign. This page does not send email, create an audience, or spend advertising money.</p></div>}
    <div className="table-card"><div className="card-title-bar"><h2 className="panel-title">Observed campaign item values</h2><div className="report-export-actions"><AdminDownload className="report-export-btn" href={`?${query}`}>Export CSV</AdminDownload><AdminDownload className="report-export-btn" href={`?${query}&format=xlsx`}>Export Excel</AdminDownload></div></div>{rows.length > 0 ? <div className="table-responsive"><table className="luxury-table"><thead><tr>{head.map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, cell) => <td key={cell}>{String(value ?? "")}</td>)}</tr>)}</tbody></table></div> : <EmptyState icon="megaphone" title="No campaigns registered yet" description="Create a tracking link above to measure wishlist purchases assisted by your email or ad campaigns." />}</div>
    <s-section heading="Tracking links">{report.campaigns.map(campaign => <div key={campaign.id}><label htmlFor={`link-${campaign.id}`}>{campaign.name} · {campaign.active ? "Active" : "Paused"}</label><input className="premium-settings-input" id={`link-${campaign.id}`} readOnly value={`https://${report.shop}/pages/wishlist?wg_campaign=${campaign.linkToken}`} />{report.canManage && <Form method="post"><input type="hidden" name="intent" value="toggle" /><input type="hidden" name="id" value={campaign.id} /><input type="hidden" name="active" value={campaign.active ? "false" : "true"} /><s-button type="submit">{campaign.active ? "Pause new visits" : "Enable visits"}</s-button></Form>}</div>)}</s-section>
  </div></s-page>;
}
