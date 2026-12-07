export const TEAM_ROLES = ["owner", "admin", "marketing", "analyst", "support"];
const permissions = {
  marketing: ["reports.read", "marketing.manage"],
  analyst: ["reports.read", "audit.read"],
  support: ["customers.read"],
};
// Pages every signed-in staff member may open, whatever their role.
const OPEN_PERMISSIONS = new Set(["pricing.read", "help.read"]);
export const isOpenPermission = permission => OPEN_PERMISSIONS.has(permission);
export function canRole(role, permission) {
  if (role === "owner" || role === "admin") return true;
  if (role === "legacy") return permission !== "team.manage";
  return Object.hasOwn(permissions, role) && permissions[role].includes(permission);
}
export function permissionForPath(path, method = "GET") {
  if (path === "/app/pricing" || path === "/app/pricing/") return method === "GET" ? "pricing.read" : "billing.manage";
  if (path === "/app/faq" || path === "/app/faq/") return method === "GET" ? "help.read" : "app.manage";
  if (path === "/app" || path === "/app/") return method === "GET" ? "reports.read" : "billing.manage";
  if (/^\/app\/ad-campaigns(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/campaigns(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/campaign-profit(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/advertising(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/agency(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/organization(\/|$)/.test(path)) return method === "GET" ? "reports.read" : "marketing.manage";
  if (/^\/app\/(analytics|dashboard-data|reports|collection-reports|customer-value|organization|segments)(\/|$)/.test(path)) return "reports.read";
  if (/^\/app\/(customers|data-requests)(\/|$)/.test(path)) return "customers.read";
  if (/^\/app\/(settings|customization|experience|recovery|offers|template_customize|report-schedules)(\/|$)/.test(path)) return "marketing.manage";
  if (/^\/app\/team(\/|$)/.test(path)) return "team.manage";
  if (/^\/app\/security(\/|$)/.test(path)) return "security.manage";
  if (/^\/app\/connections(\/|$)/.test(path)) return "security.manage";
  if (/^\/app\/branding(\/|$)/.test(path)) return "security.manage";
  if (/^\/app\/audit(\/|$)/.test(path)) return "audit.read";
  if (/^\/app\/cancel(\/|$)/.test(path)) return "billing.manage";
  return "app.manage";
}
