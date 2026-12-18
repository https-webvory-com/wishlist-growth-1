import { AdminDownload } from "../components/AdminDownload";
import { EmptyState } from "../components/EmptyState.js";
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Form, Link, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { csv, loadReports, previousTotals, reportRows, reportWindow, screenReport } from "../utils/reports";
import styles from "../styles/analytics.css?url";
import { spreadsheet } from "../utils/spreadsheet.server";
export const links = () => [{ rel: "stylesheet", href: styles }];

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const period = reportWindow(params);
  const download = params.get("download");
  // The screen also compares with the period before; downloads skip that query. A failure
  // there only hides the comparison.
  const [report, previous] = await Promise.all([
    loadReports(db, session.shop, period),
    download ? null : previousTotals(db, session.shop, period).catch(error => {
      console.error("[Reports] Unable to load the previous period:", error);
      return null;
    }),
  ]);
  if (download) {
    const format = params.get("format") || "csv";
    if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, download);
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-${download}-${report.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return { ...screenReport(report), previous };
}

export default function Reports() {
  const report = useLoaderData();
  const [tab, setTab] = useState("funnel");
  const [pendingDays, setPendingDays] = useState(null);
  // A new period has arrived: stop dimming the page.
  useEffect(() => { setPendingDays(null); }, [report.asOf, report.days]);

  const days = Number(report.days) || 30;
  const totals = report.totals || {};
  const previous = report.previous || null;
  const catalog = report.catalog || {};
  const trendDays = report.trend?.days || [];
  const downloadUrl = (type, format = "csv") => `?${new URLSearchParams({ days: String(report.days), download: type, format, ...(report.asOf ? { asOf: report.asOf } : {}) })}`;
  const productFor = (variantId, fallback) => {
    const known = catalog[variantId];
    if (known) return known;
    return { title: fallback && fallback !== variantId ? fallback : "Product not in any wishlist now", variant: null, image: null, unknown: !fallback || fallback === variantId };
  };

  const cutoff = report.asOf ? `${rangeDate(report.asOf.slice(0, 10), true)}, ${report.asOf.slice(11, 16)} UTC` : null;

  const kpis = [
    { key: "views", tone: "views", icon: "eye", label: "Product views", value: totals.VIEW || 0, previous: previous?.VIEW, explain: "How many times shoppers opened a product page (once per product per visit) while the wishlist app was on your store. Search engines and other bots are not counted. Views are counted in whole days (UTC)." },
    { key: "saves", tone: "saves", icon: "heart", label: "Saved to wishlist", value: totals.ADD || 0, previous: previous?.ADD, explain: "Every time a shopper tapped the wishlist button to save a product." },
    { key: "carts", tone: "carts", icon: "cart", label: "Added to cart", value: totals.ADD_TO_CART || 0, previous: previous?.ADD_TO_CART, explain: "Saved products a shopper added to the cart from the wishlist page. Adding the same product from its product page is not counted here." },
    { key: "orders", tone: "orders", icon: "bag", label: "Purchases", value: totals.PURCHASE || 0, previous: previous?.PURCHASE, explain: "Orders containing a product the shopper added to the cart from their wishlist page. Buying a saved product another way is not counted here." },
  ];

  const TABS = [
    ["funnel", "Overview", "chart"],
    ["products", "Products", "box"],
    ["customers", "Shoppers", "users"],
    ["inventory", "Restock", "alert"],
  ];

  return (
    <s-page inlineSize="large" heading="Wishlist Reports">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Wishlist reports</h1>
            <p className="dashboard-subtitle">What shoppers save, what they buy, and what to restock.</p>
          </div>
        </div>

        <div className="dash-toolbar">
          <span className="dash-toolbar-label">Showing</span>
          <Form method="get" className="period-segmented" role="group" aria-label="Reporting period">
            {[7, 30, 90, 365].map(value => (
              <button key={value} type="submit" name="days" value={String(value)} className={`period-seg-btn${(pendingDays || days) === value ? " is-active" : ""}`} onClick={() => setPendingDays(value)}>{value === 365 ? "1 Year" : `${value}D`}</button>
            ))}
          </Form>
          <span className="period-caption">{pendingDays ? "Loading…" : `Last ${days === 365 ? "12 months" : `${days} days`}${previous ? " · compared with the period before" : ""}`}</span>
        </div>

        <div className="rp-tabs" role="group" aria-label="Report section filter">
          {TABS.map(([key, label, icon]) => (
            <button key={key} type="button" className={`rp-tab${tab === key ? " is-active" : ""}`} aria-pressed={tab === key} onClick={() => setTab(key)}>
              <Icon name={icon} />{label}
            </button>
          ))}
        </div>

        {pendingDays ? <ReportsSkeleton /> : <div className="rp-body">

          {tab === "funnel" && <>
            <div className="kpi-grid">
              {kpis.map(kpi => (
                <div key={kpi.key} className={`kpi-card kpi-card--${kpi.tone}`}>
                  <div className="kpi-top">
                    <span className="kpi-icon"><Icon name={kpi.icon} /></span>
                    <span className="kpi-label">{kpi.label}</span>
                    <InfoTip id={`rp-tip-${kpi.key}`} label={kpi.label} text={kpi.explain} />
                  </div>
                  <div className="kpi-main">
                    <span className="kpi-value">{formatCount(kpi.value)}</span>
                    <Sparkline values={trendDays.map(day => day[kpi.key])} color={SERIES.find(series => series.key === kpi.key).color} />
                  </div>
                  <Delta current={kpi.value} previous={kpi.previous} />
                </div>
              ))}
            </div>

            <div className="dashboard-layout dashboard-row">
              <section className="table-card">
                <div className="card-title-bar">
                  <h2 className="panel-title">Activity by day</h2>
                  <span className="panel-badge panel-badge--muted">Per day (UTC)</span>
                </div>
                {trendDays.length
                  ? <TrendChart days={trendDays} />
                  : <p className="rp-muted">{report.trend === null ? "This period has more than 20,000 shopper actions (saves, carts, orders, removals), so the daily chart is hidden. Choose a shorter period to see it." : "The daily chart appears once there is activity in this period."}</p>}
              </section>
              <section className="sidebar-card">
                <div className="card-title-bar">
                  <h2 className="panel-title">Conversion funnel</h2>
                  <InfoTip id="rp-tip-funnel" label="Conversion funnel" text="Event counts in this period, not unique shoppers. Purchases of products saved earlier also count, so a step can be above 100%." />
                </div>
                <Funnel totals={totals} />
              </section>
            </div>

            {report.cohorts && <JourneyCard cohorts={report.cohorts} downloadUrl={downloadUrl} />}
          </>}

          {tab === "products" && <ProductsTab products={report.products || []} truncatedAt={report.productsTruncated ? report.productLimit : 0} viewsFrom={report.productViewsFrom || null} productFor={productFor} downloadUrl={downloadUrl} />}
          {tab === "customers" && <ShoppersTab customers={report.customers || []} groups={report.customerGroups} total={report.customerTotal} perGroup={report.customersTruncated ? report.shoppersPerGroup : 0} downloadUrl={downloadUrl} />}
          {tab === "inventory" && <RestockTab inventory={report.inventory || []} optionDemand={report.optionDemand || []} unclassified={report.unclassifiedDemand || 0} truncatedAt={report.stockTruncated ? report.stockLimit : 0} productFor={productFor} downloadUrl={downloadUrl} />}

          <details className="report-methodology">
            <summary>How these numbers are counted</summary>
            {cutoff && <p>Data up to {cutoff}. Downloads use the same cutoff.</p>}
            <p>Funnel figures compare event counts in this period, not a cohort of unique shoppers. Repeat events and purchases from older saves can produce rates above 100%. Captured order values include unpaid orders. Paid values use the latest observed payment and refund state, excluding cancellations. Blank amounts are unknown; partial payments and ambiguous edits are excluded. Inventory is the last webhook snapshot. Daily saves are an observed rate, not an AI forecast.</p>
          </details>
        </div>}
      </div>
    </s-page>
  );
}

