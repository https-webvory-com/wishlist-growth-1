// Shared building blocks for the Reports pages (collections, campaigns, profit, customer
// value, schedules, insights, forecasts). Plain createElement so every test loader can
// import it without a JSX step. Styles: app/styles/analytics.css (dashboard and `rp-` classes).
import { createElement as h, useEffect, useState } from "react";
import { Form } from "react-router";
import PropTypes from "prop-types";
import { AdminDownload } from "./AdminDownload";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const formatCount = value => Number(value || 0).toLocaleString("en-US");

// Fixed "en-US" formatting keeps the server and the first browser render identical.
export function formatMoney(amount, currency) {
  const value = Number(amount);
  if (amount == null || amount === "" || !Number.isFinite(value)) return "—";
  if (!currency) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

// One amount per currency, never added across currencies.
export const moneyList = (totals = []) => (totals || []).filter(total => Number(total.amount) !== 0).map(total => formatMoney(total.amount, total.currency)).join(" + ") || "—";

// "2026-11-03T10:00:00.000Z" -> "Nov 3, 2026" (UTC, plain string work so server and browser agree).
export function formatDay(value, withTime = false) {
  if (!value) return "—";
  const iso = typeof value === "string" ? value : new Date(value).toISOString();
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return String(value);
  const text = `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}`;
  return withTime && iso.length >= 16 ? `${text}, ${iso.slice(11, 16)} UTC` : text;
}

export function ReportHeader({ title, subtitle, children = null }) {
  return h("div", { className: "dash-head" },
    h("div", { className: "dashboard-header" },
      h("h1", { className: "dashboard-title" }, title),
      subtitle ? h("p", { className: "dashboard-subtitle" }, subtitle) : null),
    children ? h("div", { className: "rp-head-actions" }, children) : null);
}
ReportHeader.propTypes = { title: PropTypes.node.isRequired, subtitle: PropTypes.node, children: PropTypes.node };

// Pressing a period shows it as selected at once; `pending` lets the page show a skeleton
// until the new numbers arrive (the key changes when they do).
export function usePendingPeriod(key) {
  const [pending, setPending] = useState(null);
  useEffect(() => { setPending(null); }, [key]);
  return [pending, setPending];
}

export function PeriodBar({ days, pending = null, onPick = null, caption = null, hidden = {}, options = [7, 30, 90, 365], children = null }) {
  const current = Number(pending || days);
  return h("div", { className: "dash-toolbar" },
    h("span", { className: "dash-toolbar-label" }, "Showing"),
    h(Form, { method: "get", className: "period-segmented", role: "group", "aria-label": "Reporting period" },
      Object.entries(hidden).filter(([, value]) => value != null && value !== "").map(([name, value]) => h("input", { key: name, type: "hidden", name, value: String(value) })),
      options.map(value => h("button", { key: value, type: "submit", name: "days", value: String(value), className: `period-seg-btn${current === value ? " is-active" : ""}`, onClick: onPick ? () => onPick(value) : undefined }, value === 365 ? "1 Year" : `${value}D`))),
    h("span", { className: "period-caption" }, pending ? "Loading…" : caption || `Last ${Number(days) === 365 ? "12 months" : `${days} days`}`),
    children);
}
PeriodBar.propTypes = { days: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, pending: PropTypes.number, onPick: PropTypes.func, caption: PropTypes.node, hidden: PropTypes.object, options: PropTypes.arrayOf(PropTypes.number), children: PropTypes.node };

export function InfoTip({ id, label, text }) {
  return h("span", { className: "info-tip" },
    h("button", { type: "button", className: "info-tip-btn", "aria-label": `What is ${label}?`, "aria-describedby": id }, "?"),
    h("span", { role: "tooltip", id, className: "info-tip-text" }, text));
}
InfoTip.propTypes = { id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, text: PropTypes.node.isRequired };

// Headline numbers. tone: views | saves | carts | orders | wishlists (dashboard colours).
export function Metrics({ items }) {
  return h("div", { className: `kpi-grid rp-metrics rp-metrics--${items.length}` },
    items.map(item => h("div", { key: item.label, className: `kpi-card kpi-card--${item.tone || "saves"}` },
      h("div", { className: "kpi-top" },
        h("span", { className: "kpi-label" }, item.label),
        item.explain ? h(InfoTip, { id: `tip-${item.label.replace(/\W+/g, "-").toLowerCase()}`, label: item.label, text: item.explain }) : null),
      h("div", { className: "kpi-main" }, h("span", { className: `kpi-value${valueSize(item.value)}`, title: typeof item.value === "string" ? item.value : undefined }, item.value)),
      item.hint ? h("span", { className: `kpi-hint${item.hintTone ? ` rp-hint--${item.hintTone}` : ""}` }, item.hint) : null)));
}
// Long numbers (big revenue, several currencies, product names) get a smaller font so
// the card never breaks.
function valueSize(value) {
  const length = String(value ?? "").length;
  return length > 16 ? " rp-value-long" : length > 9 ? " rp-value-mid" : "";
}
Metrics.propTypes = { items: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string.isRequired, value: PropTypes.node, hint: PropTypes.node, explain: PropTypes.node, tone: PropTypes.string, hintTone: PropTypes.string })).isRequired };

