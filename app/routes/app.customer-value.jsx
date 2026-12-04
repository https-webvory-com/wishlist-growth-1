import { EmptyState } from "../components/EmptyState.js";
import { Link, useLoaderData } from "react-router";
import { useState } from "react";
import { Card, Downloads, Metrics, Notes, ReportHeader, SortHeader, formatCount, formatMoney, moneyList } from "../components/ReportKit";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { loadCustomerValue, customerValueRows } from "../utils/customer-value.server";
import { csv } from "../utils/reports";
import { spreadsheet } from "../utils/spreadsheet.server";
import styles from "../styles/analytics.css?url";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session, admin } = await authenticate.admin(request), params = new URL(request.url).searchParams;
  const report = await loadCustomerValue(db, admin, session.shop, params);
  if (params.has("download")) {
    if (report.incomplete) throw new Response("Shopify customer values could not be loaded. Try again before exporting.", { status: 409 });
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = customerValueRows(report);
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-customer-value-page.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}
export default function CustomerValue() {
  const report = useLoaderData();
  const [sort, setSort] = useState("lifetimeSpend");
  const query = new URLSearchParams({ download: "page", ...(report.after ? { after: report.after } : {}) });
  const rows = [...(report.rows || [])].sort((a, b) => sortValue(b, sort) - sortValue(a, sort));
  const withOrders = rows.filter(row => Number(row.lifetimeOrders) > 0).length;

  return (
    <s-page inlineSize="large" heading="Customer Value">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Customer value" subtitle="How much your signed-in wishlist shoppers have spent in your store, next to what their wishlists brought in.">
          <Link className="rp-head-link" to="/app/reports">← Wishlist reports</Link>
        </ReportHeader>
        {report.incomplete && <s-banner tone="warning">Shopify values are unavailable for this request. Export is disabled; try again. App-attributed values can still be shown.</s-banner>}

        <Metrics items={[
          { label: "Customers on this page", value: formatCount(rows.length), tone: "wishlists", hint: report.unavailable ? `${formatCount(report.unavailable)} without Shopify values` : "Signed-in wishlist owners", explain: "Signed-in shoppers with a wishlist, up to 50 per page. Guests are not included." },
          { label: "Lifetime spend", value: moneyList(report.spendTotals), tone: "orders", hint: "All their Shopify orders", explain: "Everything these customers have spent in your store, per currency. Not a prediction." },
          { label: "Repeat buyers", value: report.repeatPurchaserShare == null ? "—" : `${report.repeatPurchaserShare}%`, tone: "saves", hint: withOrders ? `Of ${formatCount(withOrders)} customers who bought` : "No orders yet", explain: "Share of customers on this page with two or more orders, among those with any order." },
        ]} />

        <Card title="Wishlist customers" sub="Up to 50 per page. Click a column to sort; open a customer in Shopify." actions={!report.incomplete ? <Downloads href={`?${query}`} csvLabel="Export this page CSV" excelLabel="Export this page Excel" /> : null}>
          {rows.length > 0 ? (
            <div className="table-responsive">
              <table className="luxury-table rp-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <SortHeader label="Saved items" column="saved" sort={sort} onSort={setSort} />
                    <SortHeader label="Lifetime spend" column="lifetimeSpend" sort={sort} onSort={setSort} />
                    <SortHeader label="Orders" column="lifetimeOrders" sort={sort} onSort={setSort} />
                    <th>Per order</th>
                    <th>From wishlists</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => (
                    <tr key={row.wishlistIds.join("-")}>
                      <td>{/^\d+$/.test(row.customerId) ? <a className="rp-customer-link" href={`shopify://admin/customers/${row.customerId}`} target="_top">Customer #{row.customerId}</a> : <span className="rp-muted">Customer unavailable</span>}{row.unreconciled > 0 && <span className="rp-product-variant">{formatCount(row.unreconciled)} purchase{row.unreconciled === 1 ? "" : "s"} not matched yet</span>}</td>
                      <td>{formatCount(row.saved)}</td>
                      <td>{row.available ? <strong>{formatMoney(row.lifetimeSpend, row.currency)}</strong> : <span className="rp-muted">Unavailable</span>}</td>
                      <td>{row.lifetimeOrders ?? <span className="rp-muted">Unavailable</span>}</td>
                      <td>{row.meanSpendPerOrder != null ? formatMoney(row.meanSpendPerOrder, row.currency) : "—"}</td>
                      <td>{row.attributedPaid.length ? moneyList(row.attributedPaid) : <span className="rp-muted">None yet</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState icon="users" title="No signed-in wishlist customers yet" description="Signed-in customers who save items will appear here with their Shopify lifetime spend and order counts." />}
          {(report.after || report.hasNext) && (
            <div className="report-pagination">
              {report.after && <Link className="report-btn" to="/app/customer-value">First page</Link>}
              {report.hasNext && <Link className="report-btn" to={`?after=${encodeURIComponent(report.next)}`}>Next 50 wishlist owners</Link>}
            </div>
          )}
        </Card>

        <Notes summary="How customer value is measured">
          <p>Shows Shopify lifetime spend and order counts alongside wishlist-attributed purchases (after refunds) for up to 50 signed-in customers per page. Currencies stay separate.</p>
          <p>Shopify lifetime spend and order counts describe past purchases across the store. They are not predicted future customer value, profit, or campaign-attributed revenue. Mean spend per order divides those Shopify aggregates. Repeat purchaser share describes customers on this page with at least two lifetime orders among those with any orders; it is not a time-based retention rate. Wishlist paid values use recorded refunds and may cover a shorter history. Figures cover this page only, up to 50 wishlist owners, and exclude guests. Currencies remain separate.</p>
        </Notes>
      </div>
    </s-page>
  );
}

// Sort key; unavailable values go to the bottom.
function sortValue(row, column) {
  const value = Number(row[column]);
  return row[column] == null || !Number.isFinite(value) ? -1 : value;
}
