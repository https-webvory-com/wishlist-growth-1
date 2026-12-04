import { AdminDownload } from "../components/AdminDownload";
import { Form, Link, useActionData, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import { canRole } from "../utils/roles";
import { reportWindow, csv } from "../utils/reports";
import { spreadsheet } from "../utils/spreadsheet.server";
import { loadCampaignProfit, saveCampaignCosts } from "../utils/campaign-profit.server";
import styles from "../styles/analytics.css?url";
import settingsStyles from "../styles/settings.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }, { rel: "stylesheet", href: settingsStyles }];

export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request), params = new URL(request.url).searchParams, window = reportWindow(params);
  const campaigns = await db.campaign.findMany({ where: { shop: session.shop }, select: { id: true, name: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 });
  const campaignId = params.get("campaignId") || campaigns[0]?.id || "", currency = params.get("currency") || "USD";
  const report = campaignId ? await loadCampaignProfit(db, session.shop, campaignId, currency, window) : null;
  if (params.has("download")) {
    if (!report?.result.available) throw new Response("Review complete current costs and purchase values before exporting profit.", { status: 409 });
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown export format", { status: 400 });
    const { result, costs } = report;
    const rows = [["Campaign", "Currency", "UTC from", "UTC to", "Observed paid item value after refunds", "Merchant-reviewed investment", "Merchant-reviewed goods/fulfillment costs", "Merchant-reviewed other costs", "Observed contribution", "ROI percent on reviewed investment", "Cost review UTC", "Attribution"], [report.campaign.name, currency, window.from.toISOString(), window.to.toISOString(), result.netRevenue, costs.investment, costs.goodsCosts, costs.otherCosts, result.profit, result.roi ?? "Unavailable: zero investment", costs.reviewedAt, "Observed app link attribution; merchant-entered costs; not causal lift or accounting profit"]];
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-campaign-profit.${format}"`, "Cache-Control": "private, no-store" } });
  }
  const reviews = campaignId ? await db.campaignCostReview.findMany({ where: { shop: session.shop, campaignId }, select: { id: true, currency: true, windowStart: true, windowEnd: true }, orderBy: [{ windowEnd: "desc" }, { id: "desc" }], take: 30 }) : [];
  return { campaigns, campaignId, currency, days: window.days, asOf: window.to.toISOString(), from: window.from.toISOString(), report, reviews: reviews.map(row => ({ id: row.id, currency: row.currency, days: Math.round((row.windowEnd - row.windowStart) / 86400000), asOf: row.windowEnd.toISOString() })), canManage: canRole(access?.role || "legacy", "marketing.manage") };
}

export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  if (!canRole(access?.role || "legacy", "marketing.manage")) throw new Response("Marketing access required", { status: 403 });
  try {
    const form = await request.formData();
    if (form.get("intent") !== "reviewCosts" || form.get("completeCosts") !== "on" || !form.get("asOf")) throw new Response("Confirm all costs for the displayed reporting period.", { status: 400 });
    const window = reportWindow(new URLSearchParams({ days: String(form.get("days") || ""), asOf: String(form.get("asOf")) }));
    // The displayed window and selected campaign/currency must survive the form action.
    const params = new URL(request.url).searchParams;
    if (params.get("asOf") !== form.get("asOf") || params.get("days") !== form.get("days") || params.get("campaignId") !== form.get("campaignId") || params.get("currency") !== form.get("currency")) throw new Response("Refresh and review the selected campaign and reporting period.", { status: 409 });
    await withWishlistLock(session.shop, tx => saveCampaignCosts(tx, session.shop, form, window, access?.staffId));
    return { success: true };
  } catch (error) { if (error instanceof Response) return { error: await error.text() }; throw error; }
}

function formatUtcDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default function CampaignProfit() {
  const data = useLoaderData(), actionData = useActionData(), { report } = data;
  const query = new URLSearchParams({ campaignId: data.campaignId, currency: data.currency, days: String(data.days), asOf: data.asOf });
  const hasCampaigns = data.campaigns && data.campaigns.length > 0;
  return <s-page inlineSize="large" heading="Campaign profit"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Campaign profit &amp; ROI</h1><p className="dashboard-subtitle">Compare campaign-attributed revenue against your product, fulfillment, and ad costs.</p></div>
    {actionData?.success && <s-banner tone="success">Costs saved for this reporting period.</s-banner>}{actionData?.error && <s-banner tone="critical">{actionData.error}</s-banner>}
    <details className="report-methodology">
      <summary>How profit &amp; ROI are calculated</summary>
      <p>Calculates net profit from consented campaign link purchases (after refunds) minus the costs you enter below. Shipping is excluded and currencies are kept separate; ROI = (Profit ÷ Investment) × 100.</p>
      <p>This report uses consented app link attribution and merchant-entered costs. It does not establish incremental recovery, causal lift or audited business profit. Include all product, fulfillment, payment, tax, overhead and campaign costs relevant to these purchases. Tax-inclusive item value remains tax-inclusive; enter the applicable cost adjustment. Shipping revenue and unmarked purchases are excluded. Currency conversion is not performed. Later order/refund/privacy changes require a new cost review.</p>
    </details>
    {hasCampaigns && (
      <div className="report-toolbar">
        <Form method="get" key={`selection-${query}`} className="report-filter-form">
          <label className="report-filter-label" htmlFor="profit-campaign">Campaign</label>
          <div style={{ minWidth: "200px" }}><CustomSelect id="profit-campaign" name="campaignId" defaultValue={data.campaignId} options={data.campaigns.map(row => ({ value: row.id, label: row.name }))} /></div>
          <label className="report-filter-label" htmlFor="profit-currency">Currency</label>
          <input className="report-input" style={{ width: "76px" }} id="profit-currency" name="currency" defaultValue={data.currency} pattern="[A-Z]{3}" maxLength={3} required />
          <label className="report-filter-label" htmlFor="profit-days">Period</label>
          <div style={{ minWidth: "120px" }}><CustomSelect id="profit-days" name="days" defaultValue={String(data.days)} options={[7, 30, 90, 365].map(days => ({ value: String(days), label: `${days} days` }))} /></div>
          <button type="submit" className="report-btn report-btn--primary">Load period</button>
        </Form>
        <p className="report-cutoff-note">Window: {formatUtcDate(data.from)} – {formatUtcDate(data.asOf)} (UTC) · <Link to={`?${query}`}>Keep this exact reporting period</Link></p>
      </div>
    )}
    {!hasCampaigns && data.reviews?.length > 0 && (
      <p className="report-cutoff-note" style={{ marginBottom: "12px" }}>Window: {formatUtcDate(data.from)} – {formatUtcDate(data.asOf)} (UTC) · <Link to={`?${query}`}>Keep this exact reporting period</Link></p>
    )}
    {data.reviews?.length > 0 && <div className="report-section-card"><h2>Recently reviewed periods</h2><ul style={{ margin: "8px 0", paddingLeft: "18px" }}>{data.reviews.map(row => <li key={row.id}><Link to={`?${new URLSearchParams({ campaignId: data.campaignId, currency: row.currency, days: String(row.days), asOf: row.asOf })}`}>{row.currency}, {row.days} days ending {row.asOf}</Link></li>)}</ul><p className="report-cutoff-note">Latest 30 cost reviews for this campaign. Purchase changes can require renewed review.</p></div>}
    {!report ? (
      <div className="report-section-card">
        <EmptyState
          icon="chart"
          title="No campaigns to analyze yet"
          description="Create a campaign tracking link first to measure profit and ROI."
          action={{ label: "Create campaign link", to: "/app/campaigns" }}
        />
      </div>
    ) : (
      <div className="report-section-card">
        <div className="card-title-bar" style={{ marginBottom: "14px" }}><h2 className="panel-title">{report.campaign.name}</h2>{report.result.available && <div className="report-export-actions"><AdminDownload className="report-export-btn" href={`?${query}&download=1`}>Export CSV</AdminDownload><AdminDownload className="report-export-btn" href={`?${query}&download=1&format=xlsx`}>Export Excel</AdminDownload></div>}</div>
        {report.result.known && (
          <div className="stats-grid" style={{ marginBottom: "16px" }}>
            <div className="stat-card"><div className="stat-info"><span className="stat-label">Paid item revenue</span><span className="stat-value">{data.currency} {report.result.netRevenue}</span><span className="stat-delta">{report.result.purchases} purchases</span></div></div>
            {report.result.available && <>
              <div className="stat-card"><div className="stat-info"><span className="stat-label">Total costs</span><span className="stat-value">{data.currency} {report.result.totalCosts}</span></div></div>
              <div className="stat-card"><div className="stat-info"><span className="stat-label">Net profit</span><span className="stat-value">{data.currency} {report.result.profit}</span></div></div>
              <div className="stat-card"><div className="stat-info"><span className="stat-label">ROI</span><span className="stat-value">{report.result.roi == null ? "—" : `${report.result.roi}%`}</span><span className="stat-delta">{report.result.roi == null ? "Zero investment" : `Reviewed ${formatUtcDate(report.costs.reviewedAt)}`}</span></div></div>
            </>}
          </div>
        )}
        {!report.result.available && <p className="report-cutoff-note" style={{ marginBottom: "12px" }}>{report.result.reason}</p>}
        {data.canManage && report.result.known && <Form key={`review-${query}-${report.costs?.revision || 0}`} method="post" action={`?${query}`} style={{ marginTop: "14px" }}><input type="hidden" name="intent" value="reviewCosts" />{Object.entries({ campaignId: data.campaignId, currency: data.currency, days: data.days, asOf: data.asOf, sourceFingerprint: report.result.fingerprint, revision: report.costs?.revision || 0 }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          <div className="report-form-grid">
            {[["investment", "Ad & campaign spend"], ["goodsCosts", "Product & fulfillment costs"], ["otherCosts", "Fees, taxes & other costs"]].map(([name, label]) => <div className="report-field" key={name}><label className="report-filter-label" htmlFor={`profit-${name}`}>{label} ({data.currency})</label><input className="report-input" key={`${data.asOf}-${report.costs?.revision || 0}-${name}`} id={`profit-${name}`} name={name} defaultValue={report.costs?.[name] ?? ""} inputMode="decimal" required /></div>)}
          </div>
          <p style={{ marginBottom: "12px", fontSize: "13px", color: "#475569" }}><label style={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer" }}><input type="checkbox" name="completeCosts" required style={{ marginTop: "3px" }} /> <span>I confirm these costs are complete for the selected period and currency (enter 0 if none).</span></label></p><button type="submit" className="report-btn report-btn--primary">Save reviewed costs</button></Form>}
      </div>
    )}
  </div></s-page>;
}
