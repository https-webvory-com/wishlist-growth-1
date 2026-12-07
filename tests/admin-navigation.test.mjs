import test from "node:test";
import assert from "node:assert/strict";
import { adminNavigation, activeAdminGroup, adminGroupHref, menuPath } from "../app/utils/admin-navigation.js";
import { canRole, isOpenPermission, permissionForPath } from "../app/utils/roles.js";
import { isOriginalAdminPath } from "../app/utils/launch-mode.js";
import { renderAdmin } from "./helpers/render-admin.mjs";

const full = { hasPlan: true, roadmapFeaturesEnabled: true, access: { role: "owner", configured: true } };
const pages = groups => groups.flatMap(group => group.pages.map(item => item.href));

test("the menu keeps a wishlist-focused set of pages in eight categories without duplicates", () => {
  const groups = adminNavigation(full), hrefs = pages(groups);
  assert.equal(groups.length, 8); assert.equal(hrefs.length, 18); assert.equal(new Set(hrefs).size, hrefs.length);
  for (const href of ["/app", "/app/pricing", "/app/data-requests", "/app/reports", "/app/campaigns", "/app/organization", "/app/experience", "/app/recovery", "/app/report-schedules", "/app/settings", "/app/customers", "/app/customization", "/app/template_customize", "/app/team", "/app/security", "/app/connections", "/app/audit", "/app/faq"]) assert.ok(hrefs.includes(href), href);
  assert.deepEqual(groups.find(group => group.id === "reports").pages.map(item => item.label), ["Wishlist reports", "Campaigns"]);
  assert.ok(groups.find(group => group.id === "settings").pages.some(item => item.href === "/app/report-schedules"));
  assert.deepEqual(groups.find(group => group.id === "customers").pages.map(item => item.label), ["Customers", "Data requests"]);
  assert.ok(!hrefs.includes("/app/segments") && !hrefs.includes("/app/creators") && !hrefs.includes("/app/offers"));
  assert.deepEqual(groups.find(group => group.id === "marketing").pages.map(item => item.label), ["Reminders", "Email templates"]);
  assert.deepEqual(groups.find(group => group.id === "storefront").pages.map(item => item.label), ["Appearance", "Features"]);
  assert.deepEqual(groups.find(group => group.id === "workspace").pages.map(item => item.label), ["Stores", "Team"]);
  assert.ok(!hrefs.includes("/app/agency")); assert.equal(menuPath("/app/agency"), "/app/organization"); assert.equal(activeAdminGroup(groups, "/app/agency").id, "workspace");
  // Branded shared lists left the menu; it opens from Wishlist features inside Storefront.
  assert.ok(!hrefs.includes("/app/branding")); assert.equal(menuPath("/app/branding"), "/app/experience"); assert.equal(activeAdminGroup(groups, "/app/branding").id, "storefront");
  // Ad pages left the menu but still open (from the Dashboard) inside Marketing.
  for (const href of ["/app/advertising", "/app/ad-campaigns"]) { assert.ok(!hrefs.includes(href), href); assert.equal(menuPath(href), "/app/recovery"); assert.equal(activeAdminGroup(groups, href).id, "marketing"); }
  // Pages opened from inside a report page are not in the menu but keep its category and highlight.
  for (const [href, parent] of [["/app/collection-reports", "/app/reports"], ["/app/customer-value", "/app/reports"], ["/app/campaign-profit", "/app/campaigns"]]) {
    assert.ok(!hrefs.includes(href), href); assert.equal(menuPath(href), parent); assert.equal(activeAdminGroup(groups, href).id, "reports");
  }
});

