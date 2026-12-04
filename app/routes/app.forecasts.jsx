import { Form, useLoaderData, redirect } from "react-router";
import { authenticate } from "../shopify.server";
import { loadSalesForecast } from "../utils/sales-forecast.server";
import { queueForecast, cancelForecast, loadBackgroundForecast } from "../utils/forecast-jobs.server";
import styles from "../styles/analytics.css?url";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  if (params.get("run") === "1") return loadSalesForecast(admin);
  const result = await loadBackgroundForecast(session.shop, admin, params);
  return result.job ? result : { available: false, reason: "Generate an estimate from the last 56 complete UTC days of Shopify orders." };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  const form = await request.formData();
  if (form.get("intent") === "cancel") await cancelForecast(session.shop);
  else if (form.get("intent") === "queue") await queueForecast(session.shop, access?.staffId);
  else throw new Response("Unknown forecast action", { status: 400 });
  return redirect("/app/forecasts");
}
export default function Forecasts() {
  const report = useLoaderData();
  return <s-page inlineSize="large" heading="Sales and inventory forecasts"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Sales and inventory forecasts</h1><p className="dashboard-subtitle">Review evaluated order-based estimates for the next seven days.</p></div>
    <div className="report-toolbar">
      <div className="report-filter-form">
        <Form method="post"><input type="hidden" name="intent" value="queue" /><button type="submit" className="report-btn report-btn--primary" disabled={["queued", "running"].includes(report.job?.status)}>Generate in background</button></Form>
        <Form method="get"><input type="hidden" name="run" value="1" /><button type="submit" className="report-btn">Generate small-store preview</button></Form>
      </div>
      <p className="report-cutoff-note">Uses the last 56 complete UTC days of Shopify orders.</p>
    </div>
    {report.job && <div className="report-section-card"><h2>Background forecast</h2><p>Status: <strong>{report.job.status}</strong> · Orders processed: {report.job.orders} · Requested: {report.job.requestedAt}</p>{report.job.message && <p>{report.job.message}</p>}<div className="report-pagination"><Form method="get"><button type="submit" className="report-btn">Refresh status</button></Form>{["queued", "running"].includes(report.job.status) && <Form method="post"><input type="hidden" name="intent" value="cancel" /><button type="submit" className="report-btn">Cancel background forecast</button></Form>}</div></div>}
    <details className="report-methodology">
      <summary>Methodology &amp; order exclusions</summary>
      <p>Forecasts use the last 56 complete UTC days of paid Shopify orders (excluding test, cancelled, and fully refunded orders). Currencies stay separate and low-accuracy estimates are automatically withheld.</p>
      <p>Uses all accessible orders in the selected window, not just wishlist-attributed purchases. Test, cancelled, fully refunded and unpaid orders are excluded. Unit history uses current retained quantities. Subtotals use current Shopify order subtotals after returns; they exclude shipping, may include tax as reported by Shopify, and are not cash collected, profit or advertising ROI. Currencies stay separate.</p>
      <p>Models are selected on earlier days and compared with a previous-weekday baseline on the final seven days. Estimates that perform worse are withheld. These are retrospective checks of current order state: later payments, refunds and edits can change past observations. They do not prove future accuracy or causal marketing impact.</p>
      <p>Background processing handles paginated orders and large line-item histories. It requires the app&apos;s scheduled worker. Refresh to check progress; partial histories never produce estimates.</p>
    </details>
    {!report.available ? <s-banner tone="warning">{report.reason}</s-banner> : <>
      <p className="report-cutoff-note" style={{ marginBottom: "12px" }}>Complete history: {report.start} to {report.end}, end excluded. Retrieved {report.orders} orders; excluded {report.excludedOrders}. Data read at {report.asOf}. Units without an existing variant: {report.unassignedUnits}; excluded from variant forecasts.</p>
      <div className="table-card" style={{ marginBottom: "16px" }}><div className="card-title-bar"><h2 className="panel-title">Estimated retained order subtotal</h2></div><div className="table-responsive"><table className="luxury-table"><thead><tr><th>Currency</th><th>Next seven days</th><th>Method</th><th>Holdout daily MAE</th><th>Baseline daily MAE</th><th>Status</th></tr></thead><tbody>{report.revenue.map(row => <tr key={row.currency}><td>{row.currency}</td><td>{row.available ? row.next7.toFixed(2) : "Withheld"}</td><td>{row.method || "Unavailable"}</td><td>{row.holdoutMAE ?? "Unavailable"}</td><td>{row.baselineMAE ?? "Unavailable"}</td><td>{row.reason || "Passed retrospective comparison"}</td></tr>)}</tbody></table></div></div>
      <div className="table-card"><div className="card-title-bar"><h2 className="panel-title">Variant sales and stock coverage</h2></div><p className="report-cutoff-note" style={{ marginBottom: "10px" }}>Coverage gap is rounded estimated seven-day units minus current tracked stock, floored at zero. It excludes incoming stock, supplier lead times, safety stock and location allocation. It is a review quantity, not a replenishment order. Stockouts can suppress observed sales. Backorders are identified separately.</p><div className="table-responsive"><table className="luxury-table"><thead><tr><th>Variant</th><th>Next seven-day units</th><th>Current tracked stock</th><th>Seven-day coverage gap</th><th>Backorders allowed</th><th>Method</th><th>Holdout / baseline daily MAE</th><th>Status</th></tr></thead><tbody>{report.variants.map(row => <tr key={row.id}><td>{row.title}</td><td>{row.available ? row.next7 : "Withheld"}</td><td>{row.availableStock ?? "Unknown / untracked"}</td><td>{row.coverageGap ?? "Unavailable"}</td><td>{row.oversellingAllowed ? "Yes" : "No / unavailable"}</td><td>{row.method || "Unavailable"}</td><td>{row.holdoutMAE ?? "Unavailable"} / {row.baselineMAE ?? "Unavailable"}</td><td>{row.reason || "Passed retrospective comparison"}</td></tr>)}</tbody></table></div></div>
      {report.job && <div className="report-pagination"><p className="report-cutoff-note">Showing up to 50 variants from the completed history.</p><Form method="get"><button type="submit" className="report-btn">First page</button></Form>{report.hasNext && <Form method="get"><input type="hidden" name="after" value={report.next} /><button type="submit" className="report-btn">Next variant page</button></Form>}</div>}
      {!report.revenue.length && <div className="table-card" style={{ marginTop: "16px" }}><EmptyState icon="chart" title="No qualifying paid orders" description="No qualifying paid orders were found in this 56-day window to generate revenue forecasts." /></div>}
    </>}
  </div></s-page>;
}
