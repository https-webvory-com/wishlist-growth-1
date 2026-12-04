import { AdminDownload } from "../components/AdminDownload";
import { EmptyState } from "../components/EmptyState.js";
import { useState } from "react";
import { Form, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { csv, loadReports, reportRows, reportWindow } from "../utils/reports";
import styles from "../styles/analytics.css?url";
import { spreadsheet } from "../utils/spreadsheet.server";
export const links = () => [{ rel: "stylesheet", href: styles }];

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const report = await loadReports(db, session.shop, reportWindow(params));
  const download = params.get("download");
  if (download) {
    const format = params.get("format") || "csv";
    if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, download);
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-${download}-${report.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}

export default function Reports() {
  const report = useLoaderData();
  const [sectionView, setSectionView] = useState("funnel");
  const percentage = value => value == null ? "Not yet available" : `${value}%`;
  const downloadUrl = (type, format = "csv") => `?${new URLSearchParams({ days: String(report.days), download: type, format, ...(report.asOf ? { asOf: report.asOf } : {}) })}`;
  const showFunnel = sectionView === "all" || sectionView === "funnel";
  const showTable = (type) => sectionView === "all" || sectionView === type || (sectionView === "inventory" && type === "options");
  return <s-page inlineSize="large" heading="Wishlist Reports">
    <div className="analytics-dashboard">
      <div className="dashboard-header"><h1 className="dashboard-title">Performance Reports</h1><p className="dashboard-subtitle">Understand saved demand, buying intent, and attributed purchases.</p></div>
      <div className="report-toolbar">
        <Form method="get" className="report-filter-form">
          <span className="report-filter-label">Period</span>
          <div className="period-segmented" role="group" aria-label="Reporting period">
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                type="submit"
                name="days"
                value={String(d)}
                className={`period-seg-btn${Number(report.days) === d ? " is-active" : ""}`}
              >
                {d}D
              </button>
            ))}
          </div>
        </Form>
        <div className="report-filter-form" role="group" aria-label="Report section filter">
          {[
            ["funnel", "Funnel & Cohorts"],
            ["products", "Products"],
            ["customers", "Customers"],
            ["inventory", "Inventory & Options"],
            ["all", "All"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`report-btn${sectionView === key ? " report-btn--primary" : ""}`}
              onClick={() => setSectionView(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {report.asOf && <p className="report-cutoff-note">Activity through {report.asOf} (UTC). Exports keep this cutoff.</p>}
      </div>
      <div className="stats-grid">{[["Product views", report.totals.VIEW], ["Wishlist adds", report.totals.ADD], ["Cart events", report.totals.ADD_TO_CART], ["Purchase events", report.totals.PURCHASE]].map(([name, value]) => <div className="stat-card" key={name}><div className="stat-info"><span className="stat-label">{name}</span><span className="stat-value">{value}</span></div></div>)}</div>
      <details className="report-methodology">
        <summary>Methodology &amp; financial definitions</summary>
        <p>Funnel figures compare event counts in this period, not a cohort of unique shoppers. Repeat events and purchases from older saves can produce rates above 100%. Captured order values include unpaid orders. Paid values use the latest observed payment and refund state, excluding cancellations. Blank amounts are unknown; partial payments and ambiguous edits are excluded. Inventory is the last webhook snapshot. Daily saves are an observed rate, not an AI forecast.</p>
      </details>
      {showFunnel && <div className="report-section-card">
        <h2>Conversion funnel</h2>
        <div className="report-funnel-grid">
          <div className="report-funnel-item"><span className="report-funnel-label">View to save</span><span className="report-funnel-value">{report.funnel.viewToSave}%</span></div>
          <div className="report-funnel-item"><span className="report-funnel-label">Save to cart</span><span className="report-funnel-value">{report.funnel.saveToCart}%</span></div>
          <div className="report-funnel-item"><span className="report-funnel-label">Save to purchase</span><span className="report-funnel-value">{report.funnel.saveToPurchase}%</span></div>
        </div>
      </div>}
      {showFunnel && report.cohorts && <div className="report-section-card">
        <div className="card-title-bar" style={{ marginBottom: "10px" }}>
          <h2 className="panel-title">Unique wishlist-owner cohorts</h2>
          {report.cohorts.available && (
            <div className="report-export-actions">
              <AdminDownload className="report-export-btn" href={downloadUrl("cohorts")}>Export cohort CSV</AdminDownload>
              <AdminDownload className="report-export-btn" href={downloadUrl("cohorts", "xlsx")}>Export cohort Excel</AdminDownload>
            </div>
          )}
        </div>
        {!report.cohorts.available ? <s-banner tone="warning">{report.cohorts.reason}</s-banner> : <>
          <div className="stats-grid" style={{ marginTop: "8px" }}>{[["Owners saved", report.cohorts.observed.saved], ["Owners carted", report.cohorts.observed.carted], ["Owners purchased", report.cohorts.observed.purchased]].map(([label, value]) => <div className="stat-card" key={label}><div className="stat-info"><span className="stat-label">{label}</span><span className="stat-value">{value}</span></div></div>)}</div>
          <div className="report-funnel-grid" style={{ marginBottom: "14px" }}>
            <div className="report-funnel-item"><span className="report-funnel-label">Save to cart</span><span className="report-funnel-value">{percentage(report.cohorts.observed.saveToCart)}</span></div>
            <div className="report-funnel-item"><span className="report-funnel-label">Cart to purchase</span><span className="report-funnel-value">{percentage(report.cohorts.observed.cartToPurchase)}</span></div>
            <div className="report-funnel-item"><span className="report-funnel-label">Save to purchase ({report.cohorts.horizonDays}d)</span><span className="report-funnel-value">{percentage(report.cohorts.observed.saveToPurchase)}</span></div>
          </div>
          <details className="report-methodology" style={{ marginBottom: "14px" }}>
            <summary>Cohort drop-off &amp; definitions</summary>
            <p>Each wishlist owner is counted once, starting with their first save in this period. Cart and attributed paid-purchase stages must follow a save of the same variant within {report.cohorts.horizonDays} days and be observed before the reporting end. Anonymous views without a linked wishlist are excluded; these figures are not visitor-to-save conversion.</p>
            <p>Observed save to cart: {percentage(report.cohorts.observed.saveToCart)} · Cart to purchase: {percentage(report.cohorts.observed.cartToPurchase)} · Save to purchase: {percentage(report.cohorts.observed.saveToPurchase)}.</p>
            <p>Observed save drop-off: {percentage(report.cohorts.observed.saveDropOff)} · Cart drop-off: {percentage(report.cohorts.observed.cartDropOff)}. {report.cohorts.pendingOwners} owners are still inside the {report.cohorts.horizonDays}-day conversion window.</p>
            <p>Fully observed {report.cohorts.horizonDays}-day cohorts: {report.cohorts.mature.saved} owners; save-to-purchase conversion {report.cohorts.mature.saveToPurchase == null ? "not yet available" : `${report.cohorts.mature.saveToPurchase}%`}. {report.cohorts.unlinkedEvents} unlinked events and {report.cohorts.unknownFinancialEvents} unknown financial purchase events excluded.</p>
          </details>
          <h3>Wishlist activity retention</h3>
          <p className="report-cutoff-note" style={{ marginBottom: "10px" }}>Recorded wishlist activity on the stated UTC day after first save for owners whose full day has elapsed. Only owners whose complete target day has elapsed are eligible. This does not measure all visits to the store.</p>
          <div className="table-responsive"><table className="luxury-table"><thead><tr><th>Day after first save</th><th>Eligible owners</th><th>Active owners</th><th>Activity retention</th></tr></thead><tbody>{report.cohorts.retention.map(row => <tr key={row.day}><td>{row.day}</td><td>{row.eligible}</td><td>{row.active}</td><td>{row.rate == null ? "Not yet available" : `${row.rate}%`}</td></tr>)}</tbody></table></div>
        </>}
      </div>}
      {(sectionView === "all" || sectionView === "inventory") && <details className="report-methodology">
        <summary>Size, color &amp; restock signal notes ({report.unclassifiedDemand || 0} unclassified variants)</summary>
        <p>Uses option names and values supplied by Shopify. Demand counts current saved variants, not purchased units or forecasts. {report.unclassifiedDemand || 0} saved variants have no classified option data; older records are not inferred from product titles.</p>
        <p>Saved-demand coverage gap compares current saved variants with the last recorded stock snapshot. It is a review signal, not a purchase order or predicted sales quantity. Negative stock is treated as zero available stock; unknown stock never produces a quantity recommendation. Check live inventory, conversion, outstanding orders and supplier lead times before replenishing.</p>
      </details>}
      {["products", "customers", "inventory", "options"].filter(showTable).map(type => {
        const [head, ...rows] = reportRows(report, type);
        return <div className="table-card" key={type} style={{ marginBottom: "16px" }}><div className="card-title-bar"><h2 className="panel-title">{type === "products" ? "Product performance" : type === "customers" ? "Customer intent segments" : type === "options" ? "Variant option demand" : "Inventory demand"}</h2><div className="report-export-actions"><AdminDownload className="report-export-btn" href={downloadUrl(type)}>Export CSV</AdminDownload><AdminDownload className="report-export-btn" href={downloadUrl(type, "xlsx")}>Export Excel</AdminDownload></div></div>{rows.length > 0 ? <div className="table-responsive"><table className="luxury-table"><thead><tr>{head.map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.slice(0, 100).map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j}>{String(value ?? "Unknown")}</td>)}</tr>)}</tbody></table></div> : <EmptyState icon="chart" title="No activity in this period" description="Try expanding the reporting period above, or check back after shoppers interact with your wishlist." />}{rows.length > 100 && <p className="report-cutoff-note" style={{ marginTop: "10px" }}>Showing the first 100 rows. Export a report for all rows.</p>}</div>;
      })}
    </div>
  </s-page>;
}
