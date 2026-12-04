import { canRole, permissionForPath } from "./roles.js";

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
    page("/app/creators", "Creator collections", { roadmap: true }),
    page("/app/data-requests", "Data requests", { plan: false }),
  ] },
  { id: "marketing", label: "Marketing", pages: [
    page("/app/recovery", "Recovery", { roadmap: true }),
    page("/app/offers", "Recovery offers", { roadmap: true }),
    page("/app/segments", "Segments", { roadmap: true }),
    page("/app/advertising", "Ad audiences", { roadmap: true }),
    page("/app/ad-campaigns", "Ad campaigns", { roadmap: true }),
    page("/app/template_customize", "Email templates"),
  ] },
  { id: "storefront", label: "Storefront", pages: [
    page("/app/customization", "Appearance"),
    page("/app/experience", "Experience", { roadmap: true }),
    page("/app/branding", "Branding", { roadmap: true, plan: false }),
  ] },
  { id: "workspace", label: "Workspace", pages: [
    page("/app/organization", "Stores", { roadmap: true }),
    page("/app/agency", "Agency", { roadmap: true }),
    page("/app/team", "Team", { roadmap: true, plan: false, unconfigured: true }),
  ] },
  { id: "settings", label: "Settings", pages: [
    page("/app/pricing", "Plans & billing", { plan: false }),
    page("/app/settings", "Integrations"),
    page("/app/report-schedules", "Scheduled reports", { roadmap: true }),
    page("/app/connections", "POS & Hydrogen", { roadmap: true, plan: false }),
    page("/app/security", "Data retention", { roadmap: true, plan: false }),
    page("/app/audit", "Audit history", { roadmap: true, plan: false }),
  ] },
];

// Pages opened from inside another page instead of the menu. They keep that page's
// category and highlight it in the side panel.
const PARENT_PAGES = {
  "/app/collection-reports": "/app/reports",
  "/app/customer-value": "/app/reports",
  "/app/campaign-profit": "/app/campaigns",
};

export function menuPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/app/cancel") return "/app/pricing";
  if (path === "/app/analytics") return "/app";
  return PARENT_PAGES[path] || path;
}

export function adminNavigation({ access, hasPlan, roadmapFeaturesEnabled }) {
  const role = access?.role || "legacy";
  return groups.map(group => ({ ...group, pages: group.pages.filter(item =>
    (!item.plan || hasPlan) && (!item.roadmap || roadmapFeaturesEnabled) &&
    (permissionForPath(item.href) === "pricing.read" || canRole(role, permissionForPath(item.href)) || item.unconfigured && !access?.configured)
  ).map(({ href, label }) => ({ href, label })) })).filter(group => group.pages.length);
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