test("category entry points and secondary pages obey each staff role rather than routing to a forbidden first page", () => {
  for (const role of ["owner", "admin", "marketing", "analyst", "support", "unassigned", "constructor"]) {
    const groups = adminNavigation({ ...full, access: { role, configured: true } });
    assert.ok(groups.length <= 8);
    for (const group of groups) {
      assert.ok(group.pages.length);
      const permitted = href => isOpenPermission(permissionForPath(href)) || canRole(role, permissionForPath(href));
      assert.ok(permitted(adminGroupHref(group, "/app/unknown")));
      for (const page of group.pages) assert.ok(permitted(page.href), `${role}: ${page.href}`);
    }
  }
  const analyst = adminNavigation({ ...full, access: { role: "analyst", configured: true } });
  assert.equal(analyst.find(group => group.id === "marketing"), undefined); // reminders and templates need marketing.manage
  assert.ok(!pages(analyst).includes("/app/recovery")); assert.ok(!pages(analyst).includes("/app/report-schedules"));
  assert.deepEqual(pages(adminNavigation({ ...full, access: { role: "unassigned", configured: true } })), ["/app/pricing", "/app/faq"]);
});

test("disabled rollout hides every roadmap destination while preserving original pages, billing and team bootstrap visibility", () => {
  const original = adminNavigation({ ...full, roadmapFeaturesEnabled: false });
  assert.ok(pages(original).every(isOriginalAdminPath));
  assert.deepEqual(new Set(pages(original)), new Set(["/app", "/app/pricing", "/app/customers", "/app/settings", "/app/customization", "/app/template_customize", "/app/data-requests", "/app/faq"]));
  const noPlan = pages(adminNavigation({ ...full, hasPlan: false }));
  assert.ok(noPlan.includes("/app/pricing")); assert.ok(noPlan.includes("/app/data-requests")); assert.ok(!noPlan.includes("/app/reports")); assert.ok(!noPlan.includes("/app/customization"));
  assert.ok(pages(adminNavigation({ ...full, access: { role: "legacy", configured: false } })).includes("/app/team"));
});

test("direct page URLs resolve their category and keep the active sidebar destination matched to the leaf", () => {
  const groups = adminNavigation(full);
  assert.equal(activeAdminGroup(groups, "/app/collection-reports/").id, "reports");
  assert.equal(activeAdminGroup(groups, "/app/campaign-profit").id, "reports");
  assert.equal(activeAdminGroup(groups, "/app/cancel").id, "settings");
  assert.equal(adminGroupHref(groups[1], "/app/collection-reports"), "/app/collection-reports");
  assert.equal(adminGroupHref(groups[0], "/app/recovery"), "/app");
  assert.equal(activeAdminGroup(groups, "/app/unknown"), null);
});

test("admin layout renders category links and an accessible current-page subnavigation, including plans under Settings", async () => {
  const html = await renderAdmin("app", { ...full, apiKey: "synthetic", pathname: "/app/collection-reports" });
  const sidebar = html.match(/<s-app-nav>(.*?)<\/s-app-nav>/s)[1];
  assert.equal((sidebar.match(/<s-link/g) || []).length, 9); assert.match(sidebar, /href="\/app" rel="home"/);
  assert.match(sidebar, /href="\/app\/collection-reports">Reports/);
  assert.doesNotMatch(sidebar, />Recovery offers<|>Campaign attribution<|>Audit history</);
  assert.match(html, /aria-label="Reports pages"/); assert.match(html, /aria-current="page" href="\/app\/reports">Wishlist reports/); assert.doesNotMatch(html, />Sales forecasts<|>Intent insights</);
  const pricing = await renderAdmin("app", { ...full, apiKey: "synthetic", pathname: "/app/pricing" });
  assert.match(pricing, /aria-label="Settings pages"/); assert.match(pricing, /Plans &amp; billing/);
});

test("help and FAQ is open to every role and kept when the roadmap rollout is off", () => {
  assert.equal(permissionForPath("/app/faq"), "help.read"); assert.ok(isOpenPermission("help.read")); assert.equal(permissionForPath("/app/faq", "POST"), "app.manage");
  for (const role of ["owner", "admin", "marketing", "analyst", "support", "unassigned"]) assert.ok(pages(adminNavigation({ ...full, access: { role, configured: true } })).includes("/app/faq"), role);
  assert.ok(pages(adminNavigation({ ...full, roadmapFeaturesEnabled: false, hasPlan: false })).includes("/app/faq"));
  assert.ok(isOriginalAdminPath("/app/faq"));
});
