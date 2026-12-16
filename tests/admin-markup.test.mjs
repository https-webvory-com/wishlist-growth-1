import assert from "node:assert/strict";
import path from "node:path";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { summarizeReports } from "../app/utils/reports.js";
import { summarizeCohorts } from "../app/utils/cohorts.js";
import { summarizeCustomerValue } from "../app/utils/customer-value.server.js";
import { root } from "./helpers/modules.mjs";
import { renderAdmin as renderRoute } from "./helpers/render-admin.mjs";
import { parseCustomRange } from "../app/utils/dashboard-period.js";

test("Google connection uses a native named submit button and a token-authenticated consent control", async () => {
  const data = { connections: [], canConnect: true, canManage: true, vaultReady: true, googleOAuthReady: true };
  const html = await renderRoute("app.advertising", data, { oauthStartUrl: "/oauth/advertising/google/start?shop=fixture.myshopify.com" });
  assert.match(html, /<button[^>]*name="connectGoogle"[^>]*value="on"[^>]*>Connect with Google<\/button>/);
  assert.match(html, /<button[^>]*data-oauth-start="\/oauth\/advertising\/google\/start/);
  assert.match(html, /sync stays paused for new connections/);
  const analyst = await renderRoute("app.advertising", { ...data, canConnect: false });
  assert.doesNotMatch(analyst, /name="connectGoogle"|name="token"/);
});

test("Pinterest connection exposes a native button only to credential managers and labels its consent link", async () => {
  const data = { connections: [], canConnect: true, canManage: true, vaultReady: true, pinterestOAuthReady: true };
  const html = await renderRoute("app.advertising", data, { oauthProvider: "pinterest", oauthStartUrl: "/oauth/advertising/pinterest/start?shop=fixture.myshopify.com" });
  assert.match(html, /<button[^>]*name="connectPinterest"[^>]*value="on"[^>]*>Connect with Pinterest<\/button>/);
  assert.match(html, /Continue to Pinterest/);
  const disabled = await renderRoute("app.advertising", { ...data, pinterestOAuthReady: false });
  assert.match(disabled, /name="connectPinterest"[^>]*disabled/);
  const analyst = await renderRoute("app.advertising", { ...data, canConnect: false });
  assert.doesNotMatch(analyst, /name="connectPinterest"/);
});

for (const [provider, label, flag] of [["meta", "Meta", "metaOAuthReady"], ["tiktok", "TikTok", "tiktokOAuthReady"]]) test(`${label} connection has its own native control, provider label and role gate`, async () => {
  const data = { connections: [], canConnect: true, canManage: true, vaultReady: true, [flag]: true, metaApiVersion: "v27.0" };
  const html = await renderRoute("app.advertising", data, { oauthProvider: provider, oauthStartUrl: `/oauth/advertising/${provider}/start?shop=fixture.myshopify.com` });
  assert.match(html, new RegExp(`<button[^>]*name="connect${label}"[^>]*value="on"[^>]*>Connect with ${label}<`));
  assert.match(html, new RegExp(`Continue to ${label}`));
  const analyst = await renderRoute("app.advertising", { ...data, canConnect: false }); assert.doesNotMatch(analyst, new RegExp(`name="connect${label}"`));
});

test("Meta expiry status distinguishes a verified deadline from no scheduled expiry and stays readable to analysts", async () => {
  const connection = { provider: "meta", accountId: "1234567890", audienceId: "22", authMode: "meta_oauth", enabled: false, _count: { members: 0 }, tokenExpiresAt: "2026-12-10T07:00:00Z" };
  const data = { connections: [connection], canConnect: false, canManage: false };
  const html = await renderRoute("app.advertising", data);
  assert.match(html, /Meta access expires at 2026-12-10T07:00:00.000Z \(UTC\)/); assert.doesNotMatch(html, /name="token"/);
  const timeless = await renderRoute("app.advertising", { ...data, connections: [{ ...connection, tokenExpiresAt: null }] });
  assert.match(timeless, /Meta reported no scheduled access expiry/);
  const unknown = await renderRoute("app.advertising", { ...data, connections: [{ ...connection, tokenExpiresAt: "invalid" }] });
  assert.match(unknown, /Meta access expiry is unavailable/);
});

test("cohort reports explain pending observations, retention and incomplete source data", async () => {
  const report = { ...summarizeReports([], [], 30), days: 30, asOf: "2026-11-30T12:00:00.000Z", cohorts: summarizeCohorts([], { from: "2026-11-01", to: "2026-11-30" }) };
  const html = await renderRoute("app.reports", report);
  assert.match(html, /Shopper journey/); assert.match(html, /unique wishlist-owner cohorts/);
  assert.match(html, /Observed save to cart: Not yet available/);
  assert.doesNotMatch(html, /Not yet available%|NaN|Infinity/);
  assert.match(html, /Came back later/); assert.match(html, /wishlist activity retention/);
  assert.match(html, /download=cohorts&amp;format=xlsx/);
  assert.match(html, /asOf=2026-11-30T12%3A00%3A00.000Z/);
  const unavailable = await renderRoute("app.reports", { ...report, cohorts: { available: false, reason: "Incomplete source withheld" } });
  assert.match(unavailable, /Incomplete source withheld/);
  assert.doesNotMatch(unavailable, /download=cohorts|Bought it/);
});

test("customizer renders an accessible reset modal and identified color editors", async () => {
  const schema = await readFile(path.join(root, "prisma/schema.prisma"), "utf8");
  const model = schema.split("model Customization {")[1].split("\n}")[0];
  const customization = Object.fromEntries([...model.matchAll(/^\s+(\w+)\s+\w+\s+@default\(("[^"]*"|\d+|true|false)\)/gm)].map(match => [match[1], JSON.parse(match[2])]));
  const html = await renderRoute("app.customization", { customization, editThemeUrl: "https://admin.shopify.com/test-theme" });
  const modal = html.match(/<s-modal\b[^>]*>/)[0];
  assert.match(modal, /heading="Reset Customizer Style\?"/);
  assert.match(modal, /accessibilityLabel="Reset customization styles to defaults"/);
  for (const tag of html.matchAll(/<input\b[^>]*class="premium-hex-input"[^>]*>/g)) {
    assert.match(tag[0], /id="[^"]+-hex"/);
    assert.match(tag[0], /aria-label="[^"]+ hex value"/);
  }
  assert.ok((html.match(/class="premium-hex-input"/g) || []).length > 5);
  assert.match(html, /id="preview-empty-wishlist"/);
  assert.match(html, /slot="secondary-actions"/);
});

test("integration switches have meaningful accessible names", async () => {
  const html = await renderRoute("app.settings", { isFreePlan: false, currentPlan: "Starter Monthly", limitStatus: null });
  for (const label of ["Enable price drop notifications", "Enable back-in-stock notifications", "Enable Shopify Flow triggers"]) assert.ok(html.includes(`aria-label="${label}"`));
});

test("email templates show a sandboxed preview first, with the HTML code one click away", async () => {
  const html = await renderRoute("app.template_customize", { settings: {}, shopName: "fixture" });
  assert.match(html, /<iframe[^>]*sandbox=""/); assert.match(html, /aria-pressed="true"[^>]*>Preview</); assert.match(html, />HTML code</);
  assert.match(html, /Pick an email/); assert.match(html, /Add your brand/); assert.match(html, /Copy email/);
  assert.match(html, /FIXTURE|fixture/); // store name in the preview
  assert.match(html, /1 hour and 1 day after a shopper saves a product/); assert.match(html, /href="\/app\/recovery\?step=1d"/);
  const alert = await renderRoute("app.template_customize", { settings: {}, shopName: "fixture", template: "price_drop" });
  assert.match(alert, /aria-pressed="true"[^>]*>Price drop</); assert.match(alert, /href="\/app\/settings"/);
});

test("the reminder plan counts each step and links to that step's email design", async () => {
  const jobs = [[1, "sent", 4], [24, "sent", 9], [24, "pending", 2], [72, "sending", 1]].map(([hours, status, all]) => ({ hours, status, _count: { _all: all } }));
  const html = await renderRoute("app.recovery", { provider: "shopify", enabled: true, jobs, step: "1d" });
  assert.match(html, /4 sent · 0 waiting/); assert.match(html, /9 sent · 2 waiting/); assert.match(html, /0 sent · 1 waiting/);
  assert.match(html, />13<\/strong><span>Sent/); assert.match(html, /href="\/app\/template_customize\?template=reminder_24h"/);
  assert.doesNotMatch(html, /<iframe/); // the email itself is shown on Email templates
  assert.doesNotMatch(await renderRoute("app.recovery", { provider: "klaviyo", enabled: false, jobs: [] }), /template_customize/);
});

test("analytics usage names the actual quota window and shows its numeric allowance", async () => {
  const data = { stats: { totalWishlists: 0, guestSessions: 0, conversion: 0 }, topProducts: [], recentActivity: [], revenue: null, roadmapFeaturesEnabled: false };
  const monthly = await renderRoute("app.analytics", { ...data, limitStatus: { used: 20, type: "monthly", limit: 1500 } });
  assert.match(monthly, /Current-cycle Actions/); assert.match(monthly, /20 \/ 1500/); assert.doesNotMatch(monthly, /Lifetime Actions|20 \/ Monthly/);
  const lifetime = await renderRoute("app.analytics", { ...data, limitStatus: { used: 20, type: "lifetime", limit: 500 } });
  assert.match(lifetime, /Lifetime Actions/); assert.match(lifetime, /20 \/ 500/);
});

test("baseline analytics hides roadmap revenue totals", async () => {
  const html = await renderRoute("app.analytics", {
    stats: { totalWishlists: 1, guestSessions: 0, conversion: 50 },
    topProducts: [], recentActivity: [], limitStatus: { used: 2, type: "lifetime", limit: 500 },
    revenue: { totals: [{ currency: "USD", amount: "12.34" }, { currency: "EUR", amount: "5" }], unpricedPurchases: 3 },
  });
  assert.match(html, /Wishlist Dashboard/);
  assert.match(html, /Total Wishlists/);
  assert.doesNotMatch(html, /Wishlist attributed order value|USD 12.34|EUR 5/);
});

test("baseline analytics has no roadmap revenue empty state", async () => {
  const html = await renderRoute("app.analytics", {
    stats: { totalWishlists: 0, guestSessions: 0, conversion: 0 },
    topProducts: [], recentActivity: [], limitStatus: { used: 0, type: "lifetime", limit: 500 },
    revenue: { totals: [], unpricedPurchases: 0 },
  });
  assert.doesNotMatch(html, /No priced wishlist purchases recorded yet/);
  assert.doesNotMatch(html, /purchase events have no recorded amount/);
});

test("analytics initial dates match across server and browser time zones", async () => {
  const originalTimeZone = process.env.TZ;
  try {
    const pages = [];
    for (const timeZone of ["UTC", "Asia/Kolkata", "America/Los_Angeles"]) {
      process.env.TZ = timeZone;
      pages.push(await renderRoute("app.analytics", {
        stats: { totalWishlists: 1, guestSessions: 0, conversion: 0 }, topProducts: [],
        recentActivity: [{ id: "fixture-event", productId: "1234", eventType: "ADD", createdAt: "2026-11-30T00:15:00.000Z" }],
        limitStatus: { used: 1500, type: "monthly", limit: 1500, isExceeded: true, planName: "Starter Monthly", resetDate: "2026-12-01T00:15:00.000Z" },
      }));
    }
    assert.match(pages[0], /00:15:00 UTC/);
    assert.match(pages[0], /2026-12-01/);
    assert.equal(pages[1], pages[0]);
    assert.equal(pages[2], pages[0]);
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  }
});

test("baseline analytics hides roadmap reconciliation totals", async () => {
  const html = await renderRoute("app.analytics", {
    stats: { totalWishlists: 1, guestSessions: 0, conversion: 50 }, topProducts: [], recentActivity: [], limitStatus: { used: 2, type: "lifetime", limit: 500 },
    revenue: { totals: [{ currency: "USD", amount: "18" }], unpricedPurchases: 0, reconciled: [{ currency: "USD", amount: "9" }], unreconciledPurchases: 2 },
  });
  assert.match(html, /Wishlist Dashboard/); assert.doesNotMatch(html, /USD 18|USD 9|Paid item value after recorded refunds|purchase events need reconciliation/);
});

test("new admin screens reuse the existing design classes and named controls", async () => {
  const reports = await renderRoute("app.reports", { ...summarizeReports([], [], 30), days: 30 });
  assert.match(reports, /class="analytics-dashboard rp-page"/); assert.match(reports, /aria-label="Reporting period"/); assert.match(reports, /name="days" value="30" class="period-seg-btn is-active"/); assert.match(reports, /aria-label="Report section filter"/); assert.match(reports, /Conversion funnel/);
  const experience = await renderRoute("app.experience", { floatingLauncher: true, canBranding: true });
  assert.match(experience, /class="analytics-dashboard rp-page"/); assert.match(experience, /id="wishlist-custom-css"/); assert.match(experience, /name="floatingLauncher"/);
  assert.match(experience, /role="switch" id="xp-floatingLauncher" name="floatingLauncher" checked=""/); assert.match(experience, /1 of 6 on/); assert.match(experience, /name="listToolsEnabled"\/>/); // off by default
  assert.doesNotMatch(experience, /first\./); assert.doesNotMatch(await renderRoute("app.experience", {}), /Turn on “Floating wishlist button” first\./); // side panel works without the floating button
  const panelOnly = await renderRoute("app.experience", { wishlistDrawer: true }); assert.match(panelOnly, /class="xp-panel"/); assert.match(panelOnly, /xp-head-heart is-panel/); assert.doesNotMatch(panelOnly, /class="xp-launcher/); assert.match(experience, /href="\/app\/branding"/); assert.doesNotMatch(await renderRoute("app.experience", {}), /href="\/app\/branding"/); // only roles that can open it
  assert.match(experience, /class="xp-launcher"/); assert.doesNotMatch(experience, /class="xp-panel"/); // preview follows the switches
  const recovery = await renderRoute("app.recovery", { enabled: false, connected: false, jobs: [] });
  assert.match(recovery, /class="analytics-dashboard rp-page"/); assert.match(recovery, /name="enabled"/); assert.match(recovery, /1 hour, 24 hours, 3 days, and 7 days/);
  assert.match(recovery, /Shopify Email \+ Flow \(recommended\)/); assert.doesNotMatch(recovery, /id="brevo-key"/); assert.match(recovery, /No separate email API key is required/);
});

test("team, retention and schedule forms retain the settings layout and labelled inputs", async () => {
  const team = await renderRoute("app.team", { configured: true, members: [], access: { role: "owner" } });
  assert.match(team, /class="analytics-dashboard rp-page"/); assert.match(team, /for="team-staff"/); assert.match(team, /for="team-role"/); assert.match(team, /Settings → Users/);
  const members = await renderRoute("app.team", { configured: true, members: [{ id: "m1", staffId: "42", role: "marketing" }], access: { role: "admin", staffId: "42" } });
  assert.match(members, /Staff 42/); assert.match(members, />You</); assert.match(members, /Remove access for staff 42/); assert.doesNotMatch(members, /data-value="owner"|value="owner"/);
  assert.match(await renderRoute("app.team", { configured: false, members: [], access: { staffId: "7" } }), /Team roles are not turned on yet/);
  const stores = await renderRoute("app.organization", { stores: [{ shop: "one.myshopify.com", wishlists: 3, adds: 10, purchases: 2, paid: [{ currency: "USD", amount: "40.00" }] }, { shop: "two.myshopify.com", wishlists: 1, adds: 0, purchases: 0, paid: [] }], writable: [] });
  assert.match(stores, />2<\/strong><span>Stores/); assert.match(stores, />20%<\/strong><span>Buy rate/); assert.match(stores, /USD 40</); assert.match(stores, /No paid orders yet/); assert.match(stores, /href="\/app\/agency"/);
  const security = await renderRoute("app.security", { policy: {} });
  assert.match(security, /for="retention-guestDays"/); assert.match(security, /ADD and PURCHASE records remain/);
  const schedules = await renderRoute("app.report-schedules", { schedules: [], flowEnabled: false, nextDefault: "2026-10-28T12:00" });
  assert.match(schedules, /for="schedule-first"/); assert.match(schedules, /No report schedules yet/); assert.match(schedules, /Shopify authentication and app permissions are required/); assert.match(schedules, /choose Download CSV or Download Excel/);
});

test("audit, workspace and segments render honest empty states using dashboard tables", async () => {
  for (const [route, data, empty] of [
    ["app.audit", { entries: [], page: 1, action: "", hasNext: false }, "No audit records found"],
    ["app.organization", { stores: [] }, "No linked stores available"],
  ]) { const html = await renderRoute(route, data); assert.match(html, /class="analytics-dashboard(?: rp-page)?"/); assert.match(html, /class="empty-state"/); assert.ok(html.includes(empty)); }
});

test("collection and campaign reports retain dashboard styling and expose attribution limitations", async () => {
  const collections = await renderRoute("app.collection-reports", { days: 30, collections: [], incomplete: true, mapped: 1, requested: 2 });
  assert.match(collections, /class="analytics-dashboard rp-page"/); assert.match(collections, /aria-label="Reporting period"/); assert.match(collections, /Export is disabled/); assert.doesNotMatch(collections, /class="quick-link-btn"/);
  const campaigns = await renderRoute("app.campaigns", { days: 30, campaigns: [], shop: "fixture.myshopify.com", canManage: true });
  assert.match(campaigns, /class="empty-state"/); assert.match(campaigns, /id="campaign-name"/); assert.match(campaigns, /id="campaign-provider"/); assert.match(campaigns, /seven-day proof/); assert.match(campaigns, /not ad-platform verified revenue/);
  const analyst = await renderRoute("app.campaigns", { days: 30, campaigns: [], shop: "fixture.myshopify.com", canManage: false });
  assert.doesNotMatch(analyst, /Create tracking link/);
});

test("customer value screen distinguishes lifetime history, per-page export and unknown values", async () => {
  const data = { ...summarizeCustomerValue([], [], []), incomplete: false, after: "", hasNext: false };
  const html = await renderRoute("app.customer-value", data);
  assert.match(html, /class="analytics-dashboard rp-page"/); assert.match(html, /class="empty-state"/); assert.match(html, /Export this page CSV/); assert.match(html, /not predicted future customer value/); assert.match(html, /No signed-in wishlist customers/);
  const unavailable = await renderRoute("app.customer-value", { ...data, incomplete: true });
  assert.match(unavailable, /Export is disabled/); assert.doesNotMatch(unavailable, /Export this page CSV/);
});

test("optional recovery providers expose labelled empty secret inputs and cross-store campaigns reuse dashboard UI", async () => {
  for (const provider of ["mailchimp", "omnisend"]) {
    const html = await renderRoute("app.recovery", { provider, enabled: false, jobs: [], mailchimpAudienceId: "abc123" });
    assert.match(html, new RegExp(`id="${provider}-key"`)); assert.match(html, /type="password"/); assert.match(html, /No customer is automatically subscribed/);
  }
  const html = await renderRoute("app.organization", { stores: [], writable: ["a.myshopify.com"], operationId: "fixture" });
  assert.match(html, /Create registered links/); assert.match(html, /for="workspace-campaign-name"/); assert.match(html, /for="workspace-campaign-provider"/);
});

test("the reminder discount stays opt-in on the Reminders page with labelled limits and a separate permission request", async () => {
  const html = await renderRoute("app.recovery", { provider: "shopify", enabled: false, jobs: [], step: "3d", offer: { enabled: false, percent: 10, hours: 24, cap: 10, access: false, grants: 0 } });
  assert.doesNotMatch(await renderRoute("app.recovery", { provider: "shopify", enabled: false, jobs: [] }), /name="intent" value="offer"/); // only on the 3-day step
  assert.match(html, /Grant discount access/); assert.match(html, /name="intent" value="offer"/); assert.doesNotMatch(html, /name="enabled"[^>]*checked/);
  for (const id of ["recoveryOfferPercent", "recoveryOfferLifetimeHours", "recoveryOfferDailyCap"]) assert.ok(html.includes(`for="${id}"`));
  assert.match(html, /ordinary reminder continues without an offer/); assert.match(html, /already created codes remain valid until expiry/);
});

test("SMS recovery uses existing dashboard styles, labelled blank credentials and explicit channel limits", async () => {
  const html = await renderRoute("app.recovery", { provider: "twilio", enabled: false, jobs: [], smsConnected: true, smsVaultReady: true });
  for (const id of ["twilio-account", "twilio-token", "twilio-from"]) assert.ok(html.includes(`for="${id}"`));
  assert.match(html, /class="analytics-dashboard rp-page"/); assert.match(html, /SMS replaces the email recovery sequence/); assert.match(html, /not automatically retried/);
  assert.doesNotMatch(html, /value="AC[a-f0-9]{32}"/);
});

test("browser recovery explains explicit opt-in, consent expiry and unsupported live checks", async () => {
  const html = await renderRoute("app.recovery", { provider: "push", enabled: false, jobs: [], pushReady: false });
  assert.match(html, /class="analytics-dashboard rp-page"/); assert.match(html, /three browsers/); assert.match(html, /90 days/); assert.match(html, /service worker registration must be verified/);
});

test("ecosystem connections preserve dashboard style and explain trusted customer identity", async () => {
  const html = await renderRoute("app.connections", { shop: "a.myshopify.com", posUsers: "12", headlessEnabled: false, posEnabled: false });
  assert.match(html, /class="analytics-dashboard rp-page"/); assert.match(html, /htmlFor="pos-users"|for="pos-users"/); assert.match(html, /role="tab"/); assert.match(html, /verified Shopify customer-account session/); assert.match(html, /not the staff member currently using a PIN/);
});

test("advertising UI distinguishes membership acceptance and hides credential forms from analysts", async () => {
  const html = await renderRoute("app.advertising", { connections: [], canConnect: false, canManage: false, vaultReady: false });
  assert.match(html, /class="settings-dashboard-container"/); assert.match(html, /Email permission alone is insufficient/); assert.match(html, /No ads are created/); assert.doesNotMatch(html, /name="token"/);
});

test("brand and agency screens reuse settings styles and distinguish domain proof and fee records", async () => {
  const brand = await renderRoute("app.branding", { portal: null, target: null });
  assert.match(brand, /class="analytics-dashboard rp-page"/); assert.match(brand, /hosting operator must configure routing and HTTPS/); assert.match(brand, /for="brand-domain"/); assert.match(brand, /Not set up yet/);
  const pending = await renderRoute("app.branding", { portal: { name: "Shop", accent: "#112233", domain: "wishlist.shop.example", challenge: "c1", enabled: true, verifiedUntil: null }, target: "app.example" });
  assert.match(pending, /Waiting for your domain/); assert.match(pending, /wishlist-growth=c1/); assert.match(pending, /name="intent" value="verify"/);
  const agency = await renderRoute("app.agency", { rows: [], writable: ["fixture.myshopify.com"], canBill: false });
  assert.match(agency, /class="analytics-dashboard rp-page"/); assert.match(agency, /do not grant store access/); assert.match(agency, /No client records yet/); assert.doesNotMatch(agency, /name="fee"/);
});

test("dashboard explains activity in plain language and shows the whole-app overview", async () => {
  const html = await renderRoute("app.analytics", {
    days: "30", currency: "USD",
    stats: { totalWishlists: 26, guestSessions: 9, totalAdds: 117, totalCarts: 50, totalPurchases: 20, totalViews: 351, conversion: 17 },
    previous: { totalWishlists: 16, totalAdds: 117, totalCarts: 60, totalPurchases: 0 },
    topProducts: [{ id: "22", title: "Velvet Gown - Black / 4", image: "https://cdn.shopify.com/s/files/gown.jpg", price: "1398.00", count: 11, orders: 4, stock: { tone: "warning", label: "Only 2 left" } }],
    recentActivity: [
      { id: "e1", eventType: "ADD_TO_CART", productId: "11", variantId: "22", productTitle: "Velvet Gown - Black / 4", shopper: "customer", createdAt: "2026-11-30T00:15:00.000Z" },
      { id: "e2", eventType: "PURCHASE", productId: "11", variantId: "22", productTitle: null, shopper: "guest", createdAt: "2026-11-30T00:10:00.000Z" },
    ],
    trend: { days: [{ date: "2026-11-29", saves: 3, carts: 1, orders: 0 }, { date: "2026-11-30", saves: 5, carts: 2, orders: 1 }], truncated: false },
    overview: {
      attention: [{ tone: "critical", text: "Google audience sync failed.", href: "/app/advertising", action: "Check connection" }],
      modules: [{ id: "advertising", title: "Advertising audiences", href: "/app/advertising", value: "1 connected", status: ["critical", "Needs attention"], hint: "Audiences" }],
    },
    revenue: { totals: [{ currency: "USD", amount: "32900" }], reconciled: [{ currency: "USD", amount: "22865.5" }] },
    roadmapFeaturesEnabled: true,
    limitStatus: { used: 213, type: "monthly", limit: 999999, planName: "Pro Monthly" },
  });
  assert.match(html, /A customer <span class="highlight-event">added to cart<\/span> <span class="highlight-product">Velvet Gown - Black \/ 4<\/span>/);
  assert.match(html, /A guest <span class="highlight-event">bought<\/span> <span class="highlight-product">product #11<\/span>/);
  assert.doesNotMatch(html, /carted|purchaseed/);
  assert.match(html, /\$32,900\.00/); assert.match(html, /\$22,865\.50/); assert.match(html, /\$1,398\.00/);
  assert.match(html, /Only 2 left/); assert.match(html, /width=240/);
  assert.match(html, /Needs your attention/); assert.match(html, /Google audience sync failed\./); assert.match(html, /href="\/app\/advertising"/);
  assert.match(html, /App overview/); assert.match(html, /Needs attention/);
  assert.match(html, /▲<\/span> 63%/); assert.match(html, /▼<\/span> 17%/); assert.match(html, /New this period/); assert.match(html, /No change/);
  assert.match(html, /Shopper journey/); assert.match(html, /View as table/); assert.match(html, /Current-cycle Actions: 213 \/ Unlimited/);
  assert.match(html, /At a glance/); assert.match(html, /In the last 30 days, shoppers saved <strong class="tone-saves">117 products<\/strong>/);
  assert.match(html, /1 area needs attention/); assert.match(html, /href="#app-overview"/);
  assert.match(html, /aria-label="What is Products saved\?"/); assert.match(html, /role="tooltip"/);
  assert.match(html, /aria-pressed="true"[^>]*>.*Saved to wishlist/); assert.match(html, /Click a name to show or hide its line/);
  assert.match(html, /aria-label="Filter recent activity"/); assert.match(html, />Cart <span class="activity-chip-count">1<\/span>/);
  assert.match(html, /<h3 class="overview-group-title">Marketing<\/h3>/);
});

test("dashboard accepts a custom date range and rejects unusable ranges", async () => {
  const now = new Date("2026-12-04T15:00:00.000Z");
  const range = (from, to) => parseCustomRange(new URLSearchParams({ from, to }), now);
  const nov = range("2026-11-01", "2026-11-30");
  assert.equal(nov.length, 30);
  assert.equal(nov.since.toISOString(), "2026-11-01T00:00:00.000Z");
  assert.equal(nov.until.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(range("2026-12-04", "2026-12-04").length, 1);
  for (const [from, to] of [["2026-11-30", "2026-11-01"], ["2026-12-01", "2026-12-05"], ["2025-01-01", "2026-12-01"], ["2026-02-30", "2026-03-01"], ["11/01/2026", "2026-11-30"], ["", ""]]) assert.equal(range(from, to), null, `${from}..${to}`);

  const data = {
    days: "custom", range: { from: "2026-11-01", to: "2026-11-30", length: 30 }, today: "2026-12-04", currency: "USD",
    stats: { totalWishlists: 4, guestSessions: 1, totalAdds: 10, totalCarts: 3, totalPurchases: 1, totalViews: 20, conversion: 10 },
    previous: { totalWishlists: 2, totalAdds: 5, totalCarts: 3, totalPurchases: 1 },
    topProducts: [], recentActivity: [], trend: { days: [{ date: "2026-11-01", saves: 1, carts: 0, orders: 0 }], truncated: false },
    overview: { attention: [], modules: [] }, revenue: null, roadmapFeaturesEnabled: false,
    limitStatus: { used: 5, type: "monthly", limit: 999999, planName: "Pro Monthly" },
  };
  const html = await renderRoute("app.analytics", data);
  assert.match(html, /Nov 1 – Nov 30, 2026 · compared with the 30 days before/);
  assert.match(html, /<input type="hidden" name="days" value="custom"\/>/);
  assert.match(html, /name="from"[^>]*value="2026-11-01"[^>]*max="2026-12-04"|name="from"[^>]*max="2026-12-04"[^>]*value="2026-11-01"/);
  assert.match(html, /Apply/);
  assert.doesNotMatch(html, /That date range could not be used/);

  const bad = await renderRoute("app.analytics", { ...data, days: "30", range: null, customError: true });
  assert.match(bad, /That date range could not be used/);
  assert.match(bad, /Last 30 days · compared with the 30 days before/);
  assert.match(bad, /the last 30 days are shown/);
});

test("dashboard shows the header and a loading skeleton until its numbers arrive", async () => {
  const html = await renderRoute("app.analytics", { days: "30", today: "2026-12-04", limitStatus: { used: 5, type: "monthly", limit: 999999, planName: "Pro Monthly" } });
  const bare = await renderRoute("app.analytics", { days: "30", today: "2026-12-04" });
  assert.match(bare, /plan-card plan-card--loading/);
  assert.match(html, /Wishlist Dashboard/);
  assert.match(html, /Current-cycle Actions: 5 \/ Unlimited/);
  assert.match(html, /aria-label="Dashboard timeframe"/);
  assert.match(html, /class="dash-skeleton" role="status"[^>]*aria-busy="true"/);
  assert.match(html, /Loading your dashboard/);
  assert.doesNotMatch(html, /Needs your attention|Most saved products|At a glance/);
});

test("dashboard shows the paused banner and an urgent upgrade button when the plan limit is reached", async () => {
  const html = await renderRoute("app.analytics", { days: "all", today: "2026-12-04", limitStatus: { used: 500, type: "lifetime", limit: 500, planName: "Free", isExceeded: true } });
  assert.match(html, /Wishlist Actions Paused/);
  assert.match(html, /lifetime limit of <b>500<\/b> wishlist actions for the Free plan/);
  assert.match(html, /class="plan-card-link is-urgent"[^>]*>Upgrade Plan</);
  assert.match(html, /Lifetime Actions: 500 \/ 500/);
});

test("settings pages show plan usage, retention presets and readable audit entries", async () => {
  const pricing = await renderRoute("app.pricing", { currentPlan: "Free", hasPlan: true, shop: "fixture.myshopify.com", limitStatus: { planName: "Free", limit: 500, used: 450, isExceeded: false, type: "lifetime", resetDate: null } });
  assert.match(pricing, /450 of 500/); assert.match(pricing, /aria-valuenow="90"/); assert.match(pricing, /pr-current is-warn/); assert.match(pricing, /Current plan<\/span>/);
  const full = await renderRoute("app.pricing", { currentPlan: "Free", hasPlan: true, shop: "fixture.myshopify.com", limitStatus: { planName: "Free", limit: 500, used: 500, isExceeded: true, type: "lifetime", resetDate: null } });
  assert.match(full, /pr-current is-bad/); assert.match(full, /View plans/);
  const security = await renderRoute("app.security", { policy: { enabled: false, activityDays: 180, guestDays: 365, auditDays: 730 } });
  assert.match(security, /Automatic cleanup is off/); assert.match(security, /aria-pressed="true"[^>]*>6 months/); assert.match(security, /value="Apply retention now"|disabled=""[^>]*>Apply retention now/);
  const audit = await renderRoute("app.audit", { page: 1, action: "", hasNext: false, entries: [{ id: "a1", createdAt: "2026-12-01T10:00:00.000Z", actor: "42", action: "team_role_saved", target: "team", details: { role: "marketing" } }] });
  assert.match(audit, /Team role saved/); assert.match(audit, /Staff 42/); assert.match(audit, /role: marketing/); assert.doesNotMatch(audit, /Previous|Next/);
});

test("help and FAQ page shows setup steps and only answers for pages the staff member can open", async () => {
  const all = ["/app", "/app/pricing", "/app/customization", "/app/experience", "/app/settings", "/app/team", "/app/connections", "/app/faq"];
  const html = await renderRoute("app.faq", { pages: all });
  assert.match(html, /How can we help\?/); assert.match(html, /aria-label="Search questions"/); assert.match(html, /Wishlist Auto-Inject/); assert.match(html, /Can staff use wishlists in Shopify POS\?/);
  assert.match(html, /aria-expanded="false"/); assert.match(html, /href="\/app\/pricing"/);
  const limited = await renderRoute("app.faq", { pages: ["/app/pricing", "/app/faq"] });
  assert.doesNotMatch(limited, /Shopify POS\?|Open Features|Open Team|Open Appearance/); assert.match(limited, /What plans are there\?/); assert.match(limited, /Can shoppers share their wishlist\?/);
});

test("shopper journey never shows a share over 100% of the step above", async () => {
  const html = await renderRoute("app.analytics", {
    stats: { totalWishlists: 1, guestSessions: 0, conversion: 0, totalViews: 1, totalAdds: 9, totalCarts: 3, totalPurchases: 4 },
    topProducts: [], recentActivity: [], limitStatus: { used: 9, type: "lifetime", limit: 500 }, revenue: null, roadmapFeaturesEnabled: false,
    trend: { days: [], truncated: false },
  });
  assert.doesNotMatch(html, /900%|133%/);
  assert.match(html, /More than product views: views count once per product per visit/);
  assert.match(html, /33% of the step above/); // 3 carts of 9 saves
  assert.match(html, /More than the step above, so no percentage is shown/); // 4 purchases, 3 carts
});
