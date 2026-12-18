import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { useLoaderData, Link, useRevalidator, Form, useLocation, useFetcher } from "react-router";
import styles from "../styles/analytics.css?url";
import { readPeriod } from "../utils/dashboard.server";
import { TREND_LIMIT, utcDay } from "../utils/dashboard-period";
import { useEffect, useState } from "react";
import PropTypes from "prop-types";

export const links = () => [
  { rel: "stylesheet", href: styles },
];

// The page itself needs only sign-in, so the header and the loading skeleton appear at once.
// The browser then asks /app/dashboard-data (app/utils/dashboard.server.js) for plan usage
// and the numbers. This does not
// depend on streaming, which tunnels and proxies can hold back until the page is complete.
export const loader = async ({ request }) => {
  await authenticate.admin(request);
  const now = new Date();
  const { days, range, customError } = readPeriod(request, now);
  return { days, range, customError, today: utcDay(now) };
};

// Shopify CDN images can be resized with a width parameter; a thumbnail-sized file
// stays sharp and loads faster than scaling the full-size original in the browser.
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
const formatCount = value => Number(value || 0).toLocaleString("en-US");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2026-11-03" -> "Nov 3" or "Nov 3, 2026"; plain string work so server and browser agree.
const rangeDate = (value, withYear) => `${MONTHS[Number(value.slice(5, 7)) - 1]} ${Number(value.slice(8, 10))}${withYear ? `, ${value.slice(0, 4)}` : ""}`;
const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);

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
      <span aria-hidden="true">{change > 0 ? "▲" : "▼"}</span> {amount} <span className="kpi-delta-note">vs previous period</span>
    </span>
  );
}

const ICONS = {
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  cart: <><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" /></>,
  bag: <><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></>,
  store: <><path d="M3 9l1.5-5h15L21 9" /><path d="M4 9v11h16V9" /><path d="M9 20v-6h6v6" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  plug: <><path d="M9 2v6M15 2v6" /><path d="M6 8h12v4a6 6 0 0 1-12 0z" /><path d="M12 18v4" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 6l-10 7L2 6" /></>,
  link: <><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>,
  megaphone: <><path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z" /><path d="M17 8a5 5 0 0 1 0 8" /></>,
  star: <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
  chart: <><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  box: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" /></>,
  check: <path d="M20 6L9 17l-5-5" />,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>,
};
const Icon = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);

const SERIES = [
  { key: "saves", label: "Saved to wishlist", color: "#5b4fe9" },
  { key: "carts", label: "Added to cart", color: "#f47230" },
  { key: "orders", label: "Purchased", color: "#00b894" },
];

