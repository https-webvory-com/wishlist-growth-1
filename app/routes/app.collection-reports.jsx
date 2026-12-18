import { EmptyState } from "../components/EmptyState.js";
import { Link, useLoaderData } from "react-router";
import { useState } from "react";
import { Card, Downloads, Meter, Metrics, Notes, PeriodBar, ReportHeader, ReportSkeleton, SortHeader, formatCount, moneyList, usePendingPeriod } from "../components/ReportKit";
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
  const report = { days: window.days, asOf: params.get("asOf"), collections: summarizeCollections(base.products, mapping.membership), incomplete: mapping.incomplete, mapped: mapping.productsMapped, requested: mapping.productsRequested, productsTruncated: base.productsTruncated, productLimit: base.productLimit, productViewsFrom: base.productViewsFrom || null };
  if (params.has("download")) {
    if (report.incomplete) throw new Response("Collection membership is incomplete; export is unavailable. Try again or choose a shorter reporting period.", { status: 409 });
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, "collections");
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-collections-${window.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}
export default function CollectionReports() {
  const report = useLoaderData();
  const [pending, setPending] = usePendingPeriod(`${report.days}-${report.asOf || ""}`);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("adds");
  const [limit, setLimit] = useState(25);
  const collections = report.collections || [];
  const exportQuery = new URLSearchParams({ days: String(report.days), download: "collections", ...(report.asOf ? { asOf: report.asOf } : {}) });
  const needle = query.trim().toLowerCase();
  const rows = collections.filter(row => !needle || String(row.title || "").toLowerCase().includes(needle)).sort((a, b) => b[sort] - a[sort] || b.adds - a.adds);
  const maxAdds = Math.max(1, ...collections.map(row => row.adds));
  const top = collections[0];
  const pick = column => { setSort(column); setLimit(25); };

  return (
    <s-page inlineSize="large" heading="Collections">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Collections" subtitle="Which of your collections shoppers save from, and which ones turn saves into sales.">
          <Link className="rp-head-link" to="/app/reports">← Wishlist reports</Link>
        </ReportHeader>
        <PeriodBar days={report.days} pending={pending} onPick={setPending} />
        {report.productsTruncated && <s-banner tone="info">Collections are counted from the {report.productLimit.toLocaleString("en-US")} most-saved products and the most-bought ones in this period, so less active products are not included.</s-banner>}
        {report.productViewsFrom && <s-banner tone="info">Views per product are kept for 180 days, so collection views count from {report.productViewsFrom.slice(0, 10)}. Saves, carts and orders cover the whole period.</s-banner>}
        {report.incomplete && <s-banner tone="warning">Collection data is incomplete. Mapped {report.mapped} of {report.requested} products; membership pages may also be partial. Export is disabled. Try again or use a shorter period.</s-banner>}

        {pending ? <ReportSkeleton /> : <>
          {collections.length > 0 && (
            <Metrics items={[
              { label: "Collections with activity", value: formatCount(collections.length), tone: "views", explain: "Collections that contain at least one product shoppers viewed or saved in this period." },
              { label: "Most saved collection", value: top.title || "Untitled", tone: "saves", hint: `${formatCount(top.adds)} saves · ${formatCount(top.products)} products` },
              { label: "Best at turning saves into sales", value: bestConverter(collections)?.title || "—", tone: "orders", hint: bestConverter(collections) ? `${bestConverter(collections).conversion}% of saves bought` : "Needs at least 5 saves" },
            ]} />
          )}

          <Card title="Collection performance" sub="A product in several collections counts in each of them." actions={!report.incomplete && collections.length > 0 ? <Downloads href={`?${exportQuery}`} /> : null}>
            {collections.length === 0 ? <EmptyState icon="folder" title="No collection activity in this period" description="Collection metrics will appear once shoppers view or save products in your Shopify collections." /> : <>
              {collections.length > 8 && (
                <div className="rp-table-tools">
                  <label className="rp-search"><span className="visually-hidden">Search collections</span><input type="search" placeholder="Search collections" value={query} onChange={event => { setQuery(event.target.value); setLimit(25); }} /></label>
                  <span className="rp-muted">{formatCount(rows.length)} collection{rows.length === 1 ? "" : "s"} · click a column to sort</span>
                </div>
              )}
              <div className="table-responsive top-products-scroll">
                <table className="luxury-table rp-table">
                  <thead>
                    <tr>
                      <th>Collection</th>
                      <SortHeader label="Saved" column="adds" sort={sort} onSort={pick} />
                      <SortHeader label="Added to cart" column="carts" sort={sort} onSort={pick} />
                      <SortHeader label="Bought" column="purchases" sort={sort} onSort={pick} />
                      <SortHeader label="Saved → bought" column="conversion" sort={sort} onSort={pick} />
                      <th>Paid value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, limit).map(row => (
                      <tr key={row.collectionId}>
                        <td><span className="rp-product-text"><span className="rp-product-title">{row.title || "Untitled collection"}</span><span className="rp-product-variant">{formatCount(row.products)} product{row.products === 1 ? "" : "s"} with activity</span></span></td>
                        <td><span className="rp-inline-bar"><Meter value={(row.adds / maxAdds) * 100} tone="saves" label={`${row.adds} saves`} /><strong className="tone-saves">{formatCount(row.adds)}</strong></span></td>
                        <td>{formatCount(row.carts)}</td>
                        <td>{formatCount(row.purchases)}</td>
                        <td><span className="rp-inline-bar"><Meter value={row.conversion} label={`${row.conversion}% of saves were bought`} />{row.conversion}%</span></td>
                        <td>{moneyList(row.netRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className="rp-muted">No collection matches “{query}”.</p>}
              {rows.length > limit && <button type="button" className="rp-more" onClick={() => setLimit(value => value + 25)}>Show {Math.min(25, rows.length - limit)} more</button>}
            </>}
          </Card>
        </>}

        <Notes summary="How collection attribution works">
          <p>Products are grouped by their current Shopify collections (a product in multiple collections appears in each, so collection totals shouldn&apos;t be summed). Paid values reflect refunds and cancellations, with currencies shown separately.</p>
        </Notes>
      </div>
    </s-page>
  );
}

// The collection that turns the largest share of saves into purchases (5 saves or more).
function bestConverter(collections) {
  return collections.filter(row => row.adds >= 5 && row.purchases > 0).sort((a, b) => b.conversion - a.conversion || b.adds - a.adds)[0] || null;
}
