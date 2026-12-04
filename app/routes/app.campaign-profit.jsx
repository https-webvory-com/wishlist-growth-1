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
import { Card, Downloads, Metrics, Notes, ReportHeader, formatCount, formatMoney } from "../components/ReportKit";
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
  const result = report?.result;
  const money = value => formatMoney(value, data.currency);
  const profitTone = result?.available ? (Number(result.profit) >= 0 ? "good" : "bad") : null;

  return (
    <s-page inlineSize="large" heading="Profit &amp; ROI">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Profit &amp; ROI" subtitle="Enter what a campaign cost, and see whether the wishlist purchases it brought in paid for it.">
          <Link className="rp-head-link" to="/app/campaigns">← Campaign links</Link>
        </ReportHeader>
        {actionData?.success && <s-banner tone="success">Costs saved for this reporting period.</s-banner>}
        {actionData?.error && <s-banner tone="critical">{actionData.error}</s-banner>}

        {hasCampaigns && (
          <Form method="get" key={`selection-${query}`} className="dash-toolbar rp-select-bar">
            <div className="report-field"><label className="report-filter-label" htmlFor="profit-campaign">Campaign</label><div className="rp-select-wide"><CustomSelect id="profit-campaign" name="campaignId" defaultValue={data.campaignId} options={data.campaigns.map(row => ({ value: row.id, label: row.name }))} /></div></div>
            <div className="report-field"><label className="report-filter-label" htmlFor="profit-days">Period</label><div className="rp-select-mid"><CustomSelect id="profit-days" name="days" defaultValue={String(data.days)} options={[7, 30, 90, 365].map(days => ({ value: String(days), label: days === 365 ? "Last 12 months" : `Last ${days} days` }))} /></div></div>
            <div className="report-field"><label className="report-filter-label" htmlFor="profit-currency">Currency</label><input className="report-input rp-currency" id="profit-currency" name="currency" defaultValue={data.currency} pattern="[A-Z]{3}" maxLength={3} required /></div>
            <button type="submit" className="report-btn report-btn--primary">Show</button>
            <span className="period-caption rp-select-caption">{formatUtcDate(data.from)} – {formatUtcDate(data.asOf)} (UTC) · <Link to={`?${query}`}>Keep this exact period</Link></span>
          </Form>
        )}
        {!hasCampaigns && data.reviews?.length > 0 && (
          <p className="report-cutoff-note">Window: {formatUtcDate(data.from)} – {formatUtcDate(data.asOf)} (UTC) · <Link to={`?${query}`}>Keep this exact reporting period</Link></p>
        )}

        {!report ? (
          <section className="table-card rp-card">
            <EmptyState icon="chart" title="No campaigns to analyze yet" description="Create a campaign tracking link first to measure profit and ROI." action={{ label: "Create campaign link", to: "/app/campaigns" }} />
          </section>
        ) : <>
          {result.known && (
            <Metrics items={[
              { label: "Paid revenue", value: money(result.netRevenue), tone: "orders", hint: `${formatCount(result.purchases)} purchase${result.purchases === 1 ? "" : "s"} · after refunds`, explain: "Wishlist purchases that came through this campaign's link, after refunds." },
              { label: "Total costs", value: result.available ? money(result.totalCosts) : "Not entered", tone: "carts", hint: result.available ? "From the costs you entered" : "Enter your costs below" },
              { label: "Net profit", value: result.available ? money(result.profit) : "—", tone: "saves", hint: profitTone === "good" ? "The campaign paid for itself" : profitTone === "bad" ? "Costs were higher than revenue" : "Needs your costs", hintTone: profitTone },
              { label: "ROI", value: result.available && result.roi != null ? `${result.roi}%` : "—", tone: "views", hint: result.available ? (result.roi == null ? "Zero investment" : `Costs reviewed ${formatUtcDate(report.costs.reviewedAt)}`) : "Profit ÷ ad spend", explain: "Return on investment: net profit divided by your ad and campaign spend, × 100." },
            ]} />
          )}
          {!result.available && <p className="rp-note">{result.reason}</p>}

          <Card title={report.campaign.name} sub={data.canManage && result.known ? "Enter every cost for this period. Use 0 for anything that does not apply." : null} actions={result.available ? <Downloads href={`?${query}&download=1`} /> : null}>
            {data.canManage && result.known ? (
              <Form key={`review-${query}-${report.costs?.revision || 0}`} method="post" action={`?${query}`}>
                <input type="hidden" name="intent" value="reviewCosts" />
                {Object.entries({ campaignId: data.campaignId, currency: data.currency, days: data.days, asOf: data.asOf, sourceFingerprint: report.result.fingerprint, revision: report.costs?.revision || 0 }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
                <div className="rp-cost-grid">
                  {[["investment", "Ad & campaign spend", "What you paid for the ads or emails"], ["goodsCosts", "Product & fulfillment costs", "Cost of the items sold, packing, delivery"], ["otherCosts", "Fees, taxes & other costs", "Payment fees, taxes, anything else"]].map(([name, label, hint]) => (
                    <div className="report-field" key={name}>
                      <label className="report-filter-label" htmlFor={`profit-${name}`}>{label} ({data.currency})</label>
                      <input className="report-input" key={`${data.asOf}-${report.costs?.revision || 0}-${name}`} id={`profit-${name}`} name={name} defaultValue={report.costs?.[name] ?? ""} inputMode="decimal" placeholder="0.00" required />
                      <span className="rp-field-hint">{hint}</span>
                    </div>
                  ))}
                </div>
                <label className="rp-confirm"><input type="checkbox" name="completeCosts" required /> <span>These costs are complete for this period and currency.</span></label>
                <button type="submit" className="report-btn report-btn--primary">Save costs</button>
              </Form>
            ) : (
              <p className="rp-muted">{result.known ? "Only staff with marketing access can enter costs." : "Costs can be entered once this campaign has purchases with known values in this period."}</p>
            )}
          </Card>
        </>}

        {data.reviews?.length > 0 && (
          <Card title="Periods you already reviewed" sub="Open one to see its saved costs. Later order or refund changes can need a new review.">
            <div className="rp-pills">
              {data.reviews.map(row => <Link key={row.id} className="rp-pill" to={`?${new URLSearchParams({ campaignId: data.campaignId, currency: row.currency, days: String(row.days), asOf: row.asOf })}`}>{`${row.days} days to ${formatUtcDate(row.asOf)} · ${row.currency}`}</Link>)}
            </div>
          </Card>
        )}

        <Notes summary="How profit &amp; ROI are calculated">
          <p>Calculates net profit from consented campaign link purchases (after refunds) minus the costs you enter below. Shipping is excluded and currencies are kept separate; ROI = (Profit ÷ Investment) × 100.</p>
          <p>This report uses consented app link attribution and merchant-entered costs. It does not establish incremental recovery, causal lift or audited business profit. Include all product, fulfillment, payment, tax, overhead and campaign costs relevant to these purchases. Tax-inclusive item value remains tax-inclusive; enter the applicable cost adjustment. Shipping revenue and unmarked purchases are excluded. Currency conversion is not performed. Later order/refund/privacy changes require a new cost review.</p>
        </Notes>
      </div>
    </s-page>
  );
}