// Grey placeholder in the page's shape while a new period loads.
function ReportsSkeleton() {
  const bar = (width, height = 12, extra = "") => <span className={`skel ${extra}`} style={{ width, height }} />;
  return (
    <div className="dash-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Loading the selected period…</span>
      <div className="kpi-grid" aria-hidden="true">
        {[0, 1, 2, 3].map(index => (
          <div key={index} className="kpi-card skel-card">
            <div className="kpi-top">{bar(38, 38, "skel-icon")}{bar("45%", 12)}</div>
            <div className="kpi-main">{bar(70, 30)}{bar(100, 28)}</div>
            {bar("40%", 10)}
          </div>
        ))}
      </div>
      <div className="dashboard-layout dashboard-row" aria-hidden="true">
        <div className="table-card skel-card">
          {bar(170, 18)}
          <div className="skel-chart">{[38, 62, 45, 80, 55, 70, 48, 90, 66, 74, 52, 85].map((height, index) => <span key={index} className="skel skel-col" style={{ height: `${height}%` }} />)}</div>
        </div>
        <div className="sidebar-card skel-card">
          {bar(150, 18)}
          {[100, 70, 45, 25].map(width => <div key={width} className="skel-funnel">{bar("40%", 11)}{bar(`${width}%`, 10, "skel-pill")}</div>)}
        </div>
      </div>
      <div className="table-card skel-card" aria-hidden="true">
        {bar(200, 18)}
        {[0, 1, 2].map(index => <div key={index} className="skel-row">{bar(48, 48, "skel-thumb")}<span className="skel-row-text">{bar("60%", 12)}{bar("30%", 10)}</span>{bar(60, 12)}</div>)}
      </div>
    </div>
  );
}

