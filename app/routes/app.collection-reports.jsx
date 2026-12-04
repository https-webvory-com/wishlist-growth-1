import { AdminDownload } from "../components/AdminDownload";
import { EmptyState } from "../components/EmptyState.js";
import { Form, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { loadReports, reportWindow, reportRows, csv } from "../utils/reports";
import { collectionMembership, summarizeCollections } from "../utils/collection-reports.server";
import { spreadsheet } from "../utils/spreadsheet.server";
import styles from "../styles/analytics.css?url";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request), params = new URL(request.url).searchParams;
  const window = reportWindow(params), base = await loadReports(db, session.shop, window);
  const mapping = await collectionMembership(admin, base.products.map(row => row.productId));
  const report = { days: window.days, asOf: params.get("asOf"), collections: summarizeCollections(base.products, mapping.membership), incomplete: mapping.incomplete, mapped: mapping.productsMapped, requested: mapping.productsRequested };
  if (params.has("download")) {
    if (report.incomplete) throw new Response("Collection membership is incomplete; export is unavailable. Try again or choose a shorter reporting period.", { status: 409 });
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, "collections");
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-collections-${window.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}
export default function CollectionReports() {
  const report = useLoaderData(), [head, ...rows] = reportRows(report, "collections");
  const exportQuery = new URLSearchParams({ days: String(report.days), download: "collections", ...(report.asOf ? { asOf: report.asOf } : {}) });
  return <s-page inlineSize="large" heading="Collection Reports"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Collection Performance</h1><p className="dashboard-subtitle">Compare wishlist activity and observed item values across collections.</p></div>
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
    </div>
    <details className="report-methodology">
      <summary>How collection attribution works</summary>
      <p>Products are grouped by their current Shopify collections (a product in multiple collections appears in each, so collection totals shouldn&apos;t be summed). Paid values reflect refunds and cancellations, with currencies shown separately.</p>
    </details>
    {report.incomplete && <s-banner tone="warning">Collection data is incomplete. Mapped {report.mapped} of {report.requested} products; membership pages may also be partial. Export is disabled. Try again or use a shorter period.</s-banner>}
    <div className="table-card"><div className="card-title-bar"><h2 className="panel-title">Collection activity and revenue</h2>{!report.incomplete && <div className="report-export-actions"><AdminDownload className="report-export-btn" href={`?${exportQuery}`}>Export CSV</AdminDownload><AdminDownload className="report-export-btn" href={`?${exportQuery}&format=xlsx`}>Export Excel</AdminDownload></div>}</div>{rows.length > 0 ? <div className="table-responsive"><table className="luxury-table"><thead><tr>{head.map(text => <th key={text}>{text}</th>)}</tr></thead><tbody>{rows.slice(0, 100).map((row, index) => <tr key={index}>{row.map((value, cell) => <td key={cell}>{String(value ?? "")}</td>)}</tr>)}</tbody></table></div> : <EmptyState icon="folder" title="No collection activity in this period" description="Collection metrics will appear once shoppers view or save products in your Shopify collections." />}{rows.length > 100 && <p className="report-cutoff-note" style={{ marginTop: "10px" }}>Showing 100 rows. Export for all mapped rows.</p>}</div>
  </div></s-page>;
}
