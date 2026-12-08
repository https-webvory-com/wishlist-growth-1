import { canRole, isOpenPermission, permissionForPath } from "./roles.js";
import { requiredTier, tierAllows, TIER_LABELS } from "./plan-tiers.js";

const page = (href, label, options = {}) => ({ href, label, plan: true, roadmap: false, ...options });
const groups = [
  { id: "overview", label: "Dashboard", pages: [
    page("/app", "Dashboard"),
  ] },
  { id: "reports", label: "Reports", pages: [
    page("/app/reports", "Wishlist reports", { roadmap: true }),
    page("/app/campaigns", "Campaigns", { roadmap: true }),
  ] },
  { id: "customers", label: "Customers", pages: [
    page("/app/customers", "Customers"),
    page("/app/data-requests", "Data requests", { plan: false }),
  ] },
  { id: "marketing", label: "Marketing", pages: [
    page("/app/recovery", "Reminders", { roadmap: true }),
    page("/app/template_customize", "Email templates"),
  ] },
  { id: "storefront", label: "Storefront", pages: [
    page("/app/customization", "Appearance"),
    page("/app/experience", "Features", { roadmap: true }),
  ] },
  { id: "workspace", label: "Workspace", pages: [
    page("/app/organization", "Stores", { roadmap: true }),
    page("/app/team", "Team", { roadmap: true, plan: false, unconfigured: true }),
  ] },
  { id: "settings", label: "Settings", pages: [
    page("/app/pricing", "Plans & billing", { plan: false }),
    page("/app/settings", "Alerts & integrations"),
    page("/app/report-schedules", "Scheduled reports", { roadmap: true }),
    page("/app/connections", "POS & Hydrogen", { roadmap: true, plan: false }),
    page("/app/security", "Data retention", { roadmap: true, plan: false }),
    page("/app/audit", "Audit history", { roadmap: true, plan: false }),
  ] },
  { id: "help", label: "Help", pages: [
    page("/app/faq", "Help & FAQ", { plan: false }),
  ] },
];

// Pages opened from inside another page instead of the menu. They keep that page's
// category and highlight it in the side panel.
const PARENT_PAGES = {
  "/app/collection-reports": "/app/reports",
  "/app/customer-value": "/app/reports",
  "/app/campaign-profit": "/app/campaigns",
  // Hidden from the menu (2026-12-07) but still open from the Dashboard while a store has
  // ad connections, so they can be disconnected and running Meta campaigns stopped.
  "/app/advertising": "/app/recovery",
  "/app/ad-campaigns": "/app/recovery",
  // Hidden from the menu (2026-12-07); opened from Wishlist features and Agency.
  "/app/branding": "/app/experience",
  // Hidden from the menu (2026-12-07); opened from Stores ("Client records").
  "/app/agency": "/app/organization",
};

export function menuPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/app/cancel") return "/app/pricing";
  if (path === "/app/analytics") return "/app";
  return PARENT_PAGES[path] || path;
}

// With planTier, a page the plan does not include stays in the menu with the plan it needs
// ("locked": "Starter" or "Pro"); opening it shows Plans & billing.
export function adminNavigation({ access, hasPlan, roadmapFeaturesEnabled, planTier }) {
  const role = access?.role || "legacy";
  return groups.map(group => ({ ...group, pages: group.pages.filter(item =>
    (!item.plan || hasPlan) && (!item.roadmap || roadmapFeaturesEnabled) &&
    (isOpenPermission(permissionForPath(item.href)) || canRole(role, permissionForPath(item.href)) || item.unconfigured && !access?.configured)
  ).map(({ href, label }) => {
    const needed = requiredTier(href);
    return planTier && !tierAllows(planTier, needed) ? { href, label, locked: TIER_LABELS[needed] } : { href, label };
  }) })).filter(group => group.pages.length);
}

export function activeAdminGroup(navigation, pathname) {
  const href = menuPath(pathname);
  return navigation.find(group => group.pages.some(item => item.href === href)) || null;
}

export function adminGroupHref(group, pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const inGroup = href => group.pages.some(item => item.href === href);
  return inGroup(path) || inGroup(PARENT_PAGES[path]) ? path : group.pages[0].href;
}