// ───────── Formatting ─────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2026-11-03" -> "Nov 3" or "Nov 3, 2026"; plain string work so server and browser agree.
const rangeDate = (value, withYear) => `${MONTHS[Number(value.slice(5, 7)) - 1]} ${Number(value.slice(8, 10))}${withYear ? `, ${value.slice(0, 4)}` : ""}`;
const formatCount = value => Number(value || 0).toLocaleString("en-US");
const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);
// A small share that is not zero reads "<1%", not "0%".
const shareText = (part, whole) => { const value = share(part, whole); return value == null ? "—" : value === 0 && part > 0 ? "<1%" : `${value}%`; };

// Fixed "en-US" formatting keeps the server and the first browser render identical.
function formatMoney(amount, currency) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  if (!currency) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}
// Paid value after refunds; one amount per currency, never added across currencies.
const paidValue = row => (row.netRevenue || []).filter(total => Number(total.amount) !== 0).map(total => formatMoney(total.amount, total.currency)).join(" + ") || "—";

function sizedImage(url, width) {
  if (typeof url !== "string" || !url.includes("cdn.shopify.com")) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("width", String(width));
    return parsed.toString();
  } catch {
    return url;
  }
}

// ───────── Small parts ─────────

const ICONS = {
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
  cart: <><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" /></>,
  bag: <><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>,
  box: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" /></>,
  check: <path d="M20 6L9 17l-5-5" />,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5M12 15V3" /></>,
};
function Icon({ name }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
}

function InfoTip({ id, label, text }) {
  return (
    <span className="info-tip">
      <button type="button" className="info-tip-btn" aria-label={`What is ${label}?`} aria-describedby={id}>?</button>
      <span role="tooltip" id={id} className="info-tip-text">{text}</span>
    </span>
  );
}

function Delta({ current, previous }) {
  if (previous == null) return null;
  if (previous === 0) return current > 0 ? <span className="kpi-delta is-up">New this period</span> : <span className="kpi-delta">No change</span>;
  // Almost nothing before (tracking just started): a percentage would be huge and meaningless.
  if (previous < 20 && current >= previous * 10) return <span className="kpi-delta is-up">New this period</span>;
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return <span className="kpi-delta">No change</span>;
  const amount = change >= 1000 ? `${formatCount(Math.round(current / previous))}×` : `${Math.abs(change)}%`;
  return (
    <span className={`kpi-delta ${change > 0 ? "is-up" : "is-down"}`}>
      <span aria-hidden="true">{change > 0 ? "▲" : "▼"}</span> {amount} <span className="kpi-delta-note">vs period before</span>
    </span>
  );
}

function Downloads({ type, label, downloadUrl }) {
  return (
    <div className="report-export-actions" role="group" aria-label={`Download ${label}`}>
      <AdminDownload className="report-export-btn" href={downloadUrl(type)}>Download CSV</AdminDownload>
      <AdminDownload className="report-export-btn" href={downloadUrl(type, "xlsx")}>Download Excel</AdminDownload>
    </div>
  );
}

function ProductCell({ product }) {
  return (
    <div className="product-cell">
      {product.image
        ? <img src={sizedImage(product.image, 96)} alt="" className="product-thumbnail" loading="lazy" width="40" height="40" />
        : <span className="product-thumbnail product-thumbnail--empty" aria-hidden="true" />}
      <span className="rp-product-text">
        <span className={`rp-product-title${product.unknown ? " is-unknown" : ""}`}>{product.title}</span>
        {product.variant && <span className="rp-product-variant">{product.variant}</span>}
      </span>
    </div>
  );
}

// ───────── Charts ─────────

const SERIES = [
  { key: "views", label: "Product views", color: "#64748b" },
  { key: "saves", label: "Saved to wishlist", color: "#5b4fe9" },
  { key: "carts", label: "Added to cart", color: "#f47230" },
  { key: "orders", label: "Purchased", color: "#00b894" },
];

