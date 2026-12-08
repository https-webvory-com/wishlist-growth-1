// Which admin pages each plan opens (owner's decision, 2026-12-08):
// - Free: Dashboard, basic wishlist analytics, appearance, settings, plans, help, privacy.
// - Starter: adds Wishlist reports, Customers, Reminders, stock and price alerts, Klaviyo
//   (alerts are also checked by hasAlertAccess in planLimit.server.js).
// - Pro: adds Campaigns, Customer value, Collection reports, Team, POS & Hydrogen
//   connections, Agency, advertising and Scheduled reports.
// Shared by the server gate (access.server.js) and the admin menu, so keep it free of
// server-only imports.
export const TIERS = ["free", "starter", "pro"];
export const TIER_LABELS = { free: "Free", starter: "Starter", pro: "Pro" };

const PLAN_TIER = {
  "Free": "free",
  "Custom Free": "pro",
  "Starter Monthly": "starter",
  "Starter Annual": "starter",
  "Pro Monthly": "pro",
  "Pro Annual": "pro",
};

// A page and everything under it (for example /app/reports/download).
const PAGE_TIER = {
  "/app/reports": "starter",
  "/app/customers": "starter",
  "/app/recovery": "starter",
  "/app/template_customize": "starter",
  "/app/campaigns": "pro",
  "/app/campaign-profit": "pro",
  "/app/customer-value": "pro",
  "/app/collection-reports": "pro",
  "/app/team": "pro",
  "/app/connections": "pro",
  "/app/agency": "pro",
  "/app/advertising": "pro",
  "/app/ad-campaigns": "pro",
  "/app/report-schedules": "pro",
};

export function tierForPlan(planName) {
  return PLAN_TIER[planName] || "free";
}

// The plan tier a path needs; every page not listed is open on Free.
export function requiredTier(pathname) {
  const path = String(pathname || "").toLowerCase().replace(/\/+/g, "/").replace(/\/+$/, "");
  for (const [page, tier] of Object.entries(PAGE_TIER)) {
    if (path === page || path.startsWith(`${page}/`)) return tier;
  }
  return "free";
}

export function tierAllows(tier, needed) {
  return TIERS.indexOf(tier) >= TIERS.indexOf(needed || "free");
}
