import { createElement as h } from "react";
import { Link } from "react-router";

const ICONS = {
  chart: [
    ["path", { d: "M3 3v18h18" }],
    ["path", { d: "M7 16l4-4 4 4 5-6" }],
  ],
  users: [
    ["path", { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" }],
    ["circle", { cx: "9", cy: "7", r: "4" }],
    ["path", { d: "M23 21v-2a4 4 0 0 0-3-3.87" }],
    ["path", { d: "M16 3.13a4 4 0 0 1 0 7.75" }],
  ],
  folder: [
    ["path", { d: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" }],
  ],
  megaphone: [
    ["path", { d: "M3 10v4a1 1 0 0 0 1 1h3l9 4V5L7 9H4a1 1 0 0 0-1 1z" }],
    ["path", { d: "M7 15l1.5 5h2.5L9.5 15" }],
    ["path", { d: "M19 8a5 5 0 0 1 0 8" }],
  ],
  calendar: [
    ["rect", { x: "3", y: "4", width: "18", height: "18", rx: "2", ry: "2" }],
    ["line", { x1: "16", y1: "2", x2: "16", y2: "6" }],
    ["line", { x1: "8", y1: "2", x2: "8", y2: "6" }],
    ["line", { x1: "3", y1: "10", x2: "21", y2: "10" }],
  ],
  sparkles: [
    ["path", { d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" }],
  ],
  shield: [
    ["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }],
    ["path", { d: "M9 12l2 2 4-4" }],
  ],
  star: [
    ["polygon", { points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" }],
  ],
};

export function EmptyState({ icon = "chart", title, description, action }) {
  const shapes = ICONS[icon] || ICONS.chart;
  const svg = h(
    "svg",
    {
      width: 22,
      height: 22,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
    },
    shapes.map(([tag, attrs], idx) => h(tag, { ...attrs, key: idx })),
  );

  return h(
    "div",
    { className: "empty-state" },
    h("div", { className: "empty-state-icon", "aria-hidden": "true" }, svg),
    h("h3", { className: "empty-state-title" }, title),
    description ? h("p", { className: "empty-state-desc" }, description) : null,
    action && action.to
      ? h(Link, { to: action.to, className: "empty-state-cta" }, action.label)
      : null,
  );
}
