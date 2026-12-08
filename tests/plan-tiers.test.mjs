import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { requiredTier, tierAllows, tierForPlan } from "../app/utils/plan-tiers.js";
import { adminNavigation } from "../app/utils/admin-navigation.js";
import { load, root } from "./helpers/modules.mjs";

const dbPath = path.join(root, "app/db.server.js");
const SHOP = "client.myshopify.com";
// Rollout on, so only the plan decides.
const ROLLOUT = { APP_ROADMAP_SHOPS: SHOP };
const context = { session: { shop: SHOP, isOnline: false }, sessionToken: { sub: "42" } };

function client(planName, { draft = false, connection = false } = {}) {
  return {
    plan: { findUnique: async () => planName ? { planName, status: "ACTIVE" } : null },
    teamMember: { count: async () => 0 },
    auditEntry: { create: async () => {} },
    adCampaignDraft: { findFirst: async () => draft ? { id: "d" } : null },
    adConnection: { findFirst: async () => connection ? { id: "c" } : null },
  };
}
const access = () => load("app/utils/access.server.js", { [dbPath]: { default: {} } });
const get = (pathname, query = "") => new Request(`https://app.test${pathname}${query}`);
const post = (pathname, intent) => new Request(`https://app.test${pathname}`, { method: "POST", body: new URLSearchParams({ intent }) });

test("plans map to tiers; unknown plans are Free", () => {
  assert.equal(tierForPlan("Free"), "free");
  assert.equal(tierForPlan("Starter Annual"), "starter");
  assert.equal(tierForPlan("Pro Monthly"), "pro");
  assert.equal(tierForPlan("Custom Free"), "pro");
  assert.equal(tierForPlan("Something else"), "free");
  assert.equal(requiredTier("/app"), "free");
  assert.equal(requiredTier("/app/pricing"), "free");
  assert.equal(requiredTier("/app/data-requests/download"), "free");
  assert.equal(requiredTier("/app/reports/download"), "starter");
  assert.equal(requiredTier("/APP/Campaigns/"), "pro");
  assert.equal(requiredTier("/app/reportsx"), "free");
  assert.ok(tierAllows("pro", "starter") && !tierAllows("starter", "pro") && tierAllows("free", "free"));
});

test("a Free store opening a Starter or Pro page goes to Plans & billing; saving or downloading is refused", async () => {
  const api = await access();
  await assert.rejects(api.authorizeAdminContext(context, get("/app/reports", "?shop=client.myshopify.com&host=abc&embedded=1&id_token=secret"), client(null), ROLLOUT), error => {
    assert.equal(error.status, 302);
    const target = new URL(error.headers.get("Location"), "https://app.test");
    assert.equal(target.pathname, "/app/pricing");
    assert.equal(target.searchParams.get("locked"), "starter");
    assert.equal(target.searchParams.get("host"), "abc");
    assert.equal(target.searchParams.has("id_token"), false);
    return true;
  });
  await assert.rejects(api.authorizeAdminContext(context, get("/app/reports/download"), client("Free"), ROLLOUT), error => error.status === 403);
  await assert.rejects(api.authorizeAdminContext(context, post("/app/customers", "save"), client("Free"), ROLLOUT), error => error.status === 403);
  for (const page of ["/app", "/app/analytics", "/app/settings", "/app/pricing", "/app/data-requests", "/app/faq"]) {
    assert.equal((await api.authorizeAdminContext(context, get(page), client("Free"), ROLLOUT)).access.role, "legacy", page);
  }
});

test("Starter opens Starter pages but not Pro pages; Pro and Custom Free open everything", async () => {
  const api = await access();
  for (const page of ["/app/reports", "/app/customers", "/app/recovery", "/app/template_customize"]) await api.authorizeAdminContext(context, get(page), client("Starter Monthly"), ROLLOUT);
  for (const page of ["/app/campaigns", "/app/customer-value", "/app/collection-reports", "/app/team", "/app/connections", "/app/agency", "/app/report-schedules"]) {
    await assert.rejects(api.authorizeAdminContext(context, get(page), client("Starter Monthly"), ROLLOUT), error => error.status === 302 && error.headers.get("Location").includes("locked=pro"), page);
  }
  for (const plan of ["Pro Annual", "Custom Free"]) await api.authorizeAdminContext(context, get("/app/campaigns"), client(plan), ROLLOUT);
});

