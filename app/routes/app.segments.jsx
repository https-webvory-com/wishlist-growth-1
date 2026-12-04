import { AdminDownload } from "../components/AdminDownload";
import { Form, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { SEGMENTS, segmentWishlists } from "../utils/segments";
import { csv } from "../utils/reports";
import styles from "../styles/analytics.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request), now = new Date();
  const url = new URL(request.url), segment = url.searchParams.get("segment") || "wishlist";
  if (!SEGMENTS.includes(segment)) throw new Response("Unknown segment", { status: 400 });
  const [owners, events] = await Promise.all([
    db.wishlist.findMany({ where: { shop: session.shop }, orderBy: { id: "asc" }, take: 5001, select: { id: true, customerId: true, _count: { select: { items: true } } } }),
    db.analytics.findMany({ where: { shop: session.shop, createdAt: { gte: new Date(now.getTime() - 90 * 86400000), lte: now } }, orderBy: { createdAt: "desc" }, take: 20001, select: { wishlistId: true, eventType: true, createdAt: true, netRevenue: true } }),
  ]);
  const truncated = owners.length > 5000 || events.length > 20000;
  const all = segmentWishlists(owners.slice(0, 5000), events.slice(0, 20000), now), rows = all.filter(row => row.segments.includes(segment));
  if (url.searchParams.has("download")) {
    if (truncated) throw new Response("This sample is incomplete. Narrow the data before exporting an audience.", { status: 409 });
    return new Response(csv([["Wishlist ID", "Shopify customer ID", "Saved products", "Cart events (90 days)", "Retained paid events (90 days)", "Active UTC days", "Segment"], ...rows.map(row => [row.wishlistId, row.customerId, row.saved, row.carts, row.paidEvents, row.activeDays, segment])]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="wishlist-segment.csv"', "Cache-Control": "private, no-store" } });
  }
  return { segment, rows: rows.slice(0, 100), total: rows.length, truncated, counts: Object.fromEntries(SEGMENTS.map(key => [key, all.filter(row => row.segments.includes(key)).length])) };
}
export default function Segments() {
  const { segment, rows, total, truncated, counts } = useLoaderData();
  return <s-page inlineSize="large" heading="Audience Segments"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Customer Audiences</h1><p className="dashboard-subtitle">Review buying intent before planning your next campaign.</p></div>
    <s-banner tone="info">Segments use current saved products and the last 90 days of app activity. High intent means three saved products or a saved product with a cart event. VIP means at least three observed retained paid events; repeat means activity on two UTC days. These are app signals, not customer lifetime value or marketing consent. No advertising account is synchronized by this page.</s-banner>
    {truncated && <s-banner tone="warning">This bounded sample is incomplete. Counts may be partial and exports are disabled.</s-banner>}
    <div className="report-toolbar"><Form method="get" className="report-filter-form"><label className="report-filter-label" htmlFor="audience-segment">Audience</label><div style={{ minWidth: "200px" }}><CustomSelect id="audience-segment" name="segment" defaultValue={segment} options={SEGMENTS.map(key => ({ value: key, label: `${key} (${counts[key]})` }))} /></div><button type="submit" className="report-btn report-btn--primary">Apply</button></Form></div>
    <p>{total} matching wishlists. Showing up to 100. {!truncated && <AdminDownload href={`?segment=${segment}&download=csv`}>Export CSV</AdminDownload>}</p>
    <div className="table-card">{rows.length > 0 ? <div className="table-responsive"><table className="luxury-table"><thead><tr><th>Wishlist</th><th>Shopify customer ID</th><th>Saved</th><th>Cart events</th><th>Retained paid events</th><th>Active days</th></tr></thead><tbody>{rows.map(row => <tr key={row.wishlistId}><td>{row.wishlistId}</td><td>{row.customerId || "Guest"}</td><td>{row.saved}</td><td>{row.carts}</td><td>{row.paidEvents}</td><td>{row.activeDays}</td></tr>)}</tbody></table></div> : <EmptyState icon="users" title="No wishlists match this audience" description="No wishlists match the selected audience segment right now. Try switching segments above." />}</div>
  </div></s-page>;
}
