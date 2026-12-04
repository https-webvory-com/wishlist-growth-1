import { createElement as h, useEffect, useMemo, useRef, useState } from "react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseIsoLocal(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value || ""));
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]) - 1,
      day: Number(match[3]),
      hour: Number(match[4]),
      minute: Number(match[5]),
    };
  }
  const d = new Date(Date.now() + 86400000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

function formatParts(p) {
  return `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}

function formatDisplay(p) {
  const shortMonth = MONTHS[p.month]?.slice(0, 3) || "";
  return `${shortMonth} ${pad2(p.day)}, ${p.year} · ${pad2(p.hour)}:${pad2(p.minute)} UTC`;
}

export function CustomDateTime({ id, name, defaultValue }) {
  const initial = useMemo(() => parseIsoLocal(defaultValue), [defaultValue]);
  const [parts, setParts] = useState(initial);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    setParts(initial);
    setViewYear(initial.year);
    setViewMonth(initial.month);
  }, [initial]);

  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    const cells = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const m = viewMonth === 0 ? 11 : viewMonth - 1;
      const y = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ year: y, month: m, day: prevMonthDays - i, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ year: viewYear, month: viewMonth, day: d, outside: false });
    }
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const m = viewMonth === 11 ? 0 : viewMonth + 1;
      const y = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ year: y, month: m, day: d, outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function shiftMonth(delta) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  function selectDay(cell) {
    setParts(prev => ({ ...prev, year: cell.year, month: cell.month, day: cell.day }));
    setViewYear(cell.year);
    setViewMonth(cell.month);
  }

  function stepTime(field, delta, max) {
    setParts(prev => ({
      ...prev,
      [field]: (prev[field] + delta + max) % max,
    }));
  }

  const calendarIcon = h(
    "svg",
    {
      className: "wg-datetime__icon",
      width: 16,
      height: 16,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    h("rect", { x: 3, y: 4, width: 18, height: 18, rx: 2, ry: 2 }),
    h("line", { x1: 16, y1: 2, x2: 16, y2: 6 }),
    h("line", { x1: 8, y1: 2, x2: 8, y2: 6 }),
    h("line", { x1: 3, y1: 10, x2: 21, y2: 10 }),
  );

  const prevChevron = h(
    "svg",
    { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" },
    h("polyline", { points: "15 18 9 12 15 6" }),
  );

  const nextChevron = h(
    "svg",
    { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" },
    h("polyline", { points: "9 18 15 12 9 6" }),
  );

  const now = new Date();
  const todayY = now.getUTCFullYear();
  const todayM = now.getUTCMonth();
  const todayD = now.getUTCDate();

  return h(
    "div",
    { className: `wg-datetime${open ? " is-open" : ""}`, ref: rootRef },
    name ? h("input", { type: "hidden", name, value: formatParts(parts) }) : null,
    h(
      "button",
      {
        type: "button",
        id,
        className: "wg-datetime__trigger",
        "aria-expanded": open,
        onClick: () => setOpen(v => !v),
      },
      h("span", { className: "wg-datetime__value" }, formatDisplay(parts)),
      calendarIcon,
    ),
    open
      ? h(
          "div",
          { className: "wg-datetime__popover", role: "dialog", "aria-label": "Choose date and UTC time" },
          h(
            "div",
            { className: "wg-datetime__header" },
            h(
              "button",
              { type: "button", className: "wg-datetime__nav", "aria-label": "Previous month", onClick: () => shiftMonth(-1) },
              prevChevron,
            ),
            h("span", { className: "wg-datetime__month" }, `${MONTHS[viewMonth]} ${viewYear}`),
            h(
              "button",
              { type: "button", className: "wg-datetime__nav", "aria-label": "Next month", onClick: () => shiftMonth(1) },
              nextChevron,
            ),
          ),
          h(
            "div",
            { className: "wg-datetime__weekdays" },
            WEEKDAYS.map(w => h("span", { key: w }, w)),
          ),
          h(
            "div",
            { className: "wg-datetime__grid" },
            calendarDays.map((cell, idx) => {
              const isSelected = cell.year === parts.year && cell.month === parts.month && cell.day === parts.day;
              const isToday = cell.year === todayY && cell.month === todayM && cell.day === todayD;
              const cls = [
                "wg-datetime__day",
                cell.outside ? "is-outside" : "",
                isSelected ? "is-selected" : "",
                isToday && !isSelected ? "is-today" : "",
              ].filter(Boolean).join(" ");
              return h(
                "button",
                {
                  key: `${cell.year}-${cell.month}-${cell.day}-${idx}`,
                  type: "button",
                  className: cls,
                  onClick: () => selectDay(cell),
                },
                String(cell.day),
              );
            }),
          ),
          h(
            "div",
            { className: "wg-datetime__time" },
            h("span", { className: "wg-datetime__time-label" }, "Time (UTC)"),
            h(
              "div",
              { className: "wg-datetime__time-controls" },
              h(
                "div",
                { className: "wg-datetime__stepper" },
                h("button", { type: "button", className: "wg-datetime__step-btn", "aria-label": "Decrease hour", onClick: () => stepTime("hour", -1, 24) }, "−"),
                h("span", { className: "wg-datetime__step-val" }, pad2(parts.hour)),
                h("button", { type: "button", className: "wg-datetime__step-btn", "aria-label": "Increase hour", onClick: () => stepTime("hour", 1, 24) }, "+"),
              ),
              h("span", { className: "wg-datetime__colon" }, ":"),
              h(
                "div",
                { className: "wg-datetime__stepper" },
                h("button", { type: "button", className: "wg-datetime__step-btn", "aria-label": "Decrease minute", onClick: () => stepTime("minute", -5, 60) }, "−"),
                h("span", { className: "wg-datetime__step-val" }, pad2(parts.minute)),
                h("button", { type: "button", className: "wg-datetime__step-btn", "aria-label": "Increase minute", onClick: () => stepTime("minute", 5, 60) }, "+"),
              ),
            ),
          ),
          h(
            "div",
            { className: "wg-datetime__footer" },
            h(
              "button",
              {
                type: "button",
                className: "wg-datetime__ghost-btn",
                onClick: () => {
                  const t = new Date(Date.now() + 86400000);
                  const next = { year: t.getUTCFullYear(), month: t.getUTCMonth(), day: t.getUTCDate(), hour: 9, minute: 0 };
                  setParts(next);
                  setViewYear(next.year);
                  setViewMonth(next.month);
                },
              },
              "Tomorrow 09:00",
            ),
            h(
              "button",
              { type: "button", className: "wg-datetime__done-btn", onClick: () => setOpen(false) },
              "Done",
            ),
          ),
        )
      : null,
  );
}
