// Default to the original experience. Operators opt stores in with APP_ROADMAP_SHOPS
// (comma-separated exact *.myshopify.com domains; "*" is ignored on purpose) or turn the
// rollout on for every store with APP_ROADMAP_ALL_SHOPS=true.
const SHOP_DOMAIN = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

export function roadmapAllShops(environment = {}) {
  return String(environment.APP_ROADMAP_ALL_SHOPS || "").trim().toLowerCase() === "true";
}

export function roadmapShops(environment = {}) {
  const value = environment.APP_ROADMAP_SHOPS;
  if (typeof value !== "string") return [];
  return [...new Set(value.split(",").map(shop => shop.trim().toLowerCase())
    .filter(shop => SHOP_DOMAIN.test(shop)))];
}

// Prisma filter for the stores the background worker serves: undefined = every store.
export function roadmapShopFilter(environment = {}) {
  return roadmapAllShops(environment) ? undefined : { in: roadmapShops(environment) };
}

export function roadmapEnabledForShop(shop, environment = {}) {
  if (typeof shop !== "string") return false;
  if (roadmapAllShops(environment)) return SHOP_DOMAIN.test(shop);
  return roadmapShops(environment).includes(shop);
}

const originalAdminPaths = new Set([
  "/app", "/app/pricing", "/app/analytics", "/app/customers", "/app/settings",
  "/app/customization", "/app/template_customize", "/app/data-requests", "/app/data-requests/download",
  "/app/cancel", "/app/faq",
  // Data for the Dashboard (/app); without it the Dashboard of a store outside the
  // rollout list showed a 404 (2026-12-07).
  "/app/dashboard-data",
]);

export function isOriginalAdminPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return originalAdminPaths.has(path);
}