export function Downloads({ href, csvLabel = "Download CSV", excelLabel = "Download Excel" }) {
  return h("div", { className: "report-export-actions" },
    h(AdminDownload, { className: "report-export-btn", href }, csvLabel),
    h(AdminDownload, { className: "report-export-btn", href: `${href}&format=xlsx` }, excelLabel));
}
Downloads.propTypes = { href: PropTypes.string.isRequired, csvLabel: PropTypes.string, excelLabel: PropTypes.string };

export function Card({ title, sub = null, actions = null, children, id }) {
  return h("section", { className: "table-card rp-card", id },
    h("div", { className: "card-title-bar" },
      h("div", null, h("h2", { className: "panel-title" }, title), sub ? h("p", { className: "rp-sub" }, sub) : null),
      actions),
    children);
}
Card.propTypes = { title: PropTypes.node.isRequired, sub: PropTypes.node, actions: PropTypes.node, children: PropTypes.node, id: PropTypes.string };

export function Notes({ summary = "How these numbers are counted", children }) {
  return h("details", { className: "report-methodology" }, h("summary", null, summary), children);
}
Notes.propTypes = { summary: PropTypes.node, children: PropTypes.node };

// tone: good | warning | critical | neutral
export function StatusChip({ tone = "neutral", children }) {
  return h("span", { className: `stock-badge is-${tone}` }, children);
}
StatusChip.propTypes = { tone: PropTypes.string, children: PropTypes.node };

// A thin bar showing a share (0-100).
export function Meter({ value, tone = "orders", label }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return h("span", { className: `rp-meter rp-meter--${tone}`, title: label }, h("span", { style: { width: `${width}%` } }));
}
Meter.propTypes = { value: PropTypes.number, tone: PropTypes.string, label: PropTypes.string };

// Grey placeholder while a new period loads.
export function ReportSkeleton({ cards = 3 }) {
  const bar = (width, height = 12, extra = "") => h("span", { className: `skel ${extra}`, style: { width, height } });
  return h("div", { className: "dash-skeleton", role: "status", "aria-live": "polite", "aria-busy": "true" },
    h("span", { className: "visually-hidden" }, "Loading the selected period…"),
    h("div", { className: `kpi-grid rp-metrics rp-metrics--${cards}`, "aria-hidden": "true" },
      Array.from({ length: cards }, (_, index) => h("div", { key: index, className: "kpi-card skel-card" }, bar("45%", 12), bar(90, 30), bar("60%", 10)))),
    h("div", { className: "table-card skel-card", "aria-hidden": "true" },
      bar(200, 18),
      [0, 1, 2, 3].map(index => h("div", { key: index, className: "skel-row" }, bar(40, 40, "skel-thumb"), h("span", { className: "skel-row-text" }, bar("60%", 12), bar("30%", 10)), bar(60, 12)))));
}
ReportSkeleton.propTypes = { cards: PropTypes.number };

// Click-to-sort column header.
export function SortHeader({ label, column, sort, onSort }) {
  const active = sort === column;
  return h("th", { "aria-sort": active ? "descending" : undefined },
    h("button", { type: "button", className: `rp-sort${active ? " is-active" : ""}`, onClick: () => onSort(column) }, label, h("span", { "aria-hidden": "true" }, active ? " ↓" : "")));
}
SortHeader.propTypes = { label: PropTypes.string.isRequired, column: PropTypes.string.isRequired, sort: PropTypes.string, onSort: PropTypes.func.isRequired };
