// Date helpers shared by the Dashboard page (browser) and its data loader (server).
// Pure functions only: no database or Shopify access, so this file is safe in the browser.

export const DAY = 86400000;
// The chart reads at most this many events; above it the chart says it is showing the latest.
export const TREND_LIMIT = 50000;
export const utcDay = date => date.toISOString().slice(0, 10);

const MAX_CUSTOM_DAYS = 366;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Reads ?from=YYYY-MM-DD&to=YYYY-MM-DD (whole UTC days, both included).
// Returns null for anything missing, malformed, reversed, in the future or longer than a year.
export function parseCustomRange(params, now) {
  const from = params.get("from"), to = params.get("to");
  if (!DATE_PATTERN.test(from || "") || !DATE_PATTERN.test(to || "")) return null;
  const start = Date.parse(`${from}T00:00:00.000Z`), last = Date.parse(`${to}T00:00:00.000Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (!Number.isFinite(start) || !Number.isFinite(last) || utcDay(new Date(start)) !== from || utcDay(new Date(last)) !== to) return null;
  if (start > last || last > today) return null;
  const length = Math.round((last - start) / DAY) + 1;
  if (length > MAX_CUSTOM_DAYS) return null;
  return { from, to, since: new Date(start), until: new Date(last + DAY), lastDay: new Date(last), length };
}