test("the owner's own stores open every page without a subscription, also ones added on the server", async () => {
  const api = await access();
  const own = { ...context, session: { shop: "thedressoutlet.myshopify.com", isOnline: false } };
  await api.authorizeAdminContext(own, get("/app/campaigns"), client(null), { APP_ROADMAP_ALL_SHOPS: "true" });
  const plans = await load("app/utils/planLimit.server.js", { [dbPath]: { default: {} } }, { process: { env: {} } });
  for (const shop of ["TheDressOutlet.myshopify.com", "thedressoutletuk.myshopify.com", "wholesaledressoutlet.myshopify.com", "discountdresses.myshopify.com", "immediateapparel.myshopify.com", "collection-filter-pro.myshopify.com"]) assert.equal(plans.isFullAccessStore(shop), true, shop);
  assert.equal(plans.isFullAccessStore("client.myshopify.com"), false);
  assert.equal(plans.isFullAccessStore("extra.myshopify.com", { FULL_ACCESS_STORES: " extra.myshopify.com , other.myshopify.com" }), true);
  assert.equal(plans.isFullAccessStore("client.myshopify.com", { FULL_ACCESS_STORES: "extra.myshopify.com" }), false);
  assert.equal(plans.isFullAccessStore(""), false);
});

test("after a plan ends, ads can still be stopped and connections deleted, but nothing started", async () => {
  const api = await access();
  await assert.rejects(api.authorizeAdminContext(context, get("/app/ad-campaigns"), client(null), ROLLOUT), error => error.status === 302);
  const withCampaign = client(null, { draft: true });
  await api.authorizeAdminContext(context, get("/app/ad-campaigns"), withCampaign, ROLLOUT);
  for (const intent of ["pause", "refresh"]) await api.authorizeAdminContext(context, post("/app/ad-campaigns", intent), withCampaign, ROLLOUT);
  for (const intent of ["activate", "budget", "create"]) await assert.rejects(api.authorizeAdminContext(context, post("/app/ad-campaigns", intent), withCampaign, ROLLOUT), error => error.status === 403, intent);
  const withConnection = client("Starter Monthly", { connection: true });
  await api.authorizeAdminContext(context, post("/app/advertising", "disconnect"), withConnection, ROLLOUT);
  for (const intent of ["save", "sync"]) await assert.rejects(api.authorizeAdminContext(context, post("/app/advertising", intent), withConnection, ROLLOUT), error => error.status === 403, intent);
});

test("paid features check the plan tier: ads and scheduled reports need Pro", async () => {
  const load_ = planName => load("app/utils/planLimit.server.js", { [dbPath]: { default: { plan: { findUnique: async () => ({ planName, status: "ACTIVE" }) }, analytics: { count: async () => 0 } } } }, { process: { env: {} } });
  const starter = await load_("Starter Monthly"), pro = await load_("Pro Monthly");
  assert.equal(await starter.hasIntegrationAccess(SHOP), true);
  assert.equal(await starter.hasIntegrationAccess(SHOP, "pro"), false);
  await assert.rejects(starter.requireIntegrationAccess(SHOP, "pro"), error => error.status === 403);
  assert.equal(await pro.hasIntegrationAccess(SHOP, "pro"), true);
  assert.equal(await starter.shopPlanTier(SHOP), "starter");
});

test("the menu keeps locked pages with the plan they need", () => {
  const base = { access: { role: "legacy", configured: false }, hasPlan: true, roadmapFeaturesEnabled: true };
  const pages = planTier => adminNavigation({ ...base, planTier }).flatMap(group => group.pages);
  const free = pages("free");
  assert.equal(free.find(item => item.href === "/app/reports").locked, "Starter");
  assert.equal(free.find(item => item.href === "/app/campaigns").locked, "Pro");
  assert.equal(free.find(item => item.href === "/app").locked, undefined);
  assert.equal(pages("starter").find(item => item.href === "/app/reports").locked, undefined);
  assert.ok(pages("pro").every(item => !item.locked));
  assert.ok(pages(undefined).every(item => !item.locked));
});