function Sparkline({ values, color }) {
  if (!values || values.length < 2 || !values.some(Boolean)) return null;
  const width = 120, height = 32, max = Math.max(1, ...values);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * width},${height - 2 - (value / max) * (height - 4)}`);
  return (
    <svg className="kpi-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${height} ${points.join(" ")} ${width},${height}`} fill={color} opacity="0.12" />
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function TrendChart({ days }) {
  const [hover, setHover] = useState(null);
  // Views are usually far higher than saves, so they start hidden to keep the other lines readable.
  const [hidden, setHidden] = useState(["views"]);
  const visible = SERIES.filter(series => !hidden.includes(series.key));
  const toggle = key => setHidden(list => list.includes(key) ? list.filter(item => item !== key) : list.length < SERIES.length - 1 ? [...list, key] : list);
  const width = 640, height = 220, left = 36, right = 12, top = 12, bottom = 28;
  const max = Math.max(1, ...days.flatMap(day => visible.map(series => day[series.key])));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const ceiling = Math.ceil(max / step) * step;
  const x = index => left + (days.length === 1 ? 0 : (index / (days.length - 1)) * (width - left - right));
  const y = value => top + (1 - value / ceiling) * (height - top - bottom);
  const ticks = [...new Set([0, 0.25, 0.5, 0.75, 1].map(f => Math.round(ceiling * f)))];
  const labelIndexes = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];
  const onMove = event => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * width;
    const index = Math.round(((position - left) / (width - left - right)) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, index)));
  };
  const sums = Object.fromEntries(SERIES.map(series => [series.key, days.reduce((sum, day) => sum + day[series.key], 0)]));
  const active = hover == null ? null : days[hover];
  return (
    <div className="trend-chart">
      <ul className="trend-legend">
        {SERIES.map(series => (
          <li key={series.key}>
            <button type="button" className={`trend-legend-btn${hidden.includes(series.key) ? " is-off" : ""}`} aria-pressed={!hidden.includes(series.key)} onClick={() => toggle(series.key)} title={hidden.includes(series.key) ? "Show this line" : "Hide this line"}>
              <span className="trend-swatch" style={{ background: series.color }} aria-hidden="true" />{series.label}<strong>{formatCount(sums[series.key])}</strong>
            </button>
          </li>
        ))}
        <li className="trend-legend-tip">Click a name to show or hide its line</li>
      </ul>
      <div className="trend-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily product views, saves, add to carts and purchases" preserveAspectRatio="none">
          {ticks.map(tick => (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="trend-grid" />
              <text x={left - 8} y={y(tick) + 4} className="trend-axis" textAnchor="end">{tick}</text>
            </g>
          ))}
          {labelIndexes.map(index => (
            <text key={index} x={x(index)} y={height - 8} className="trend-axis" textAnchor={index === 0 ? "start" : index === days.length - 1 ? "end" : "middle"}>{rangeDate(days[index].date)}</text>
          ))}
          {visible.map(series => (
            <polyline key={series.key} className="trend-line" fill="none" stroke={series.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={days.map((day, index) => `${x(index)},${y(day[series.key])}`).join(" ")} />
          ))}
          {active && <line x1={x(hover)} x2={x(hover)} y1={top} y2={height - bottom} className="trend-crosshair" />}
        </svg>
        {active && (
          <div className="trend-tooltip" style={{ left: `${(x(hover) / width) * 100}%` }}>
            <strong>{rangeDate(active.date, true)}</strong>
            {visible.map(series => <span key={series.key}><i style={{ background: series.color }} aria-hidden="true" />{series.label}: {active[series.key]}</span>)}
          </div>
        )}
      </div>
      <details className="trend-table">
        <summary>View as table</summary>
        <div className="table-responsive">
          <table className="luxury-table">
            <thead><tr><th>Day (UTC)</th>{SERIES.map(series => <th key={series.key}>{series.label}</th>)}</tr></thead>
            <tbody>{[...days].reverse().map(day => <tr key={day.date}><td>{day.date}</td>{SERIES.map(series => <td key={series.key}>{day[series.key]}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Funnel({ totals }) {
  const steps = [
    ["Viewed a product", totals.VIEW || 0, "#94a3b8"],
    ["Saved to wishlist", totals.ADD || 0, "#5b4fe9"],
    ["Added to cart", totals.ADD_TO_CART || 0, "#f47230"],
    ["Purchased", totals.PURCHASE || 0, "#00b894"],
  ];
  const max = Math.max(1, ...steps.map(([, value]) => value));
  return (
    <ol className="funnel-list">
      {steps.map(([label, value, color], index) => {
        const fromPrevious = index ? shareText(value, steps[index - 1][1]) : null;
        return (
          <li key={label} className="funnel-row" title={`${label}: ${formatCount(value)}`}>
            <div className="funnel-row-head">
              <span className="funnel-label">{label}</span>
              <span className="funnel-value">{formatCount(value)}</span>
            </div>
            <div className="funnel-track" aria-hidden="true"><div className="funnel-bar" style={{ width: `${Math.max(2, (value / max) * 100)}%`, background: color }} /></div>
            {index > 0 && <span className="funnel-step">{fromPrevious} of the step above</span>}
          </li>
        );
      })}
    </ol>
  );
}

// ───────── Overview: shopper journey (each shopper once) ─────────

function JourneyCard({ cohorts, downloadUrl }) {
  const percentage = value => value == null ? "Not yet available" : `${value}%`;
  const observed = cohorts.observed || {};
  const steps = [
    ["Saved a product", observed.saved, null, "saves"],
    ["Added it to cart", observed.carted, observed.saveToCart, "carts"],
    ["Bought it", observed.purchased, observed.cartToPurchase, "orders"],
  ];
  return (
    <section className="table-card rp-card">
      <div className="card-title-bar">
        <div>
          <h2 className="panel-title">Shopper journey</h2>
          <p className="rp-sub">Each shopper counted once (unique wishlist-owner cohorts).</p>
        </div>
        {cohorts.available && <Downloads type="cohorts" label="shopper journey" downloadUrl={downloadUrl} />}
      </div>
      {!cohorts.available ? <s-banner tone="warning">{cohorts.reason}</s-banner> : <>
        <ol className="rp-journey">
          {steps.map(([label, value, rate, tone], index) => (
            <li key={label} className={`rp-journey-step is-${tone}`}>
              {index > 0 && <span className="rp-journey-arrow" aria-hidden="true">→</span>}
              <span className="rp-journey-value">{formatCount(value)}</span>
              <span className="rp-journey-label">{label}{index > 0 && rate != null && <small> · {Math.round(rate)}%</small>}</span>
            </li>
          ))}
        </ol>
        <p className="rp-retention-line">
          <strong>Came back later</strong>
          {cohorts.retention.map(row => <span key={row.day} title={`${row.active} of ${row.eligible} shoppers were active`}>Day {row.day}: <b>{row.rate == null ? "—" : `${Math.round(row.rate)}%`}</b></span>)}
        </p>
        <details className="report-methodology">
          <summary>How is this counted?</summary>
          <p>Each wishlist owner is counted once, starting with their first save in this period. Cart and attributed paid-purchase stages must follow a save of the same variant within {cohorts.horizonDays} days and be observed before the reporting end. Anonymous views without a linked wishlist are excluded; these figures are not visitor-to-save conversion.</p>
          <p>Observed save to cart: {percentage(observed.saveToCart)} · Cart to purchase: {percentage(observed.cartToPurchase)} · Save to purchase: {percentage(observed.saveToPurchase)}.</p>
          <p>Observed save drop-off: {percentage(observed.saveDropOff)} · Cart drop-off: {percentage(observed.cartDropOff)}. {cohorts.pendingOwners} owners are still inside the {cohorts.horizonDays}-day conversion window.</p>
          <p>Fully observed {cohorts.horizonDays}-day cohorts: {cohorts.mature?.saved} owners; save-to-purchase conversion {cohorts.mature?.saveToPurchase == null ? "not yet available" : `${cohorts.mature.saveToPurchase}%`}. {cohorts.unlinkedEvents} unlinked events and {cohorts.unknownFinancialEvents} unknown financial purchase events excluded.</p>
          <p>Came back later (wishlist activity retention): recorded wishlist activity on the stated UTC day after first save, for owners whose complete target day has elapsed. {cohorts.retention.map(row => `Day ${row.day}: ${row.active} of ${row.eligible}`).join(" · ")}. This does not measure all visits to the store.</p>
        </details>
      </>}
    </section>
  );
}

// ───────── Products ─────────

const PRODUCT_COLUMNS = [
  ["adds", "Saved"],
  ["carts", "Added to cart"],
  ["purchases", "Bought"],
  ["conversion", "Saved → bought"],
];

function ProductsTab({ products, truncatedAt = 0, viewsFrom = null, productFor, downloadUrl }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("adds");
  const [limit, setLimit] = useState(25);
  if (!products.length) return <EmptyCard title="No product activity in this period" text="Try a longer period above, or check back after shoppers save products." downloads={<Downloads type="products" label="products" downloadUrl={downloadUrl} />} />;
  const rows = products.map(row => ({ ...row, info: productFor(row.variantId) }));
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter(row => !needle || `${row.info.title} ${row.info.variant || ""}`.toLowerCase().includes(needle)).sort((a, b) => b[sort] - a[sort] || b.adds - a.adds);
  return <>
    <section className="table-card rp-card">
      <div className="card-title-bar">
        <h2 className="panel-title">Product performance</h2>
        <div className="rp-head-actions">
          <Link className="rp-head-link" to="/app/collection-reports">By collection →</Link>
          <Downloads type="products" label="products" downloadUrl={downloadUrl} />
        </div>
      </div>
      <div className="rp-table-tools">
        <label className="rp-search"><Icon name="search" /><span className="visually-hidden">Search products</span><input type="search" placeholder="Search products" value={query} onChange={event => { setQuery(event.target.value); setLimit(25); }} /></label>
        <span className="rp-muted">{formatCount(filtered.length)} product{filtered.length === 1 ? "" : "s"} · click a column to sort</span>
      </div>
      <div className="table-responsive top-products-scroll">
        <table className="luxury-table rp-table">
          <thead>
            <tr>
              <th>Product</th>
              {PRODUCT_COLUMNS.map(([key, label]) => (
                <th key={key} aria-sort={sort === key ? "descending" : undefined}>
                  <button type="button" className={`rp-sort${sort === key ? " is-active" : ""}`} onClick={() => setSort(key)}>{label}<span aria-hidden="true">{sort === key ? " ↓" : ""}</span></button>
                </th>
              ))}
              <th>Paid value</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map(row => (
              <tr key={row.variantId}>
                <td><ProductCell product={row.info} /></td>
                <td><strong className="tone-saves">{formatCount(row.adds)}</strong></td>
                <td>{formatCount(row.carts)}</td>
                <td>{formatCount(row.purchases)}</td>
                <td><span className="rp-meter" title={`${row.conversion}% of saves were bought`}><span style={{ width: `${Math.min(100, row.conversion)}%` }} /></span>{row.conversion}%</td>
                <td>{paidValue(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p className="rp-muted">No product matches “{query}”.</p>}
      {truncatedAt > 0 && <p className="rp-muted">Showing the {formatCount(truncatedAt)} most-saved products and the most-bought ones in this period. Totals at the top count every product; this list and its download do not include less active products.</p>}
      {viewsFrom && <p className="rp-muted">Views per product are kept for 180 days, so the Views column counts from {rangeDate(viewsFrom.slice(0, 10), true)}. Saves, carts and orders cover the whole period, and the total views at the top do too.</p>}
      {filtered.length > limit && <button type="button" className="rp-more" onClick={() => setLimit(value => value + 25)}>Show {Math.min(25, filtered.length - limit)} more</button>}
    </section>
  </>;
}

// ───────── Shoppers ─────────

const SEGMENTS = [
  { key: "Purchaser", label: "Bought", hint: "Bought a product they saved", color: "#00b894" },
  { key: "High intent", label: "Ready to buy", hint: "Added a saved product to cart, no order yet", color: "#f47230" },
  { key: "Multiple saved products", label: "Big savers", hint: "Saved 3 or more products, nothing in cart yet", color: "#5b4fe9" },
  { key: "Wishlist without purchase", label: "Just saving", hint: "Saved 1 or 2 products so far", color: "#d6336c" },
];

function ShoppersTab({ customers, groups = null, total = null, perGroup = 0, downloadUrl }) {
  const [segment, setSegment] = useState(null);
  const [limit, setLimit] = useState(25);
  if (!customers.length) return <EmptyCard title="No shopper activity in this period" text="Shoppers appear here once they save a product to their wishlist." downloads={<Downloads type="customers" label="shoppers" downloadUrl={downloadUrl} />} />;
  const counts = Object.fromEntries(SEGMENTS.map(item => [item.key, groups ? groups[item.key] || 0 : customers.filter(row => row.segment === item.key).length]));
  const shopperTotal = total ?? customers.length;
  const rows = segment ? customers.filter(row => row.segment === segment) : customers;
  const pick = key => { setSegment(current => current === key ? null : key); setLimit(25); };
  return <>
    <section className="table-card rp-card">
      <div className="card-title-bar">
        <div>
          <h2 className="panel-title">Shopper groups</h2>
          <p className="rp-sub">Shoppers with a wishlist in this period, grouped by how far they got. Click a group to see its shoppers.</p>
        </div>
      </div>
      <div className="rp-segments">
        <Donut segments={SEGMENTS.map(item => ({ ...item, value: counts[item.key] }))} total={shopperTotal} active={segment} onPick={pick} />
        <ul className="rp-segment-list">
          {SEGMENTS.map(item => (
            <li key={item.key}>
              <button type="button" className={`rp-segment${segment === item.key ? " is-active" : ""}`} aria-pressed={segment === item.key} onClick={() => pick(item.key)}>
                <span className="rp-segment-dot" style={{ background: item.color }} aria-hidden="true" />
                <span className="rp-segment-text"><strong>{item.label}</strong><small>{item.hint}</small></span>
                <span className="rp-segment-count">{formatCount(counts[item.key])}<small>{share(counts[item.key], shopperTotal) ?? 0}%</small></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <section className="table-card rp-card">
      <div className="card-title-bar">
        <h2 className="panel-title">{segment ? `${SEGMENTS.find(item => item.key === segment).label} shoppers` : "All shoppers"}</h2>
        <div className="rp-head-actions">
          <Link className="rp-head-link" to="/app/customer-value">Lifetime spend →</Link>
          <Downloads type="customers" label="shoppers" downloadUrl={downloadUrl} />
        </div>
      </div>
      {segment && <button type="button" className="rp-clear" onClick={() => pick(segment)}>Show all shoppers ×</button>}
      <div className="table-responsive top-products-scroll">
        <table className="luxury-table rp-table">
          <thead><tr><th>Shopper</th><th>Group</th><th>Saved</th><th>Added to cart</th><th>Bought</th><th>Paid value</th></tr></thead>
          <tbody>
            {rows.slice(0, limit).map(row => {
              const group = SEGMENTS.find(item => item.key === row.segment) || SEGMENTS[3];
              return (
                <tr key={row.wishlistId}>
                  <td><span className="rp-shopper">Wishlist …{String(row.wishlistId).slice(-6)}</span></td>
                  <td><span className="rp-chip" style={{ "--chip": group.color }}>{group.label}</span></td>
                  <td>{formatCount(row.adds)}</td>
                  <td>{formatCount(row.carts)}</td>
                  <td>{formatCount(row.purchases)}</td>
                  <td>{paidValue(row)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > limit && <button type="button" className="rp-more" onClick={() => setLimit(value => value + 25)}>Show {Math.min(25, rows.length - limit)} more</button>}
      {perGroup > 0 && <p className="rp-muted">Showing the top {formatCount(perGroup)} shoppers of each group here. Group counts include everyone; download the list for all shoppers.</p>}
      <p className="rp-muted">Shoppers are shown by wishlist number only. Names and emails stay on the Customers page.</p>
    </section>
  </>;
}

function Donut({ segments, total, active, onPick }) {
  const [hover, setHover] = useState(null);
  const radius = 54, circumference = 2 * Math.PI * radius;
  const shown = segments.filter(item => item.value > 0);
  const focus = segments.find(item => item.key === (hover || active));
  let offset = 0;
  return (
    <div className="rp-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={`Shopper groups: ${segments.map(item => `${item.label} ${item.value}`).join(", ")}`}>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
        {shown.map(item => {
          const length = (item.value / total) * circumference;
          const gap = shown.length > 1 ? Math.min(2, length / 2) : 0;
          const arc = <circle key={item.key} cx="70" cy="70" r={radius} fill="none" stroke={item.color} strokeWidth={hover === item.key || active === item.key ? 22 : 18} strokeDasharray={`${Math.max(0, length - gap)} ${circumference}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" className={`rp-donut-arc${active && active !== item.key ? " is-dimmed" : ""}`} onMouseEnter={() => setHover(item.key)} onMouseLeave={() => setHover(null)} onClick={() => onPick(item.key)} />;
          offset += length;
          return arc;
        })}
      </svg>
      <div className="rp-donut-center" aria-hidden="true">
        <strong>{formatCount(focus ? focus.value : total)}</strong>
        <span>{focus ? focus.label : "shoppers"}</span>
      </div>
    </div>
  );
}

// ───────── Restock ─────────

const STATUS = {
  "Review restocking": { label: "Stock at 0", tone: "critical", hint: "Last recorded stock is 0. Check if it is really sold out." },
  "Review saved demand": { label: "Running low", tone: "warning", hint: "More shoppers saved it than the last recorded stock" },
  "Check inventory": { label: "Stock not tracked", tone: "neutral", hint: "Shopify does not limit its stock, or no stock number is recorded yet" },
  Monitor: { label: "Enough stock", tone: "good", hint: "Last recorded stock covers current saves" },
};

function RestockTab({ inventory, optionDemand, unclassified, truncatedAt = 0, productFor, downloadUrl }) {
  const [status, setStatus] = useState(null);
  const [limit, setLimit] = useState(25);
  if (!inventory.length) return <EmptyCard title="No saved products yet" text="Once shoppers save products, you will see which ones need restocking here." downloads={<Downloads type="inventory" label="inventory" downloadUrl={downloadUrl} />} />;
  const rows = inventory.map(row => ({ ...row, info: productFor(row.variantId, row.title), state: STATUS[row.restockReview] || STATUS.Monitor })).sort((a, b) => b.demand - a.demand);
  const counts = Object.fromEntries(Object.keys(STATUS).map(key => [key, rows.filter(row => row.restockReview === key).length]));
  const filtered = status ? rows.filter(row => row.restockReview === status) : rows;
  const options = [...new Set(optionDemand.map(row => row.option))];
  return <>
    <section className="table-card rp-card">
      <div className="card-title-bar">
        <div>
          <h2 className="panel-title">Stock of saved products</h2>
          <p className="rp-sub">How many shoppers saved each product, against its last recorded stock.</p>
        </div>
        <Downloads type="inventory" label="inventory" downloadUrl={downloadUrl} />
      </div>
      <div className="rp-pills" role="group" aria-label="Filter by stock status">
        <button type="button" className={`rp-pill${status ? "" : " is-active"}`} aria-pressed={!status} onClick={() => { setStatus(null); setLimit(25); }}>All <span>{formatCount(rows.length)}</span></button>
        {Object.entries(STATUS).filter(([key]) => counts[key] > 0).map(([key, item]) => (
          <button key={key} type="button" className={`rp-pill is-${item.tone}${status === key ? " is-active" : ""}`} aria-pressed={status === key} title={item.hint} onClick={() => { setStatus(current => current === key ? null : key); setLimit(25); }}>{item.label} <span>{formatCount(counts[key])}</span></button>
        ))}
      </div>
      <div className="table-responsive top-products-scroll">
        <table className="luxury-table rp-table">
          <thead><tr><th>Product</th><th>Shoppers waiting</th><th>In stock</th><th>Short by</th><th>Saves per day</th><th>Status</th></tr></thead>
          <tbody>
            {filtered.slice(0, limit).map(row => (
              <tr key={row.variantId}>
                <td><ProductCell product={row.info} /></td>
                <td><strong>{formatCount(row.demand)}</strong></td>
                <td>{row.inventory == null ? "Unknown" : formatCount(Math.max(0, row.inventory))}</td>
                <td>{row.savedCoverageGap ? formatCount(row.savedCoverageGap) : "—"}</td>
                <td>{row.dailySaveRate}</td>
                <td><span className={`stock-badge is-${row.state.tone}`}>{row.state.label}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p className="rp-muted">No products in this group.</p>}
      {truncatedAt > 0 && <p className="rp-muted">Showing the {formatCount(truncatedAt)} most-saved variants. Less-saved variants, and their sizes and colours below, are left out of this list and its download.</p>}
      {filtered.length > limit && <button type="button" className="rp-more" onClick={() => setLimit(value => value + 25)}>Show {Math.min(25, filtered.length - limit)} more</button>}
      <details className="report-methodology">
        <summary>How is this counted?</summary>
        <p>Uses option names and values supplied by Shopify. Demand counts current saved variants, not purchased units or forecasts. {unclassified} saved variants have no classified option data; older records are not inferred from product titles.</p>
        <p>Saved-demand coverage gap compares current saved variants with the last recorded stock snapshot. It is a review signal, not a purchase order or predicted sales quantity. Negative stock is treated as zero available stock; unknown stock never produces a quantity recommendation. A variant that Shopify still sells at zero stock (inventory not tracked, or selling continues when out of stock) counts as stock not tracked, not as sold out. Check live inventory, conversion, outstanding orders and supplier lead times before replenishing.</p>
      </details>
    </section>
    {options.length > 0 && (
      <section className="table-card rp-card">
        <div className="card-title-bar">
          <div>
            <h2 className="panel-title">Which sizes and colours are wanted</h2>
            <p className="rp-sub">Saved products by option. The red part is already out of stock.</p>
          </div>
          <Downloads type="options" label="options" downloadUrl={downloadUrl} />
        </div>
        <div className="rp-options">
          {options.map(option => {
            const values = optionDemand.filter(row => row.option === option).sort((a, b) => b.saved - a.saved).slice(0, 8);
            const max = Math.max(1, ...values.map(row => row.saved));
            return (
              <div key={option} className="rp-option">
                <h3 className="rp-option-name">{option}</h3>
                <ul>
                  {values.map(row => (
                    <li key={row.value} title={`${row.value}: ${row.saved} saved, ${row.outOfStock} out of stock`}>
                      <span className="rp-option-value">{row.value}</span>
                      <span className="rp-option-track" aria-hidden="true">
                        <span className="rp-option-bar" style={{ width: `${(row.saved / max) * 100}%` }}>
                          <span className="rp-option-out" style={{ width: `${share(row.outOfStock, row.saved) || 0}%` }} />
                        </span>
                      </span>
                      <span className="rp-option-count">{formatCount(row.saved)}{row.outOfStock > 0 && <small>{formatCount(row.outOfStock)} out</small>}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {unclassified > 0 && <p className="rp-muted">{formatCount(unclassified)} saved products have no size or colour information and are not shown here.</p>}
      </section>
    )}

  </>;
}

function EmptyCard({ title, text, downloads }) {
  return (
    <section className="table-card rp-card">
      <div className="card-title-bar"><span />{downloads}</div>
      <EmptyState icon="chart" title={title} description={text} />
    </section>
  );
}

Icon.propTypes = { name: PropTypes.string.isRequired };
InfoTip.propTypes = { id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, text: PropTypes.string.isRequired };
Delta.propTypes = { current: PropTypes.number, previous: PropTypes.number };
Downloads.propTypes = { type: PropTypes.string.isRequired, label: PropTypes.string.isRequired, downloadUrl: PropTypes.func.isRequired };
ProductCell.propTypes = { product: PropTypes.shape({ title: PropTypes.string, variant: PropTypes.string, image: PropTypes.string, unknown: PropTypes.bool }).isRequired };
Sparkline.propTypes = { values: PropTypes.arrayOf(PropTypes.number), color: PropTypes.string.isRequired };
TrendChart.propTypes = { days: PropTypes.arrayOf(PropTypes.object).isRequired };
Funnel.propTypes = { totals: PropTypes.object.isRequired };
JourneyCard.propTypes = { cohorts: PropTypes.object.isRequired, downloadUrl: PropTypes.func.isRequired };
ProductsTab.propTypes = { products: PropTypes.array.isRequired, truncatedAt: PropTypes.number, viewsFrom: PropTypes.string, productFor: PropTypes.func.isRequired, downloadUrl: PropTypes.func.isRequired };
ShoppersTab.propTypes = { customers: PropTypes.array.isRequired, groups: PropTypes.object, total: PropTypes.number, perGroup: PropTypes.number, downloadUrl: PropTypes.func.isRequired };
Donut.propTypes = { segments: PropTypes.array.isRequired, total: PropTypes.number.isRequired, active: PropTypes.string, onPick: PropTypes.func.isRequired };
RestockTab.propTypes = { inventory: PropTypes.array.isRequired, optionDemand: PropTypes.array.isRequired, unclassified: PropTypes.number.isRequired, truncatedAt: PropTypes.number, productFor: PropTypes.func.isRequired, downloadUrl: PropTypes.func.isRequired };
EmptyCard.propTypes = { title: PropTypes.string.isRequired, text: PropTypes.string.isRequired, downloads: PropTypes.node };