function Sparkline({ values, color }) {
  if (!values || values.length < 2) return null;
  const width = 120, height = 32, max = Math.max(1, ...values);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * width},${height - 2 - (value / max) * (height - 4)}`);
  return (
    <svg className="kpi-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${height} ${points.join(" ")} ${width},${height}`} fill={color} opacity="0.12" />
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function TrendChart({ trend, focus = null }) {
  const [hover, setHover] = useState(null);
  const [hidden, setHidden] = useState([]);
  const visible = SERIES.filter(series => !hidden.includes(series.key));
  const toggle = key => setHidden(list => list.includes(key) ? list.filter(item => item !== key) : list.length < SERIES.length - 1 ? [...list, key] : list);
  const days = trend?.days || [];
  if (!days.length) return null;
  const width = 640, height = 220, left = 36, right = 12, top = 12, bottom = 28;
  const max = Math.max(1, ...days.flatMap(day => visible.map(series => day[series.key])));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const ceiling = Math.ceil(max / step) * step;
  const x = index => left + (days.length === 1 ? 0 : (index / (days.length - 1)) * (width - left - right));
  const y = value => top + (1 - value / ceiling) * (height - top - bottom);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(ceiling * f));
  const labelIndexes = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];
  const shortDate = value => new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const onMove = event => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    const position = ratio * width;
    const index = Math.round(((position - left) / (width - left - right)) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, index)));
  };
  const totals = Object.fromEntries(SERIES.map(series => [series.key, days.reduce((sum, day) => sum + day[series.key], 0)]));
  const active = hover == null ? null : days[hover];

  return (
    <div className="trend-chart">
      <ul className="trend-legend">
        {SERIES.map(series => (
          <li key={series.key}>
            <button type="button" className={`trend-legend-btn${hidden.includes(series.key) ? " is-off" : ""}`} aria-pressed={!hidden.includes(series.key)} onClick={() => toggle(series.key)} title={hidden.includes(series.key) ? "Show this line" : "Hide this line"}>
              <span className="trend-swatch" style={{ background: series.color }} aria-hidden="true" />{series.label}<strong>{formatCount(totals[series.key])}</strong>
            </button>
          </li>
        ))}
        <li className="trend-legend-tip">Click a name to show or hide its line</li>
      </ul>
      <div className="trend-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily saves, add to carts and purchases" preserveAspectRatio="none">
          {ticks.map(tick => (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="trend-grid" />
              <text x={left - 8} y={y(tick) + 4} className="trend-axis" textAnchor="end">{tick}</text>
            </g>
          ))}
          {labelIndexes.map(index => (
            <text key={index} x={x(index)} y={height - 8} className="trend-axis" textAnchor={index === 0 ? "start" : index === days.length - 1 ? "end" : "middle"}>{shortDate(days[index].date)}</text>
          ))}
          {visible.map(series => (
            <polyline key={series.key} className={`trend-line${focus && focus !== series.key ? " is-dimmed" : ""}${focus === series.key ? " is-focused" : ""}`} fill="none" stroke={series.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={days.map((day, index) => `${x(index)},${y(day[series.key])}`).join(" ")} />
          ))}
          {active && <line x1={x(hover)} x2={x(hover)} y1={top} y2={height - bottom} className="trend-crosshair" />}
        </svg>
        {active && (
          <div className="trend-tooltip" style={{ left: `${(x(hover) / width) * 100}%` }}>
            <strong>{shortDate(active.date)}</strong>
            {visible.map(series => <span key={series.key}><i style={{ background: series.color }} aria-hidden="true" />{series.label}: {active[series.key]}</span>)}
          </div>
        )}
      </div>
      {trend.truncated && <p className="report-cutoff-note">Very busy period: the chart shows the most recent {formatCount(TREND_LIMIT)} events.</p>}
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

// A step can count more than the one above it, because the steps are counted differently:
// product views once per product per visit (and only where tracking is on), saves and
// cart clicks every time. A share over 100% would be meaningless, so say why instead.
function funnelStepText(index, value, previous, share) {
  if (share == null) return "— of the step above";
  if (value <= previous) return `${share === 0 && value > 0 ? "<1" : share}% of the step above`;
  return index === 1
    ? "More than product views: views count once per product per visit"
    : "More than the step above, so no percentage is shown";
}

function Funnel({ stats }) {
  const steps = [
    ["Viewed a product", stats.totalViews, "#94a3b8"],
    ["Saved to wishlist", stats.totalAdds, "#5b4fe9"],
    ["Added to cart", stats.totalCarts, "#f47230"],
    ["Purchased", stats.totalPurchases, "#00b894"],
  ].map(([label, value, color]) => [label, value || 0, color]);
  const max = Math.max(1, ...steps.map(([, value]) => value));
  return (
    <ol className="funnel-list">
      {steps.map(([label, value, color], index) => {
        const fromPrevious = index ? percent(value, steps[index - 1][1]) : null;
        return (
          <li key={label} className="funnel-row">
            <div className="funnel-row-head">
              <span className="funnel-label">{label}</span>
              <span className="funnel-value">{formatCount(value)}</span>
            </div>
            <div className="funnel-track" aria-hidden="true"><div className="funnel-bar" style={{ width: `${Math.max(2, (value / max) * 100)}%`, background: color }} /></div>
            {index > 0 && <span className="funnel-step">{funnelStepText(index, value, steps[index - 1][1], fromPrevious)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

Delta.propTypes = { current: PropTypes.number, previous: PropTypes.number };
Icon.propTypes = { name: PropTypes.string.isRequired };
TrendChart.propTypes = { trend: PropTypes.shape({ days: PropTypes.arrayOf(PropTypes.object), truncated: PropTypes.bool }), focus: PropTypes.string };
Sparkline.propTypes = { values: PropTypes.arrayOf(PropTypes.number), color: PropTypes.string.isRequired };
Funnel.propTypes = { stats: PropTypes.shape({ totalViews: PropTypes.number, totalAdds: PropTypes.number, totalCarts: PropTypes.number, totalPurchases: PropTypes.number }).isRequired };

// Placeholder with the same layout as the dashboard, shown while its numbers load.
function DashboardSkeleton() {
  const bar = (width, height = 12, extra = "") => <span className={`skel ${extra}`} style={{ width, height }} />;
  return (
    <div className="dash-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Loading your dashboard…</span>
      <div className="skel-strip" aria-hidden="true">{bar("60%", 14)}{bar(150, 22, "skel-pill")}</div>
      <div className="kpi-grid" aria-hidden="true">
        {[0, 1, 2, 3].map(index => (
          <div key={index} className="kpi-card skel-card">
            <div className="kpi-top">{bar(38, 38, "skel-icon")}{bar("45%", 12)}</div>
            <div className="kpi-main">{bar(70, 30)}{bar(100, 28)}</div>
            {bar("75%", 11)}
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
      <div className="dashboard-layout dashboard-row" aria-hidden="true">
        <div className="table-card skel-card">
          {bar(200, 18)}
          {[0, 1, 2, 3].map(index => <div key={index} className="skel-row">{bar(48, 64, "skel-thumb")}<span className="skel-row-text">{bar("70%", 12)}{bar("30%", 10)}</span>{bar(60, 12)}</div>)}
        </div>
        <div className="sidebar-card skel-card">
          {bar(140, 18)}
          {[0, 1, 2, 3, 4].map(index => <div key={index} className="skel-activity">{bar(10, 10, "skel-dot")}<span className="skel-row-text">{bar("85%", 11)}{bar("35%", 9)}</span></div>)}
        </div>
      </div>
    </div>
  );
}

function DashboardLoadError({ onRetry }) {
  return (
    <div className="dash-load-error" role="alert">
      <p><strong>The dashboard numbers could not be loaded.</strong> This is usually a slow or interrupted connection. Your data is safe.</p>
      <button type="button" className="custom-range-apply" onClick={onRetry}>Try again</button>
    </div>
  );
}
DashboardLoadError.propTypes = { onRetry: PropTypes.func.isRequired };

const ACTIVITY_TEXT = { ADD: "saved", REMOVE: "removed", ADD_TO_CART: "added to cart", PURCHASE: "bought" };
const ACTIVITY_FILTERS = [["all", "All"], ["ADD", "Saved"], ["ADD_TO_CART", "Cart"], ["PURCHASE", "Bought"], ["REMOVE", "Removed"]];
const MODULE_ICONS = { storefront: "store", customers: "users", integrations: "plug", recovery: "mail", campaigns: "link", advertising: "megaphone", "ad-campaigns": "megaphone", schedules: "calendar", stock: "box" };
const MODULE_GROUPS = [
  ["Store & shoppers", ["storefront", "customers", "stock"]],
  ["Marketing", ["integrations", "recovery", "campaigns", "advertising", "ad-campaigns"]],
  ["Planning & reports", ["schedules"]],
];

export default function Analytics() {
  const { days = "30", range = null, customError = false, today = null, ...shell } = useLoaderData();
  // `dashboard` is a promise from the loader; tests and older responses pass the numbers directly.
  const location = useLocation();
  // Plan usage and the numbers load in the browser after the page appears (see the loader).
  const fetcher = useFetcher();
  const dataUrl = `/app/dashboard-data${location.search}`;
  useEffect(() => {
    fetcher.load(dataUrl);
    // fetcher.load is stable for this purpose; reload only when the period changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataUrl]);
  // Tests render with the numbers already in the page data.
  const preloaded = shell.stats ? shell : null;
  const fetched = fetcher.data;
  const fetchedMatches = fetched?.period && fetched.period.days === days && (fetched.period.from || null) === (range?.from || null) && (fetched.period.to || null) === (range?.to || null);
  const data = preloaded || (fetchedMatches && !fetched.error ? fetched : null);
  const loadFailed = !preloaded && fetchedMatches && fetched.error && fetcher.state === "idle";
  const limitStatus = shell.limitStatus || data?.limitStatus || null;
  const refresh = () => { fetcher.load(dataUrl); revalidator.revalidate(); };
  const shopify = useAppBridge();
  const revalidator = useRevalidator();
  // The server and the first browser render must agree before React hydrates.
  // Use UTC initially, then show times relative to now in the merchant's browser.
  const [localizeDates, setLocalizeDates] = useState(false);
  useEffect(() => setLocalizeDates(true), []);
  const formatDate = (value, dateOnly = false) => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Unavailable";
    if (localizeDates) return dateOnly ? date.toLocaleDateString() : date.toLocaleString();
    return dateOnly ? date.toISOString().slice(0, 10) : `${date.toISOString().slice(0, 10)} ${date.toISOString().slice(11, 19)} UTC`;
  };
  const timeAgo = value => {
    const date = new Date(value);
    if (!localizeDates || !Number.isFinite(date.getTime())) return formatDate(value);
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;
    if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
    if (minutes < 48 * 60) return "Yesterday";
    return date.toLocaleDateString();
  };

  const [showCustom, setShowCustom] = useState(days === "custom" || customError);
  const rangeLabel = range ? (range.from === range.to ? rangeDate(range.from, true) : `${rangeDate(range.from, range.from.slice(0, 4) !== range.to.slice(0, 4))} – ${rangeDate(range.to, true)}`) : null;
  const periodText = range ? rangeLabel : days === "all" ? "All time" : `Last ${days} days`;
  const periodLength = range ? range.length : Number(days);
  const periodCaption = days === "all" ? "All time · everything recorded so far" : `${periodText} · compared with the ${periodLength === 1 ? "day" : `${periodLength} days`} before`;
  // Plan usage arrives on its own, so the header never waits for it.
  const renderPlanCard = limitStatus => {
    if (!limitStatus) return null;
    const usageLabel = limitStatus.type === "lifetime" ? "Lifetime Actions" : "Current-cycle Actions";
    const usageValue = `${limitStatus.used} / ${limitStatus.limit >= 999999 ? "Unlimited" : limitStatus.limit}`;
    return (
            <div className="plan-card">
              <div className="plan-card-info">
                <span className="quota-plan-badge">{limitStatus.planName || "Free"} Plan</span>
                <span className="plan-card-usage">{usageLabel}: {usageValue}</span>
                {limitStatus.limit < 999999 && (
                  <div className="quota-progress-track" aria-hidden="true">
                    <div className={`quota-progress-fill${limitStatus.isExceeded ? " is-exceeded" : ""}`} style={{ width: `${Math.min(100, Math.round((limitStatus.used / Math.max(1, limitStatus.limit)) * 100))}%` }} />
                  </div>
                )}
              </div>
              <Link to="/app/pricing" className={`plan-card-link${limitStatus.isExceeded ? " is-urgent" : ""}`}>{limitStatus.isExceeded ? "Upgrade Plan" : "Plans & Billing →"}</Link>
            </div>
    );
  };
  const renderLimitBanner = limitStatus => {
    if (!limitStatus?.isExceeded) return null;
    return (
        <s-section>
          <s-banner heading="Wishlist Actions Paused" tone="warning">
            {limitStatus.planName === "Free" ? (
              <s-text>
                You&#39;ve reached the lifetime limit of <b>{limitStatus.limit}</b> wishlist actions for the Free plan.
                Wishlist additions on your store are currently paused.
              </s-text>
            ) : (
              <s-text>
                You&#39;ve reached your monthly limit of <b>{limitStatus.limit}</b> wishlist actions on the <b>{limitStatus.planName}</b> plan.
                Wishlist additions are paused until your cycle resets on <b>{formatDate(limitStatus.resetDate, true)}</b>.
              </s-text>
            )}
            <Link slot="secondary-actions" className="quick-link-btn" to="/app/pricing">Upgrade Plan</Link>
          </s-banner>
        </s-section>
    );
  };

  const [focusSeries, setFocusSeries] = useState(null);
  const [activityFilter, setActivityFilter] = useState("all");

  // Everything that needs the loaded numbers. Plain function (no hooks).
  const renderDashboard = ({ currency = null, stats, previous = null, topProducts, recentActivity, trend = null, overview = null, revenue, roadmapFeaturesEnabled }) => {
  const signedIn = Math.max(0, (stats.totalWishlists || 0) - (stats.guestSessions || 0));
  const cartRate = percent(stats.totalCarts || 0, stats.totalAdds || 0);
  const spark = key => (trend?.days || []).map(day => day[key]);
  const kpis = [
    { label: "Total Wishlists", tone: "wishlists", icon: "heart", value: stats.totalWishlists, previous: previous?.totalWishlists, hint: `${formatCount(signedIn)} signed-in customers · ${formatCount(stats.guestSessions)} guests`, explain: "Wishlists started in this period. Shoppers who are not signed in get a guest wishlist on their browser." },
    { label: "Products saved", tone: "saves", series: "saves", icon: "plus", value: stats.totalAdds ?? 0, previous: previous?.totalAdds, hint: "Times shoppers saved a product", explain: "Every tap on the wishlist button that saved a product. One shopper can save many products." },
    { label: "Added to cart", tone: "carts", series: "carts", icon: "cart", value: stats.totalCarts ?? 0, previous: previous?.totalCarts, hint: cartRate == null ? "From a wishlist" : `${cartRate}% of saved products`, explain: "Saved products that shoppers moved from their wishlist into the cart." },
    { label: "Wishlist orders", tone: "orders", series: "orders", icon: "bag", value: stats.totalPurchases ?? 0, previous: previous?.totalPurchases, hint: `${stats.conversion}% of saved products were bought`, explain: "Orders containing a product the shopper added to the cart from their wishlist page. Buying a saved product another way is not counted here." },
  ];
  const attention = overview?.attention || [];
  const modules = overview?.modules || [];
  const healthy = modules.filter(module => module.status[0] === "good").length;
  const needsWork = modules.filter(module => ["warning", "critical"].includes(module.status[0])).length;
  const summaryLead = range ? `From ${rangeLabel},` : days === "all" ? "So far," : `In the last ${days} days,`;
  const hasActivity = (stats.totalAdds || 0) + (stats.totalCarts || 0) + (stats.totalPurchases || 0) > 0;
  const shownActivity = activityFilter === "all" ? recentActivity : recentActivity.filter(activity => activity.eventType === activityFilter);
  const activityCounts = Object.fromEntries(ACTIVITY_FILTERS.map(([key]) => [key, key === "all" ? recentActivity.length : recentActivity.filter(activity => activity.eventType === key).length]));

  return (
    <>
        {/* One-glance summary in plain words */}
        <section className="glance-card" aria-label="Summary">
          <div className="glance-text">
            <p className="glance-sentence">
              <span className="glance-kicker">At a glance</span>
              {hasActivity ? (
                <>{summaryLead} shoppers saved <strong className="tone-saves">{formatCount(stats.totalAdds)} products</strong>, added <strong className="tone-carts">{formatCount(stats.totalCarts)}</strong> to cart and bought <strong className="tone-orders">{formatCount(stats.totalPurchases)}</strong>.</>
              ) : (
                <>{summaryLead} no wishlist activity yet. Once shoppers start saving products, this summary fills in.</>
              )}
            </p>
          </div>
          {modules.length > 0 && (
            <div className="glance-health">
              {needsWork > 0
                ? <a href="#needs-attention" className="glance-chip is-warning"><Icon name="alert" />{needsWork} area{needsWork > 1 ? "s" : ""} need{needsWork > 1 ? "" : "s"} attention</a>
                : <span className="glance-chip is-good"><Icon name="check" />Everything is running</span>}
              <span className="glance-chip is-good"><Icon name="check" />{healthy} of {modules.length} areas running well</span>
              <a href="#app-overview" className="glance-link">See every area ↓</a>
            </div>
          )}
        </section>

        {/* Storefront setup for new stores */}
        {stats.totalWishlists === 0 && (
          <section className="setup-checklist-card" aria-label="Storefront setup">
            <div className="setup-checklist-head">
              <div>
                <h2 className="setup-checklist-title">Storefront Setup</h2>
                <p className="setup-checklist-sub">Enable these three blocks in your Shopify theme to start collecting wishlists.</p>
              </div>
              <Link to="/app/customization" className="setup-checklist-btn">Open Appearance →</Link>
            </div>
            <div className="setup-steps-grid">
              <Link to="/app/customization" className="setup-step-card"><span className="setup-step-kicker">Step 01</span><strong className="setup-step-name">Enable Wishlist App Embed</strong></Link>
              <Link to="/app/customization" className="setup-step-card"><span className="setup-step-kicker">Step 02</span><strong className="setup-step-name">Add Wishlist Page Block</strong></Link>
              <Link to="/app/customization" className="setup-step-card"><span className="setup-step-kicker">Step 03</span><strong className="setup-step-name">Add Customer Profile Block</strong></Link>
            </div>
          </section>
        )}

        {/* Things that need the merchant's attention */}
        {attention.length > 0 && (
          <section className="attention-card" id="needs-attention" aria-label="Needs your attention">
            <h2 className="attention-title">Needs your attention</h2>
            <ul className="attention-list">
              {attention.map(item => (
                <li key={item.text} className={`attention-item is-${item.tone}`}>
                  <span className="attention-tag">{item.tone === "critical" ? "Action needed" : item.tone === "warning" ? "Check soon" : "Opportunity"}</span>
                  <span className="attention-text">{item.text}</span>
                  <Link to={item.href} className="attention-link">{item.action} →</Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Headline numbers */}
        <div className="kpi-grid">
          {kpis.map(kpi => (
            <div key={kpi.label} className={`kpi-card kpi-card--${kpi.tone}${kpi.series && focusSeries === kpi.series ? " is-focused" : ""}`} onMouseEnter={() => kpi.series && setFocusSeries(kpi.series)} onMouseLeave={() => setFocusSeries(null)}>
              <div className="kpi-top">
                <span className="kpi-icon"><Icon name={kpi.icon} /></span>
                <span className="kpi-label">{kpi.label}</span>
                <span className="info-tip">
                  <button type="button" className="info-tip-btn" aria-label={`What is ${kpi.label}?`} aria-describedby={`tip-${kpi.tone}`}>?</button>
                  <span role="tooltip" id={`tip-${kpi.tone}`} className="info-tip-text">{kpi.explain}</span>
                </span>
              </div>
              <div className="kpi-main">
                <span className="kpi-value">{formatCount(kpi.value)}</span>
                {kpi.series && <Sparkline values={spark(kpi.series)} color={SERIES.find(series => series.key === kpi.series).color} />}
              </div>
              <span className="kpi-hint">{kpi.hint}</span>
              <Delta current={kpi.value} previous={kpi.previous} />
            </div>
          ))}
        </div>

        {roadmapFeaturesEnabled && revenue && (
          <section className="revenue-summary-grid" aria-label="Revenue from wishlist orders">
            <div className="revenue-summary-card">
              <div className="revenue-summary-header">
                <h2>Wishlist attributed order value</h2>
                <span className="revenue-badge">All time · at order creation</span>
              </div>
              <p className="kpi-hint">Value of saved items in orders when the order was placed.</p>
              <div className="revenue-amounts">
                {revenue.totals.length ? revenue.totals.map(total => (
                  <p className="revenue-amount-value" key={total.currency}>{formatMoney(total.amount, total.currency)}</p>
                )) : <p className="revenue-empty">No priced wishlist purchases recorded yet.</p>}
              </div>
              <details className="revenue-details">
                <summary>How this is calculated</summary>
                <p className="revenue-note">
                  Value of marked wishlist items when an order is created, after allocated discounts.
                  Excludes shipping and added taxes; tax-inclusive prices retain included tax.
                  Includes unpaid orders and does not subtract later refunds or cancellations.
                  Each currency is shown separately.
                </p>
                {revenue.unpricedPurchases > 0 && <p className="revenue-note">{revenue.unpricedPurchases} purchase events have no recorded amount and are excluded.</p>}
              </details>
            </div>

            <div className="revenue-summary-card">
              <div className="revenue-summary-header">
                <h3>Paid item value after recorded refunds</h3>
                <span className="revenue-badge revenue-badge--paid">All time · reconciled</span>
              </div>
              <p className="kpi-hint">What was actually paid for those items, minus refunds.</p>
              <div className="revenue-amounts">
                {(revenue.reconciled || []).map(total => (
                  <p className="revenue-amount-value" key={total.currency}>{formatMoney(total.amount, total.currency)}</p>
                ))}
                {!revenue.reconciled?.length && <p className="revenue-empty">No reconciled paid item values yet.</p>}
              </div>
              <details className="revenue-details">
                <summary>How this is calculated</summary>
                <p className="revenue-note">
                  Uses the latest observed Shopify payment and refund state. Excludes cancelled and unpaid orders.
                  Partial payments, ambiguous edits, and conflicting updates are excluded. This is item attribution, not a cash settlement report.
                </p>
                {revenue.unreconciledPurchases > 0 && <p className="revenue-note">{revenue.unreconciledPurchases} purchase events need reconciliation and are excluded from paid totals.</p>}
              </details>
            </div>
          </section>
        )}

        {/* Trend and funnel */}
        {trend && (
          <div className="dashboard-layout dashboard-row">
            <div className="table-card">
              <div className="card-title-bar">
                <h2 className="panel-title">Activity over time</h2>
                <span className="panel-badge panel-badge--muted">{days === "all" ? "Last 90 days" : periodText} · per day</span>
              </div>
              <TrendChart trend={trend} focus={focusSeries} />
            </div>
            <div className="sidebar-card">
              <div className="card-title-bar">
                <h2 className="panel-title">Shopper journey</h2>
                <span className="panel-badge panel-badge--muted">{periodText}</span>
              </div>
              <p className="kpi-hint">Where shoppers drop off between seeing a product and buying it.</p>
              <Funnel stats={stats} />
            </div>
          </div>
        )}

        {/* Top products and recent activity */}
        <div className="dashboard-layout dashboard-row">
          <div className="main-content-panel">
            <div className="table-card">
              <div className="card-title-bar">
                <h2 className="panel-title">Most saved products</h2>
                <span className="panel-badge panel-badge--muted">{topProducts.length > 5 ? `Top ${topProducts.length} · ` : ""}{periodText}</span>
              </div>
              {topProducts.length > 0 ? (
                <div className="table-responsive top-products-scroll">
                  <table className="luxury-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left" }}>Product</th>
                        <th style={{ textAlign: "left" }}>Price</th>
                        <th style={{ textAlign: "right" }}>Saves</th>
                        <th style={{ textAlign: "right" }}>Orders</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map(product => (
                        <tr key={product.id}>
                          <td>
                            <div className="product-cell">
                              {product.image
                                ? <img src={sizedImage(product.image, 120)} srcSet={`${sizedImage(product.image, 120)} 1x, ${sizedImage(product.image, 240)} 2x`} alt={product.title} className="product-thumbnail" loading="lazy" width="48" height="64" />
                                : <span className="product-thumbnail product-thumbnail--empty" aria-hidden="true" />}
                              <span className="product-text">
                                <span className="product-title" title={product.title}>{product.title}</span>
                                {product.stock && <span className={`stock-badge is-${product.stock.tone}`}>{product.stock.label}</span>}
                              </span>
                            </div>
                          </td>
                          <td className="product-price">{product.price == null ? "—" : formatMoney(product.price, currency)}</td>
                          <td style={{ textAlign: "right" }}><span className="count-badge">{formatCount(product.count)}</span></td>
                          <td style={{ textAlign: "right" }} className="product-orders">{formatCount(product.orders ?? 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true"><Icon name="heart" /></div>
                  <p className="empty-state-title">No products wishlisted yet</p>
                  <p className="empty-state-desc">Once shoppers save products to their wishlist, your top-performing items will show up here.</p>
                  <Link to="/app/customization" className="empty-state-cta">Customize Storefront →</Link>
                </div>
              )}
            </div>
          </div>

          <div className="sidebar-panel activity-panel">
            <div className="sidebar-card activity-card">
              <div className="card-title-bar">
                <h2 className="panel-title">Recent activity</h2>
                <span className="panel-badge panel-badge--muted">Latest {recentActivity.length}</span>
              </div>
              {recentActivity.length > 0 && (
                <div className="activity-filters" role="group" aria-label="Filter recent activity">
                  {ACTIVITY_FILTERS.filter(([key]) => key === "all" || activityCounts[key] > 0).map(([key, label]) => (
                    <button key={key} type="button" className={`activity-chip activity-chip--${key.toLowerCase()}${activityFilter === key ? " is-active" : ""}`} aria-pressed={activityFilter === key} onClick={() => setActivityFilter(key)}>
                      {label} <span className="activity-chip-count">{activityCounts[key]}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="activity-scroll">
              <div className="activity-timeline">
                {shownActivity.length > 0 ? shownActivity.map(activity => (
                  <div key={activity.id} className={`timeline-item is-${String(activity.eventType).toLowerCase()}`}>
                    <div className="timeline-dot"></div>
                    <div className="timeline-content">
                      <p className="timeline-text">
                        {activity.shopper === "customer" ? "A customer" : activity.shopper === "guest" ? "A guest" : "A shopper"}{" "}
                        <span className="highlight-event">{ACTIVITY_TEXT[activity.eventType] || String(activity.eventType).toLowerCase()}</span>{" "}
                        <span className="highlight-product">{activity.productTitle || `product #${String(activity.productId).slice(-4)}`}</span>
                      </p>
                      <span className="timeline-time">{timeAgo(activity.createdAt)}</span>
                    </div>
                  </div>
                )) : (
                  <p className="empty-timeline">No activity in this period.</p>
                )}
              </div>
              </div>
              {activityFilter !== "all" && (
                <p className="activity-footnote">
                  {shownActivity.length} of the latest {recentActivity.length} activities.{" "}
                  <button type="button" className="activity-footnote-btn" onClick={() => setActivityFilter("all")}>Show all</button>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Every part of the app at a glance */}
        {modules.length > 0 && (
          <section className="overview-section" id="app-overview" aria-label="App overview">
            <div className="overview-head">
              <h2 className="panel-title">App overview</h2>
              <p className="kpi-hint">Every part of Wishlist Growth at a glance. Open a card to manage it.</p>
            </div>
            {[...MODULE_GROUPS, ["More", modules.map(module => module.id).filter(id => !MODULE_GROUPS.some(([, ids]) => ids.includes(id)))]].map(([group, ids]) => {
              const items = ids.map(id => modules.find(module => module.id === id)).filter(Boolean);
              if (!items.length) return null;
              return (
                <div key={group} className="overview-group">
                  <h3 className="overview-group-title">{group}</h3>
                  <div className="overview-grid">
                    {items.map(module => (
                      <Link key={module.id} to={module.href} className={`overview-card is-${module.status[0]}`}>
                        <span className="overview-card-top">
                          <span className={`overview-icon overview-icon--${module.id}`}><Icon name={MODULE_ICONS[module.id] || "chart"} /></span>
                          <span className={`status-pill is-${module.status[0]}`}>{module.status[1]}</span>
                        </span>
                        <span className="overview-title">{module.title}</span>
                        <span className="overview-value">{module.value}</span>
                        <span className="overview-hint">{module.hint}</span>
                        <span className="overview-open" aria-hidden="true">Open →</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        )}
    </>
  );
  };

  return (
    <s-page heading="Dashboard" inlineSize="large">
      <s-button slot="primary-action" onClick={() => {
        refresh();
        shopify.toast.show("Refreshing data…");
      }}>
        Refresh Data
      </s-button>

      {/* ── Plan Limit Warnings (streams in with plan usage) ── */}
      {renderLimitBanner(limitStatus)}

      <div className="analytics-dashboard">
        {/* Header: title, period and plan usage */}
        <div className="dashboard-header-row dash-head">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Wishlist Dashboard</h1>
            <p className="dashboard-subtitle">How shoppers use your wishlist, what it sells, and how every part of the app is doing.</p>
          </div>
          {limitStatus
            ? renderPlanCard(limitStatus)
            : loadFailed
              ? <Link to="/app/pricing" className="plan-card-link">Plans &amp; Billing →</Link>
              : <div className="plan-card plan-card--loading" aria-hidden="true"><span className="skel-inline" style={{ width: 120 }} /><span className="skel-inline" style={{ width: 200 }} /></div>}
        </div>

        <div className="dash-toolbar">
          <span className="dash-toolbar-label">Showing</span>
          <div className="period-segmented" role="group" aria-label="Dashboard timeframe">
            <Form method="get" className="period-presets">
              {[["7", "7D"], ["30", "30D"], ["90", "90D"], ["all", "All Time"]].map(([value, label]) => (
                <button key={value} type="submit" name="days" value={value} className={`period-seg-btn${days === value && !customError ? " is-active" : ""}`}>{label}</button>
              ))}
            </Form>
            <button type="button" className={`period-seg-btn period-seg-btn--custom${days === "custom" || showCustom ? " is-active" : ""}`} aria-expanded={showCustom} aria-controls="dashboard-custom-range" onClick={() => setShowCustom(open => !open)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              {range ? rangeLabel : "Custom"}
            </button>
          </div>
          <span className="period-caption">{periodCaption}</span>
          {showCustom && (
            <Form method="get" id="dashboard-custom-range" className="custom-range" key={`${range?.from || ""}-${range?.to || ""}`}>
              <input type="hidden" name="days" value="custom" />
              <label className="custom-range-field">
                <span>From</span>
                <input type="date" name="from" required defaultValue={range?.from || ""} max={today || undefined} />
              </label>
              <label className="custom-range-field">
                <span>To</span>
                <input type="date" name="to" required defaultValue={range?.to || today || ""} max={today || undefined} />
              </label>
              <button type="submit" className="custom-range-apply">Apply</button>
              <span className="custom-range-note">Up to 1 year · days counted in UTC</span>
            </Form>
          )}
          {customError && <p className="custom-range-error" role="alert">That date range could not be used, so the last 30 days are shown. Pick a start date on or before the end date, no later than today, and at most 1 year apart.</p>}
        </div>

        {/* The numbers arrive after the header; a skeleton holds their place until the
            numbers for the selected period are in (also after changing the period). */}
        {data ? renderDashboard(data) : loadFailed ? <DashboardLoadError onRetry={() => fetcher.load(dataUrl)} /> : <DashboardSkeleton />}
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
