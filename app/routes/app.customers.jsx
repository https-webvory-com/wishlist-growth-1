/* global process */
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { Form, Link, useLoaderData, useNavigate, useNavigation } from "react-router";
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import styles from "../styles/analytics.css?url";
import { EmptyState } from "../components/EmptyState.js";
import { AdminDownload } from "../components/AdminDownload";
import { Card, Metrics, Notes, ReportHeader, StatusChip, formatCount, formatDay, formatMoney } from "../components/ReportKit";
import db from "../db.server";
import { loadCustomers } from "../utils/customers.server";
import { roadmapEnabledForShop } from "../utils/launch-mode";
import { csv } from "../utils/reports";

export const links = () => [{ rel: "stylesheet", href: styles }];

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const report = await loadCustomers(db, admin, session.shop, params, { groupsEnabled: roadmapEnabledForShop(session.shop, process.env) });
  if (report.download) {
    return new Response(csv(report.download), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="wishlist-customers.csv"', "Cache-Control": "private, no-store" } });
  }
  return report;
};

export default function Customers() {
  const data = useLoaderData();
  const navigation = useNavigation();
  const loading = navigation.state === "loading" && navigation.location?.pathname === "/app/customers";
  const link = (changes = {}) => {
    const next = { search: data.search, group: data.group, sort: data.sort, page: String(data.page), ...changes };
    const params = new URLSearchParams(Object.entries(next).filter(([key, value]) => value && !(key === "group" && value === "all") && !(key === "sort" && value === "saved") && !(key === "page" && value === "1")));
    return `?${params}`;
  };
  const exportHref = `?${new URLSearchParams({ download: "csv", ...(data.group !== "all" ? { group: data.group } : {}), ...(data.search ? { search: data.search } : {}) })}`;
  const groupLabel = Object.fromEntries((data.groups || []).map(group => [group.key, group.label]));

  return (
    <s-page inlineSize="large" heading="Customers">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Customers" subtitle="Signed-in shoppers with a wishlist: what they saved, what they bought, and who is ready to buy." />
        {data.truncated && <s-banner tone="warning">Your store has more wishlists than this page reads at once, so counts may be incomplete and export is turned off.</s-banner>}
        {data.contactsUnavailable && <s-banner tone="warning">Shopify did not return customer names right now. Customer IDs are shown instead; refresh to try again.</s-banner>}

        <Metrics items={[
          { label: "Customers with a wishlist", value: formatCount(data.totals.customers), tone: "wishlists", explain: "Signed-in shoppers who have saved at least one item. Guests are not included." },
          { label: "Items saved", value: formatCount(data.totals.saved), tone: "saves", hint: data.totals.customers ? `${(data.totals.saved / data.totals.customers).toFixed(1)} per customer` : null },
          { label: "Bought from wishlist", value: formatCount(data.totals.buyers), tone: "orders", hint: data.totals.customers ? `${Math.round(data.totals.buyers / data.totals.customers * 100)}% of these customers` : null, explain: "Customers who bought at least one item they had saved." },
          ...(data.groupsEnabled ? [{ label: "Ready to buy", value: formatCount(data.totals.readyToBuy), tone: "carts", hint: "3+ saved items or added to cart", explain: "Customers with 3 or more saved items, or a saved item they added to cart, in the last 90 days." }] : []),
        ]} />

        <Card title="Your wishlist customers" sub={data.groupsEnabled ? "Pick a group, search, or click a customer to see what they saved." : "Search, or click a customer to see what they saved."} actions={data.groupsEnabled && !data.truncated && data.total > 0 ? <AdminDownload className="report-export-btn" href={exportHref}>Export CSV</AdminDownload> : null}>
          {data.groups.length > 0 && (
            <div className="rp-pills" role="group" aria-label="Customer groups">
              {data.groups.map(group => (
                <Link key={group.key} className={`rp-pill${data.group === group.key ? " is-active" : ""}`} aria-current={data.group === group.key ? "true" : undefined} title={group.hint} to={link({ group: group.key, page: "1" })} preventScrollReset>
                  {`${group.label} `}<span>{formatCount(data.counts[group.key])}</span>
                </Link>
              ))}
            </div>
          )}
          <Form method="get" className="rp-table-tools" key={data.search}>
            <label className="rp-search"><span className="visually-hidden">Search customers</span><input type="search" name="search" placeholder="Search by name, email or customer ID" defaultValue={data.search} /></label>
            {data.group !== "all" && <input type="hidden" name="group" value={data.group} />}
            {data.sort !== "saved" && <input type="hidden" name="sort" value={data.sort} />}
            <button type="submit" className="report-btn">Search</button>
            {data.search && <Link className="rp-clear" to={link({ search: "", page: "1" })}>Clear</Link>}
            <span className="rp-muted">{formatCount(data.total)} customer{data.total === 1 ? "" : "s"}</span>
          </Form>
          {data.searchError && <p className="rp-note">Shopify search is not available right now. Try again in a moment.</p>}

          {data.rows.length === 0 ? (
            data.totals.customers === 0
              ? <EmptyState icon="users" title="No wishlist customers yet" description="Signed-in shoppers appear here as soon as they save their first item." />
              : <p className="rp-muted">No customers match{data.search ? ` “${data.search}”` : ""} in this group.</p>
          ) : (
            <div className={`table-responsive${loading ? " rp-loading" : ""}`} aria-busy={loading}>
              <table className="luxury-table rp-table rp-click-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <SortLink label="Saved" column="saved" sort={data.sort} to={link({ sort: "saved", page: "1" })} />
                    <SortLink label="Bought" column="bought" sort={data.sort} to={link({ sort: "bought", page: "1" })} />
                    <SortLink label="Last active" column="recent" sort={data.sort} to={link({ sort: "recent", page: "1" })} />
                    {data.groupsEnabled && <th>Group</th>}
                    <th><span className="visually-hidden">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map(row => (
                    <tr key={row.customerId} className={data.customer === row.customerId ? "is-open" : undefined}>
                      <td>
                        <Link className="rp-customer-cell" to={link({ customer: row.customerId })} preventScrollReset>
                          <span className="rp-avatar" aria-hidden="true">{initials(row.name, row.customerId)}</span>
                          <span className="rp-product-text"><span className="rp-product-title">{row.name || `Customer #${row.customerId}`}</span><span className="rp-product-variant">{row.email || `ID ${row.customerId}`}</span></span>
                        </Link>
                      </td>
                      <td><strong className="tone-saves">{formatCount(row.saved)}</strong></td>
                      <td>{row.bought ? <strong>{formatCount(row.bought)}</strong> : <span className="rp-muted-inline">—</span>}</td>
                      <td>{formatDay(row.lastActive)}</td>
                      {data.groupsEnabled && <td>{mainGroup(row.groups) ? <StatusChip tone={GROUP_TONES[mainGroup(row.groups)]}>{groupLabel[mainGroup(row.groups)]}</StatusChip> : <span className="rp-muted-inline">—</span>}</td>}
                      <td><Link className="rp-row-open" to={link({ customer: row.customerId })} preventScrollReset aria-label={`Open ${row.name || `customer ${row.customerId}`}`}>View →</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.pages > 1 && (
            <div className="report-pagination">
              <span className="rp-muted">Page {data.page} of {data.pages}</span>
              {data.page > 1 && <Link className="report-btn" to={link({ page: String(data.page - 1) })}>← Previous</Link>}
              {data.page < data.pages && <Link className="report-btn" to={link({ page: String(data.page + 1) })}>Next →</Link>}
            </div>
          )}
        </Card>

        <Notes summary="How customers and groups are counted">
          <p>Only signed-in shoppers with a wishlist are listed; guests have no Shopify customer record. Names and emails are read from Shopify for the customers on screen and are not stored by the app.</p>
          <p>“Bought” counts wishlist items later bought (all time). Groups use the last 90 days of wishlist activity: Ready to buy = 3 or more saved items, or a saved item added to cart; Saved, not bought = saved items and no paid purchase; Active this week = activity in the last 7 days; Came back = active on 2 or more days; VIP = 3 or more paid purchases. A customer can be in several groups. The export lists customer IDs and counts, not names or emails.</p>
        </Notes>
      </div>
      {data.detail && <CustomerDrawer detail={data.detail} closeTo={link({ customer: "" })} groupLabel={groupLabel} />}
    </s-page>
  );
}

const GROUP_ORDER = ["vip", "high-intent", "recent", "repeat", "without-purchase"];
const GROUP_TONES = { vip: "good", "high-intent": "warning", recent: "neutral", repeat: "neutral", "without-purchase": "neutral" };
const mainGroup = groups => GROUP_ORDER.find(key => groups.includes(key)) || null;

function initials(name, id) {
  const parts = String(name || "").split(/\s+/).filter(Boolean);
  return parts.length ? parts.slice(0, 2).map(part => part[0].toUpperCase()).join("") : String(id).slice(-2);
}

function SortLink({ label, column, sort, to }) {
  const active = sort === column;
  return (
    <th aria-sort={active ? "descending" : undefined}>
      <Link className={`rp-sort${active ? " is-active" : ""}`} to={to} preventScrollReset>{label}<span aria-hidden="true">{active ? " ↓" : ""}</span></Link>
    </th>
  );
}
SortLink.propTypes = { label: PropTypes.string.isRequired, column: PropTypes.string.isRequired, sort: PropTypes.string.isRequired, to: PropTypes.string.isRequired };

// Side panel with one customer's saved items and wishlist purchases.
function CustomerDrawer({ detail, closeTo, groupLabel }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("saved");
  useEffect(() => {
    const onKey = event => { if (event.key === "Escape") navigate(closeTo, { preventScrollReset: true }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, closeTo]);
  // While the panel is open the page behind it must not scroll.
  useEffect(() => {
    const nodes = [document.documentElement, document.body];
    const before = nodes.map(node => node.style.overflow);
    nodes.forEach(node => { node.style.overflow = "hidden"; });
    return () => nodes.forEach((node, index) => { node.style.overflow = before[index]; });
  }, []);
  const list = tab === "saved" ? detail.items : detail.purchases;
  return (
    <div className="rp-drawer-layer">
      <Link className="rp-drawer-backdrop" to={closeTo} preventScrollReset aria-label="Close customer details" tabIndex={-1} />
      <aside className="rp-drawer" role="dialog" aria-modal="true" aria-labelledby="customer-drawer-title">
        <div className="rp-drawer-head">
          <span className="rp-avatar rp-avatar--lg" aria-hidden="true">{initials(detail.name, detail.customerId)}</span>
          <div className="rp-drawer-who">
            <h2 id="customer-drawer-title">{detail.name || `Customer #${detail.customerId}`}</h2>
            <p>{detail.email || `Customer ID ${detail.customerId}`}</p>
          </div>
          <Link className="rp-drawer-close" to={closeTo} preventScrollReset aria-label="Close">×</Link>
        </div>
        {detail.summary && (
          <div className="rp-drawer-stats">
            <div><strong>{formatCount(detail.summary.saved)}</strong><span>Saved</span></div>
            <div><strong>{formatCount(detail.summary.bought)}</strong><span>Bought</span></div>
            <div><strong>{formatDay(detail.summary.lastActive)}</strong><span>Last active</span></div>
          </div>
        )}
        {detail.summary?.groups?.some(key => groupLabel[key] && key !== "all") && (
          <div className="rp-drawer-groups">{detail.summary.groups.filter(key => groupLabel[key]).map(key => <StatusChip key={key} tone={GROUP_TONES[key] || "neutral"}>{groupLabel[key]}</StatusChip>)}</div>
        )}
        <a className="report-btn rp-drawer-shopify" href={`shopify://admin/customers/${detail.customerId}`} target="_top">Open in Shopify</a>
        <div className="rp-drawer-tabs" role="tablist">
          {[["saved", "Saved items", detail.items.length], ["bought", "Bought", detail.purchases.length]].map(([key, label, count]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={`rp-drawer-tab${tab === key ? " is-active" : ""}`} onClick={() => setTab(key)}>{label} <span>{count}</span></button>
          ))}
        </div>
        <div className="rp-drawer-list" role="tabpanel">
          {detail.missing && <p className="rp-muted">This customer no longer has a wishlist.</p>}
          {!detail.missing && list.length === 0 && <p className="rp-muted">{tab === "saved" ? "Nothing saved right now." : "No wishlist purchases yet."}</p>}
          {list.map((item, index) => (
            <div className="rp-drawer-item" key={`${item.variantId}-${index}`}>
              {item.image ? <img className="product-thumbnail" src={item.image} alt="" loading="lazy" width="44" height="44" /> : <span className="product-thumbnail product-thumbnail--empty" aria-hidden="true" />}
              <span className="rp-product-text">
                <span className={`rp-product-title${item.title ? "" : " is-unknown"}`}>{item.title || `Variant ${item.variantId}`}</span>
                <span className="rp-product-variant">{[item.variant, tab === "saved" ? `Saved ${formatDay(item.savedAt)}` : `Bought ${formatDay(item.at)}`].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="rp-drawer-price">{tab === "saved" ? (item.price != null ? formatMoney(item.price, detail.currency) : "") : (item.amount != null ? formatMoney(item.amount, item.currency) : "")}</span>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
CustomerDrawer.propTypes = { detail: PropTypes.object.isRequired, closeTo: PropTypes.string.isRequired, groupLabel: PropTypes.object.isRequired };

export const headers = (headersArgs) => boundary.headers(headersArgs);
