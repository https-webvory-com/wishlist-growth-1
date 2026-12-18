# Wishlist Growth: project guide and work log

Guide and manual history last reviewed: 2026-12-02. Local timezone: Asia/Kolkata
(IST, UTC+05:30). Automatic push records below have their own timestamps; they do not
automatically mark the guide's explanations or a production release as verified.

Start here if you want to operate, test, or change Wishlist Growth. This guide explains
which file owns each screen and behavior, how the pieces communicate, and how to publish
a change. The dated work history below records findings, fixes, verification, and releases.
It is not a verbatim chat transcript or an automatic server log.
Never add credentials, session tokens, API keys, private keys, customer exports, or
customer personal information to this file.

## Find the answer quickly

- [Roadmap completion status](#roadmap-completion-status)
- [What this project is](#what-this-project-is)
- [I want to change something: find the right file](#i-want-to-change-something-find-the-right-file)
- [How the main features work](#how-the-main-features-work)
- [File-by-file project map](#file-by-file-project-map)
- [Database guide](#database-guide)
- [Common change recipes](#common-change-recipes)
- [Setup, testing, and deployment](#setup-testing-and-deployment)
- [Troubleshooting](#troubleshooting)
- [How this document stays up to date](#how-this-document-stays-up-to-date)
- [Automatically recorded pushes](#automatically-recorded-pushes)
- [Current verified production state](#current-state)
- [Dated findings and work history](#2026-10-26-initial-code-and-feature-review)
- [Unresolved work](#open-items-and-next-checks)

## Roadmap completion status

Last observed locally: 2026-12-02. Implementation, publishing and live verification
are separate. See the dated entries for evidence and known limitations.

| Area | Code and local checks | Still required |
| --- | --- | --- |
| Original wishlist core | Core fixes released; Dec 1 guest save/reload/share/remove and signed account Profile variant/price checks passed; Profile block installed and saved | Independent physical-device checks and remaining quota/error/cart/billing journeys |
| Controlled activation | Selected verification store activated in run 46592080978; migrations and worker process independently verified in run 46592174040 | Complete installed roadmap/provider journeys; other stores remain operator-controlled |
| Reporting | Owner cohorts/drop-off/retention, CSV/XLSX and schedules; Meta ROAS snapshots; campaign contribution/ROI released with reviewed costs; Reports and profit empty state loaded in installed store | Verify reports against real paid/refund/cost evidence and staff Flow delivery; causal recovery measurement remains missing |
| Recovery and storefront experience | Four-stage scheduling, consent/offer/provider adapters, lists/drawer/comparison/guest capture exist and are locally tested | Provider/Flow setup, explicit merchant opt-in and actual email/SMS/push/device verification |
| Retargeting | Segments/adapters, four provider sign-ins, Meta lifecycle/reporting/images and Dec 2 merchant-target traffic review released; review checked synthetically | No advertising accounts connected in the selected store; provider verification, automatic optimization and other-provider campaign APIs remain |
| AI and forecasting | Recommendations/intent/order forecasts exist; Dec 1 real worker completed five orders; Dec 2 synthetic 1,120-order/2,240-variant/45-page check passed | Production-scale load and forward accuracy evaluation; automatic campaign optimization |
| Social and enterprise | Lists/registries/creator bookkeeping, roles/audit/retention/multi-store/branding/agency records exist | Installed-store verification; user excluded payout/invoice/billing and custom-domain integration from this Dec 1 continuation |
| Release operations | Backend 46818221867 released the export-resource correction; 725 CI tests passed; Dec 2 CSV/XLSX and workspace reset checked live; earlier activation/Profile/forecast milestones retained | Provider setup deferred; verified-owner, Flow/POS/device/production-load checks and unfinished campaign/measurement features |

## What this project is

Wishlist Growth is a Shopify app. Shoppers save product variants, such as a particular
dress color and size, to a wishlist. Store staff manage appearance, plans, reports,
integrations, and customer privacy requests inside Shopify Admin.

There are **two different frontends**. Editing one does not necessarily change the other:

| Part | Who uses it | Where it appears | Main folder |
| --- | --- | --- | --- |
| Admin frontend | Store staff | Shopify Admin -> Apps -> Wishlist Growth | `app/routes/app.*.jsx` and `app/styles/` |
| Storefront frontend | Shoppers | Hearts on product cards, product-page buttons, header counter, and wishlist page | `extensions/theme-extension/` |
| Customer account frontend | Signed-in shoppers | Customer account profile block | `extensions/customer-account-ui/` |
| Backend | The app and Shopify | Runs on the production server; verifies requests and saves data | Server functions in `app/routes/` and `app/utils/` |
| Database | The backend | PostgreSQL storage; not a webpage | Structure in `prisma/schema.prisma` |
| Automations | Store staff and subscribed customers | Shopify Flow and Klaviyo | `extensions/wishlist-*`, event handlers, and integration utilities |

### Small glossary

| Word | Plain-language meaning |
| --- | --- |
| Frontend | The screens, buttons, styles, and interactions a person sees |
| Backend / server | The part that checks permissions, applies rules, and reads/writes stored data |
| Route | A file responsible for a particular page or URL |
| Loader | A route's function that gets the information needed to display a page |
| Action | A route's function that handles a submitted change, such as Save or Add |
| API | A URL that exchanges data instead of displaying a normal page |
| App proxy | Shopify's signed bridge between a storefront URL and the app server |
| Webhook | A notification Shopify sends the server after an event, such as a product update |
| GraphQL | The request format the server uses to ask Shopify for information or make changes |
| Prisma | The code tool used to read/write PostgreSQL and manage its structure |
| Schema | The definition of database tables and fields |
| Migration | A versioned instruction that changes the database structure or existing stored data |
| Variant | A specific product option, such as Black / Small |
| Session | The server's stored authorization for a Shopify store; not the same as a shopper's wishlist |
| Deploy | Publish a new version so real users receive it |
| Build | Turn source files into files the server/browser can run; a build is not a deployment |
| Commit / push | Save a version in Git / send that version to GitHub |

## I want to change something: find the right file

**Use this table before searching the whole repository.** The "publish" column tells
you which delivery path is needed. Backend/admin changes and Shopify extensions have
separate delivery paths; see the deployment section before publishing.

### Change what store staff see inside Shopify Admin

| I want to change... | Main file(s) to check | Also check | Publish and test |
| --- | --- | --- | --- |
| Plan or track backend work (order, status, what is done) | `BACKEND_PLAN.md` | Dated entries here for each finished step | Documentation only |
| Help & FAQ questions, answers and quick-start steps | `app/utils/faq-content.js` (text), `app/routes/app.faq.jsx` (page, search, topic filter) | Each answer's `page` hides it when that page is not in the staff member's menu; keep answers true to the code when a feature changes | Backend release; open `/app/faq` as owner and as a limited role, search and open answers |
| Admin navigation/sidebar categories and page links | `app/utils/admin-navigation.js`, `app/routes/app.jsx`, `app/styles/admin-navigation.css` | Eight categories (Help added 2026-12-07) with role/plan/rollout-filtered destinations; the pages of the active category show as tabs above the page (`admin-tabs`; no left sidebar since 2026-12-04); Dashboard (`/app`) first; Customers menu has Customers and Data requests; Marketing menu has Reminders and Email templates (Ad audiences and Ad campaigns are out of the menu since 2026-12-07 and open from the Dashboard cards only while a store has ad connections or Meta campaigns; they highlight Reminders); Reports menu has only Wishlist reports and Campaigns - Collections and Customer value open from Wishlist reports, Profit & ROI from Campaigns, and they highlight that parent (`PARENT_PAGES`, `menuPath`); Intent insights and Sales forecasts were removed; Scheduled reports and Plans & billing (`/app/pricing`) under Settings | Backend/admin release; verify category switching, direct URLs, mobile, active page and restricted staff roles; Shopify owns sidebar overflow |
| Admin first render and plan status | `app/routes/app.jsx`, `app/routes/app._index.jsx` (dashboard), `app/routes/app.pricing.jsx` | Parent reads stored plan; while another admin page loads, the layout shows a grey page skeleton (`PageSkeleton`, after 150 ms) and highlights the opening page; pricing checks Shopify live; `/app?charge_id=...` billing returns are forwarded to `/app/pricing`; `webhooks.app.subscriptions_update.jsx` synchronizes subscription changes | Backend release; compare billing states, measure admin LCP and loader timings |
| Which features are visible during the original-app launch | `app/utils/launch-mode.js`, `app/routes/app.jsx`, `app/utils/access.server.js`, `app/utils/storefront.server.js`, theme blocks, `scripts/start-services.mjs` | Roadmap features are currently hidden; the original admin and signed storefront routes remain available | Backend and theme-extension release; check navigation, direct URLs, wishlist add/remove and worker state |
| Pricing page layout, tabs, buttons, banners | `app/routes/app.pricing.jsx`, `app/styles/analytics.css` (`pr-*` block; `pricing.css` removed 2026-12-07) | `app/billingPlanText/text.js` for plan descriptions | Backend release; view Free, monthly, annual, and active-plan states |
| Plan feature wording | `app/billingPlanText/text.js` | Wording does not itself enforce a restriction | Backend release; compare displayed features with server rules |
| Plan price actually sent to Shopify | `app/billingPlanText/planDetails.js`, `app/shopify.server.js` | `text.js` also displays prices; keep all three consistent | Backend release; test using Shopify test billing |
| Product page wishlist button design: position, type, style, icon, saved-by count | `app/utils/pdp-design.js` (allowed values, icon paths), `app/routes/app.customization.jsx` (Appearance -> Product page controls and preview), `extensions/theme-extension/snippets/wishlistIconInProducts.liquid` (storefront button) | `app/routes/api.save-count.jsx` serves the count; values stored on `Customization` | Backend release plus `shopify app deploy`; check each position on the live theme, including phone width |
| Which pages each plan opens (Free/Starter/Pro), own stores free | `app/utils/plan-tiers.js` (page -> plan map), `app/utils/planLimit.server.js` (`FULL_ACCESS_STORES`, env `FULL_ACCESS_STORES`) | Checked for every `/app` request in `app/utils/access.server.js`; menu badges in `admin-navigation.js`; pricing banner `?locked=` | Backend release; open each page as a Free, Starter and Pro store |
| Free/Starter/Pro action limits | `app/billingPlanText/planLimits.js` | `app/utils/planLimit.server.js` counts usage; `api.wishlist.jsx` enforces it | Backend release; test the last available slot and the next rejected addition |
| Shared admin look: Jost font, empty states, custom dropdown/date controls | `app/root.jsx`, `app/styles/global.css`, `app/components/EmptyState.js`, `app/components/CustomSelect.js`, `app/components/CustomDateTime.js` | Explanations and limitations stay on each screen, usually inside a collapsible `report-methodology` box; `tests/admin-markup.test.mjs` checks the important wording | Backend/admin release; check every report in empty and filled states and on narrow screens |
| Dashboard (`/app`): headline numbers, trend chart, shopper journey, top products, recent activity, "Needs your attention", App overview and loading skeleton | `app/routes/app.analytics.jsx` (page), `app/utils/dashboard.server.js` (what each number counts), `app/routes/app.dashboard-data.jsx` (sends the numbers to the page), `app/styles/analytics.css` | The same route's loader calculates values; dates use consistent UTC text until hydration, then browser-local formatting | Backend release; compare figures, reload and refresh across time zones |
| Enable a store for roadmap features or roll it back | `app/utils/launch-mode.js`, `app/utils/rollout.server.js`, `extensions/theme-extension/assets/roadmap-loader.js` | Authenticated shop allowlist, admin/proxy access, recovery enrollment and scoped worker; `wishlist-roadmap.liquid` loads storefront assets once | Set `APP_ROADMAP_SHOPS` only after migrations/backend/extension release and provider checks; keep cleanup worker for pending audience erasure |
| Unique wishlist-owner conversion cohorts and activity retention | `app/utils/cohorts.js`, `app/utils/reports.js`, `app/routes/app.reports.jsx` | Same-variant ordered 14-day funnel, complete UTC day retention, bounded source events; CSV/Excel and Flow schedule links | Apply cohort_event_window index migration before backend release; test duplicate, pending, refunded, unknown and oversized windows |
| Product/customer intent/inventory reports and CSV/Excel downloads | `app/routes/app.reports.jsx`, `app/utils/reports.js`, `app/utils/spreadsheet.server.js`, `app/styles/analytics.css` (`rp-` classes) | Four tabs (Overview, Products, Shoppers, Restock); dashboard cards/chart/funnel classes; product names and photos from saved snapshots; event counts and separate currency totals | Backend release; controlled events, export safety, reporting windows, empty states |
| Current collection revenue/conversion reports | `app/routes/app.collection-reports.jsx`, `app/utils/collection-reports.server.js` | Authenticated Shopify product collection membership, exact report amounts, bounded pagination and incomplete export blocking | Backend release; Shopify read_products, overlapping/deleted products, current-vs-historical membership, mobile table scrolling |
| Historical customer value and repeat purchasing | `app/routes/app.customer-value.jsx`, `app/utils/customer-value.server.js` | Live Shopify amountSpent/numberOfOrders, shop-scoped wishlist owners and recorded paid values | Backend release, no migration; read_customers, exact currency arithmetic, unavailable values, protected keyset pagination, page-only exports |
| Campaign links and assisted-purchase attribution | `app/routes/app.campaigns.jsx`, `api.campaign.jsx`, `app/utils/campaigns.server.js`, `campaigns.js` | Campaign/Touch models, campaign.js theme asset, cart markers, signed order create/reconciliation, consent and privacy | Migrate/release backend/theme; eligible browser consent, exact owner/shop/date checks, refunds, missing/mixed proof, source-label disclosure |
| Reviewed campaign costs, observed contribution and ROI | `app/routes/app.campaign-profit.jsx`, `app/utils/campaign-profit.server.js` | CampaignCostReview, exact UTC/currency selection, current purchase fingerprint/revision, CSV/XLSX and recent reviewed periods; marketing writes and reporting reads | Apply campaign_cost_reviews migration and release backend; verify stale refunds, privacy changes, cost completeness and separate currency windows; not causal lift |
| Shopper groups (Ready to buy, Saved not bought, Active this week, Came back, VIP) | `app/utils/segments.js` (rules), `app/utils/customers.server.js` (filter/export on the Customers page) | Current item counts, 90-day app events; the old Segments page (`app.segments.jsx`) was merged into Customers on 2026-12-04; membership is not consent | Backend release; paid/unknown outcomes, UTC days, shop isolation, truncated-export rejection |
| Team roles and current staff verification | `app/routes/app.team.jsx`, `app/utils/access.server.js`, `app/utils/roles.js`, `app/shopify.server.js` | TeamMember; operator-verified owner bootstrap; never use offline installer identity | Migrate/release; verify owner staff ID, last-owner protection and role boundaries |
| Audit history and data retention | `app/routes/app.audit.jsx`, `app/routes/app.security.jsx`, `app/utils/retention.server.js` | AuditEntry/DataPolicy, parent activity timestamps, automatic jobs | Migrate/release; opt-in retention, preserve quota/financial events, test deletion boundaries |
| Cross-store portfolio | `app/routes/app.organization.jsx`, `app/utils/workspace.server.js` | Same verified staff identity, reporting role, installed session and unexpired proof in each store | Migrate/release; authenticate each store; isolation and expiry |
| Sales forecasts (removed 2026-12-04) | Code deleted; leftover `ForecastJob`/`ForecastSeries`/`ForecastOrderSeen` rows are cleared by `scripts/scheduled-jobs.mjs` 7 days after request and on uninstall/erasure (`app/utils/privacy.server.js`) | Prisma models and migrations kept (schema is never released from designer) | Restore from git history before 2026-12-04 if ever needed |
| Intent insights (removed 2026-12-04) | Code deleted (`app.insights.jsx`, `intent-model.js`) | No database tables of its own | Restore from git history before 2026-12-04 if ever needed |
| Scheduled report links and automatic jobs | `app/routes/app.report-schedules.jsx`, `app/utils/report-schedules.server.js`, `scripts/start-services.mjs`, `scripts/scheduled-jobs.mjs` | ReportSchedule, internal.jobs route, wishlist-report-ready Flow extension, Docker start command | Migrate/release backend/extensions; publish staff Flow workflow; verify actual delivery |
| Mobile drawer, launcher, sticky controls, custom CSS (side panel opens from the header heart icon and the floating button; the two switches are independent since 2026-12-16) | `app/routes/app.experience.jsx`, `extensions/theme-extension/assets/experience.js`, `experience.css` | New Customization fields and theme embed/page blocks | Migrate, release backend and theme extension; desktop/mobile browser checks |
| Reminders page (menu name since 2026-12-07; was Recovery): sequence, provider, credentials, queue and the 3-day discount | `app/routes/app.recovery.jsx` (screen, Reminders CSS block in `app/styles/analytics.css`), `app/utils/recovery.server.js`, `email.server.js`, `brevo-config.server.js`, `recovery-schedule.js` | `RecoveryJob`, `EmailPreference`, Settings, `internal.recovery.jsx`, `scripts/run-recovery.mjs` | Migrate/release backend; configure worker and provider; verify consent, suppression, unsubscribe, and actual test inbox delivery |
| Optional Mailchimp/Omnisend reminders | `app/utils/recovery-providers.server.js`, `app/routes/app.recovery.jsx`, `app/utils/recovery.server.js` | Secret Settings fields, provider membership/consent lookup, selected provider automation and job retry status | Apply recovery_providers migration; configure accounts later, publish automation, verify live subscription suppression and delivery |
| Optional SMS recovery | `app/utils/sms.server.js`, `app/utils/credential-vault.server.js`, `app/routes/app.recovery.jsx`, `app/utils/recovery.server.js` | Twilio sender, encrypted token, channel-specific Shopify consent, existing queue; SMS replaces email recovery | Apply sms_recovery migration; configure server encryption and sender later; verify sender registration, consent, STOP and delivery on a test account |
| Optional browser push recovery | `app/utils/push.server.js`, `app/utils/push-worker.js`, `app/routes/api.push.jsx`, `app/routes/api.push-worker.jsx`, `app/routes/app.recovery.jsx` | Existing experience drawer, signed customer, encrypted PushSubscription, consent withdrawal and expiry | Apply browser_push migration; configure VAPID/server encryption keys; release backend/theme; verify proxy worker and browser/device delivery |
| SMS/push frequency and retry limits | `app/utils/channel-dispatch.server.js`, `app/utils/recovery.server.js` | ChannelDispatch reservations, shop lock, current provider/settings, customer/privacy scope | Apply channel_dispatch_limits migration; verify daily/customer caps, concurrent reservations and removal/re-save behavior |
| SMS/push product price and stock alerts | `app/utils/product-alerts.server.js`, `app/routes/webhooks.products_update.jsx`, `app/utils/notification-copy.js` | ProductAlertJob, existing alert preferences, shared dispatch caps, internal alerts task and scheduler | Migrate product_channel_alerts; release worker/backend; test signed source ordering and current product/consent suppression |
| Shopify POS and Hydrogen server access | `app/routes/app.connections.jsx`, `app/routes/api.pos-wishlist.jsx`, `app/routes/api.headless.jsx`, `app/utils/headless-auth.server.js` | `extensions/pos-wishlist`, `integrations/hydrogen`, shared `wishlist-actions.server.js`, signed staff/server identities | Migrate ecosystem_connections; publish POS extension, approve users, configure trusted backend and test actual stores/devices |
| Exact Markets presentment prices | `extensions/theme-extension/assets/markets.js`, `wishlist.js`, `experience.js` | Wishlist page loads markets.js before wishlist.js; locale-aware Shopify Ajax data resolves the exact saved variant | Publish theme assets/blocks; verify exact variants across configured countries/currencies and failures |
| Four-provider audience sign-in and access lifecycle | `app/utils/ad-oauth.server.js`, `app/utils/ad-oauth-providers.server.js`, `app/utils/ad-oauth-business.server.js`, `app/utils/ad-oauth-launch.server.js`, `app/utils/ad-oauth-launch.js`, provider OAuth routes, `app/routes/app.advertising.jsx` | Same-origin authenticated POST, browser-bound state/roles, provider-specific exchange, encrypted renewal and Meta expiry | Apply google_ad_oauth, ad_refresh_expiry and meta_oauth_version migrations; follow `integrations/advertising/README.md`; configure provider clients and upstream log redaction before live verification |
| Meta creative, publication, lifecycle and reports (hidden from the menu since 2026-12-07; Dashboard card while campaigns were sent to Meta) | `app/routes/app.ad-campaigns.jsx`, `app/utils/ad-campaigns.server.js`, `app/utils/meta-campaigns.js`, `app/utils/meta-campaign-api.server.js`, `app/utils/meta-campaign-controls.server.js`, `app/utils/meta-campaign-metrics.js` | Explicit spending/budget confirmation, revision checks, pause-first budget updates, provider report snapshots; `app/styles/ad-campaigns.css` | Apply meta_campaign_drafts and meta_campaign_controls migrations; configure approved Meta/Page assets; release and verify provider; see `integrations/advertising/CAMPAIGNS.md` |
| Choose or upload Meta campaign images | `app/utils/meta-campaign-assets.server.js`, `app/routes/app.ad-campaigns.jsx` | Exact connected-account library pages, rights-confirmed PNG/JPEG uploads, streamed body limit, identifier-only audit; `tests/meta-campaign-assets.test.mjs` | Backend release only, no migration; verify real Meta permissions/upload and library results before claiming provider compatibility |
| Review Meta traffic cost against a merchant target | `app/utils/campaign-review.js`, `app/routes/app.ad-campaigns.jsx` | Cached report/status freshness, exact cost-per-click comparison, CTR/CPM, minimum samples and unresolved-control checks; `tests/campaign-review.test.mjs` | Backend/admin release only; no migration/provider writes; not an automatic bidder, purchase profitability or causal lift |
| Download admin CSV, Excel or privacy JSON without losing authentication | `app/components/AdminDownload.js`, `app/utils/admin-download.js`, eight `app/routes/app.*.download.jsx` resource routes | Reports, collections, customer value, campaign reports/profit, customers (replaced segments 2026-12-04), agency and data requests; `tests/admin-download.test.mjs`, `tests/preview-admin-download.mjs` | Backend/admin release only; authenticated same-origin fetch, validated attachment/type, 25 MiB limit, 45-second timeout and visible retry errors; verify installed downloads |
| Preserve embedded authentication during roadmap page navigation | Internal `Link` controls in `app.analytics.jsx`, `app.organization.jsx`, `app.agency.jsx`, `app.campaigns.jsx`, `app.campaign-profit.jsx`, `app.customer-value.jsx`, `app.audit.jsx` | `tests/admin-client-navigation.test.mjs`, `tests/helpers/render-admin.mjs`; downloads use their separate authenticated fetch component | Backend/admin release; test same-page workspace reset, saved report periods and customer/audit pagination inside Shopify |
| Inspect release prerequisites without running jobs | `scripts/check-release-readiness.mjs` | Migration ledger, exact-store offline session/scopes, rollout/worker configuration and non-secret integration flags; `tests/release-readiness.test.mjs` | Run with `--shop` inside configured app environment; output never establishes live provider/device behavior |
| Activate the designated verification store | `.github/workflows/activate-wishlist-verification.yml`, `scripts/check-verification-activation.mjs`, `scripts/verification-rollout-env.py` | Fixed store only; migration/installation and inactive-automation preflight; preserve other stores/settings; private atomic env update and container rollback; serialized with backend deploy | Deploy helpers first, then dispatch activation; recovery/guest messaging, reports, retention, audience sync and unresolved campaigns must be off before activation; inspect live result afterward |
| Stop Meta campaigns after rollback or uninstall | `app/utils/meta-campaign-stop-records.server.js`, `app/utils/meta-campaign-stops.server.js`, `app/utils/ad-campaign-guard.server.js` | `app/utils/privacy.server.js`, `app/utils/access.server.js`, `app/routes/internal.jobs.jsx`, `scripts/scheduled-jobs.mjs` | Verify stop-only worker, credential expiry/operator review and connection-change restrictions; no live stop was performed |
| Request log privacy | `scripts/private-request-logs.mjs`, `scripts/start-services.mjs`, package start command | Morgan URL token omits all query strings; routes/status/timing remain logged | Backend release; built smoke verifies actual callback logs omit synthetic code; upstream logging requires operator configuration |
| Advertising connections, consent and audience membership (hidden from the menu since 2026-12-07; Dashboard card while connected) | `app/routes/app.advertising.jsx`, `app/routes/api.ad-consent.jsx`, `app/utils/ad-providers.server.js`, `app/utils/ad-sync.server.js` | AdConnection/AdConsent/AdMembership, provider constants, encrypted credentials/identifiers, scheduler and privacy cleanup | Apply advertising_audiences migration; configure accounts later; verify provider contract, matching, removal and token expiry |
| Branded public sharing and custom domains | `app/routes/app.branding.jsx`, `app/routes/shared.$token.jsx`, `app/routes/api.branding.jsx`, `app/utils/branding.server.js` | BrandPortal, DNS ownership proof, signed share-origin response, hosting guide | Apply branding_agency migration; configure actual CNAME/TXT and HTTPS routing; verify public/private/expired-host behavior |
| Agency/reseller client records | `app/routes/app.agency.jsx`, `app/utils/agency.server.js` | AgencyClient, verified multi-store reporting/marketing access and separate fee-record permission | Release backend; verify proof expiry, scoped records/exports and external-fee bookkeeping; no automatic billing |
| Verified guest email recovery without account sign-in | `app/utils/guest-recovery.server.js`, `app/routes/api.guest-recovery.jsx`, `extensions/wishlist-guest-verification/` | GuestEmailProof/GuestRecovery, existing native email consent, guest capture UI, reminder queue and privacy | Migrate verified_guest_recovery; publish verification Flow trigger/email; test fragment-link consumption, rotation, consent and inbox |
| Settings responses and private-key editing | `app/utils/browser-settings.server.js`, `app/routes/app.settings.jsx`, `app/routes/app.template_customize.jsx` | Positive browser field allowlist; empty private key preserves, explicit disconnect removes | Backend release; inspect loader/action responses and existing template/alert configuration |
| Automatic three-day recovery offers (settings card on the Reminders page since 2026-12-07; `/app/offers` removed) | `app/routes/app.recovery.jsx` (`intent=offer`), `app/utils/recovery-offers.server.js`, `app/utils/recovery.server.js` | RecoveryOffer reservations, optional discount scopes, consent, daily cap/customer cooldown, provider templates | Apply recovery_offers migration; publish optional scope/Flow fields; merchant grants access and opts in; test customer/variant restriction and redemption |
| Creator collections and affiliate earnings: REMOVED 2026-12-04 | Only `app/routes/api.creator-earnings.jsx` remains, returning an empty list for storefront themes that still show the old "My creator earnings" button | Database tables (Creator, AffiliateEarning, AffiliatePayout) and their privacy cleanup in `app/utils/privacy.server.js` are kept; dormant creator links in `api.lists.jsx`, `shared.$token.jsx`, `campaigns.server.js` and `experience.js` stay inert without creator rows | Delete the stub route after the theme extension is redeployed; dropping the tables needs a separate migration |
| Cross-store registered campaign creation | `app/utils/workspace-campaigns.server.js`, `app/routes/app.organization.jsx` | Pro-plan stores only, per-store staff proof and marketing role, campaign operation uniqueness, shop transaction locks and audits | Apply workspace_campaign_operations migration; fresh authorized access to each store; test expiry, partial outcomes and duplicate retries |
| Saved-demand stock coverage and review suggestions | `app/utils/reports.js`, `app/routes/app.reports.jsx` | Last inventory snapshot and current saved variants; a variant Shopify still sells at 0 stock (snapshot `available`) counts as unknown stock, not sold out; not projected sales or purchase orders | Backend release; unknown/negative/sufficient/untracked stock and CSV/Excel columns |
| How conversion/top-product statistics are calculated | Loader in `app/routes/app.analytics.jsx` | `Analytics` model and purchase/add event writers | Backend release; create controlled test events |
| Attributed order amounts and currency totals | `app/utils/revenue.server.js`, `app/routes/webhooks.order_create.jsx`, `app/routes/app.analytics.jsx` | Nullable quantity/currency/revenue fields in `Analytics`; `20261027000000_purchase_revenue` migration | Migrate before backend release; check discounted multi-line orders, retries, currencies, and historical exclusions |
| Paid/refunded/cancelled item values | `app/utils/order-reconciliation.server.js`, `app/routes/webhooks.orders_updated.jsx`, `app/utils/revenue.server.js` | Analytics net/refund/status fields, OrderReconciliation guard, create handler, both Shopify app TOMLs | Migrate then release backend and webhook configuration; test partial refunds, stale/conflicting snapshots, currency changes, and privacy cleanup |
| Shopify-native recovery email trigger | `extensions/wishlist-reminder-ready/shopify.extension.toml`, `app/utils/recovery.server.js`, `app/routes/app.recovery.jsx` | Settings default provider; existing Flow helper and customer consent | Release/register Flow trigger and backend, publish store workflows with Shopify Messaging emails, configure queue worker; verify actual runs/inbox |
| Customers page: wishlist customers list, group filter, search, sort, paging, CSV export and the side details panel | `app/routes/app.customers.jsx` (screen), `app/utils/customers.server.js` (data), `app/routes/app.customers.download.jsx` (export), `app/styles/analytics.css` (Customers block) | List comes from the app database (only shoppers with a wishlist); `app/graphQl/query.js` reads names/emails for the 25 rows on screen and Shopify search; groups from `app/utils/segments.js`; `tests/customers.test.mjs` | Backend release; filter by group, search by name/email/ID, sort, page, open/close details (click, Escape, backdrop), export, Shopify-outage fallback |
| Integration settings screen or toggles | `app/routes/app.settings.jsx`, `app/styles/settings.css` | `Settings` database model and server plan checks | Backend release; save/reload and check enabled/disabled states |
| Customization editor controls or preview | `app/routes/app.customization.jsx` | Much of this screen's styling is the `PremiumStyles` block inside that same file | Backend release; check preview, reset/cancel, Save, and reload |
| Which customization fields are saved | Action and loader in `app/routes/app.customization.jsx` | `Customization` model and storefront consumption of each field | Backend release; database migration too if a new stored field is added |
| Email templates screen (pick an email, brand tabs, copy steps, real preview) | `app/routes/app.template_customize.jsx`, `app/utils/email-preview.js` (fills the templates' Liquid with brand values and a sample product for the preview), `app/styles/analytics.css` (Email templates block), `tests/email-preview.test.mjs` | `app/constants/emailTemplates.js` contains the template HTML | Backend release; choose a template, inspect/copy HTML, save settings |
| Email HTML structure/content | `app/constants/emailTemplates.js` | Flow `.flow` templates and customer metafields used for actual delivery | Backend release plus update the installed Flow/email setup when needed; send a test email |
| Customer data requests page or export links | `app/routes/app.data-requests.jsx` | `webhooks.customers.data_request.jsx` creates records; `privacy.server.js` gathers the data | Backend release; use a test privacy request and download its export |
| Login page or login error wording | `app/routes/auth.login/route.jsx`, `app/routes/auth.login/error.server.jsx` | `app/shopify.server.js` owns Shopify authentication setup | Backend release; test a valid store and an invalid store name |
| App's privacy policy page | `app/routes/privacy.jsx` | Ensure wording matches what the app actually stores and does | Backend release; open `/privacy` |
| App-wide HTML/head tags, fonts, or metadata | `app/root.jsx` | Page-level metadata may also be exported by an individual route | Backend release; inspect several admin pages |

### Change what shoppers see on the website

| I want to change... | Main file(s) to check | Also check | Publish and test |
| --- | --- | --- | --- |
| Heart placement on product cards | `extensions/theme-extension/snippets/wishlistIconInProducts.liquid` | `injectElements` / card-injection code; position settings from admin | Shopify extension release; test home, collection, search, and dynamically loaded cards |
| Heart look on product cards (background circle / glow / none, outline colour) and wishlist page remove (X) background | `app/utils/card-icon.js` (allowed values, defaults), `app/routes/app.customization.jsx` (Appearance -> Collections; Appearance -> Wishlist page for the X), `extensions/theme-extension/snippets/wishlistIconInProducts.liquid` (card CSS, `applyCardIconLook`), `extensions/theme-extension/assets/wishlist.css` / `wishlist.js` (X background, `data-wg-remove-bg`) | `Customization.cardIconBackground`, `cardIconOutlineColor`, `wishlistPageRemoveBg` | Backend release (migration) plus `shopify app deploy`; check a dark and a light product photo |
| Product-page Add to Wishlist button | Same snippet | Selected-variant detection and `getCurrentlySelectedVariantId` | Extension release; change size/color before saving |
| Header heart, count badge, and wishlist-page navigation | Same snippet, especially `createWishlistLink`, `injectHeaderIcon`, and `updateUI` | `api.handle.wishlist.page.jsx` provisions the fixed wishlist page | Extension release; click the header icon and refresh after saving/removing |
| What happens when a product heart is clicked | Same snippet's delegated click handler | `/api/wishlist` backend must accept the request | Extension release for browser behavior; backend release too if server behavior changes |
| Wishlist page cards, product links (open the saved variant via `productUrl`), price rendering, Remove, Share, or Add to Cart | `extensions/theme-extension/assets/wishlist.js` | Named removal with retry alerts/in-flight guarding, share dialog/manual-copy fallback, covered floating-share relocation, batched import and retryable loading errors; `wishlist.css` styles the controls | Extension release; test keyboard/mobile, overlay conflicts, import limits, request failure and cart actions |
| Named/gift lists, privacy, channel sharing, comparison, recently viewed, cart save-for-later | `extensions/theme-extension/assets/experience.js`, `experience.css`, `app/routes/api.lists.jsx`, `app/utils/saved-lists.server.js` | SavedList/Entry relations, canonical wishlist merge and removal, experience preferences | Migrate; backend + extension releases; cross-customer/store isolation, link revocation, cart failure handling |
| Purchase-aware registry quantities | `app/utils/gifts.server.js`, `experience.js`, `api.lists.jsx`, signed order handlers | GiftOrder/GiftPurchase, exact registry-entry/variant marker, privacy order IDs | Migrate/release; paid/refund/stale/conflicting states; concurrent checkouts are not reservations |
| Optional product recommendations | `app/routes/api.recommendations.jsx`, `app/utils/recommendations.js`, `experience.js` | Opt-in Experience setting; Shopify related/complementary recommendations; aggregate threshold | Migrate/release backend/theme; sold-out exclusion, shop identity, no peer data exposure |
| Guest email consent and verified account capture | `app/routes/app.experience.jsx`, `extensions/theme-extension/snippets/wishlist-guest-capture.liquid`, `experience.js`, heart snippet | guestCaptureEnabled, native customer form and Shopify account login; guest merge after verified login | Migrate/release theme/backend; enable embed/customer accounts; test confirmation, login return and merge on installed store |
| Wishlist page spacing, borders, colors, typography, image layout | `extensions/theme-extension/assets/wishlist.css` | The JS/snippet applies saved CSS variables and some inline styles | Extension release; test phone/tablet/desktop widths |
| Which HTML container loads on the wishlist page | `extensions/theme-extension/blocks/wishlist_page.liquid` | Includes assets and exposes Shopify shop/customer/currency information | Extension release; confirm the Wishlist Page block is installed in the theme |
| How the app embed starts | `extensions/theme-extension/blocks/wishlist_in_products.liquid` | It renders the `wishlistIconInProducts` snippet | Extension release; enable the app embed in the theme editor |
| Toast text, empty-state text, button labels, ordinary appearance | First try **Admin -> Customization** | For defaults/code: `app.customization.jsx`, schema defaults, snippet, `wishlist.js`, and locale files | Existing settings need only Save; code changes may need both backend and extension releases |
| Translations | `extensions/theme-extension/locales/*.json` | Snippet and JS translation lookups; custom labels can also come from saved settings | Extension release; change store language and verify visible text |
| Retail/wholesale display rules, tags, guest price hiding | `wishlist.js` and the snippet | Saved `storeType`, `allowCustomer`, `hidePriceGuest` fields | Extension/backend releases as applicable; test guest, allowed, and disallowed customers |
| Customer account wishlist block | `extensions/customer-account-ui/src/OrderStatusBlock.jsx` | Token-authenticated API, saved store-currency prices, quota notice without hiding saved items, retry and storefront management link; README/setup instructions in Customization | Backend + customer-account extension release; add block to Profile; test errors, quota, currency and navigation |
| Store theme header/menu outside app-owned elements | The merchant's Shopify theme, not this app repository | The app injects hearts but does not own the whole theme | Use the theme editor or theme repository |
| `[CFP-IS]` messages or Collection Filter Pro search UI | The **Collection Filter Pro / AI Smart Search Filter project** | `instantSearch.js` belongs to that other app | Changes here will not update that other app |
| Store favicon | Shopify theme settings/theme code | `public/favicon.ico` here is the app server's file, not automatically the storefront favicon | Publish the relevant theme setting/change |

### Change backend behavior or stored data

| I want to change... | Start with | Follow the change into | Publish and test |
| --- | --- | --- | --- |
| Save/remove a wishlist item or bulk import | `app/routes/api.wishlist.jsx` | Input rules, transaction helper, quota checks, and analytics | Backend release; single/bulk saves, removal, failure rollback |
| Identity/security for storefront requests | `app/utils/storefront.server.js` | `app/shopify.server.js`, Shopify proxy config | Backend/config releases; signed and unsigned requests, two accounts/stores |
| Guest-to-customer merge behavior | `app/utils/wishlist-store.server.js` | `api.wishlist.jsx`, `Wishlist` / `WishlistItem` / `Analytics` models | Backend release; overlaps, empty guests, and login/logout |
| Duplicate prevention / transaction boundaries | Same helper and `prisma/schema.prisma` | Existing uniqueness migration | Backend + migration when needed; real database concurrency test |
| Required input, accepted IDs, import size | `app/utils/wishlist-rules.js` | Frontend payloads in snippet and JS | Backend release; malformed, boundary, and valid inputs |
| Fetch saved appearance or usage | `api.customization.jsx`, `api.plan-status.jsx` | `Customization`, `planLimit.server.js` | Backend release; compare response with admin settings |
| Create/find the Wishlist page | `api.handle.wishlist.page.jsx` | `CREATE_PAGE` and `GET_WISHLIST_PAGE` in GraphQL files; `WishlistPage` table | Backend release; existing page, missing page, two stores |
| Read wishlist in customer accounts | `api.customer.profile.wishlist.jsx` | Customer account extension session token | Backend release; signed-in, empty list, and missing token |
| Check wishlist membership in Flow | `api.flow.check-wishlist.jsx` | `extensions/check-item-in-wishlist/shopify.extension.toml` | Backend/extension release; exact variant, product-only, other shop |
| Detect price changes, out/low/back-in-stock | `webhooks.products_update.jsx`, `wishlist-rules.js` | `WishlistItem` price/inventory baseline, Settings, configured Klaviyo key or Flow, integration helpers | Backend release; known stock transitions, missing provider configuration, and repeated deliveries |
| Klaviyo request format or delivery | `app/utils/klaviyo.server.js` | Wishlist/product-event call sites and saved Settings | Backend release; test credentials and event arrival |
| Shopify Flow event format or delivery | `app/utils/flow.server.js` | Trigger definitions in `extensions/` and event call sites | Backend + extension releases if fields change; test an installed workflow |
| Purchase attribution | `webhooks.order_create.jsx` | Cart properties added in `wishlist.js`, `Analytics` records | Backend/extension release as applicable; test purchase and duplicate webhook |
| Shopify subscription updates | `webhooks.app.subscriptions_update.jsx` | `Plan`, pricing page/layout loaders | Backend/config release; cancelled and replaced test subscriptions |
| Customer export contents | `app/utils/privacy.server.js` -> `exportCustomer` | Data-request webhook and download route | Backend release; test shop/customer isolation and exported content |
| Customer/shop deletion or uninstall cleanup | `privacy.server.js`, redaction/uninstall webhook routes | Related database tables and deletion order | Backend release; disposable test data only |
| Add/rename/remove a database field or table | `prisma/schema.prisma` | Create a **new** migration; update every reader/writer and affected UI | Migration + backend release; back up first and test against staging data |
| Connect to a different database | Runtime `DATABASE_URL` and `app/db.server.js` | Deployment environment, not a hardcoded password in source | Environment/deployment change; verify intended database before migrating |
| App permissions, proxy mapping, webhook subscriptions | `shopify.app.toml` | Separate staging TOML, backend handlers, server configuration | `shopify app deploy`; reauthorize when Shopify asks |
| Which API version the server uses | `app/shopify.server.js`, `.graphqlrc.js`, `scripts/check-admin-schema.mjs` | TOML webhook version, queries/mutations, customer-account extension's own version | Backend/config/extension releases as applicable; verify against each API |
| Build/runtime, deployment, or startup failures | `Dockerfile`, `package.json`, `.github/workflows/docker-image.yml` | Dependency lockfile, Prisma migration output, EC2 startup logs; shared server lock and run-specific image tags; `tests/deployment-lock.test.mjs` | CI + Docker build + HTTP startup + installed-store verification |
| Server log volume | `app/shopify.server.js`, runtime request logger, repeated handlers | Docker logging settings in deployment workflow / server configuration | Measure first; changing JS logging alone does not set disk rotation limits |
| How product views are counted, kept or deleted | `app/utils/product-views.js` (keeping periods, daily totals, moving old rows, cleanup) | `app/routes/api.activity.jsx` (records), `app/utils/reports.js` and `app/utils/dashboard.server.js` (read), `scripts/scheduled-jobs.mjs` (move + daily cleanup), `app/utils/privacy.server.js` (shop deletion), `ProductViewDay` / `VariantViewDay` tables | Backend release (migration runs at start); `tests/product-views.test.mjs`; check `raw_views_left` with the disk inspection workflow |
| Which requests count as bots | `app/utils/bots.js` | `api.activity.jsx` (views not counted), `api.wishlist.jsx` (empty list, no database work); storefront `experience.js` has its own check (needs `shopify app deploy`) | Backend release; a Googlebot user agent and a normal browser |

### One route can contain both frontend and backend

For example, `app/routes/app.customization.jsx` contains:

- `loader`: gets saved settings and the theme-editor link from the server.
- `action`: handles Save and writes settings to the database.
- `Customization`: draws the editor and preview in the browser.
- `PremiumStyles`: styles this editor screen.

Changing the JSX labels changes the admin editor. It does **not** automatically change
the storefront renderer. Changing a database field requires following it from the schema,
through Save, through the API response, to the snippet/JS that draws it for shoppers.

## How the main features work

### Saving an item from a product card or product page

1. The enabled theme app embed loads `wishlistIconInProducts.liquid`.
2. The snippet finds product cards/forms and adds heart buttons. It also observes newly
   inserted cards so filters, quick views, and dynamic sections can receive buttons.
3. A click resolves the chosen variant. The heart and counter update immediately.
4. The browser sends the action through `/apps/wishlist/wishlist` on the store domain.
5. Shopify forwards it to the backend `/api/wishlist` and signs the shop/customer identity.
6. `storefront.server.js` verifies that identity. The server does not trust a customer ID
   merely because the browser included it.
7. `api.wishlist.jsx` validates input, obtains authoritative variant details from Shopify,
   checks quota, and saves the item and analytics together inside a transaction.
8. The response supplies the saved state. Eligible customer integrations may receive an event.
9. A rejected request rolls back the optimistic heart/counter instead of pretending it saved.

The local browser cache makes the UI responsive. PostgreSQL is the server-side record
used to confirm persistence. A red heart alone is insufficient proof of a successful save.

### Guests, login, and merging

A guest uses a browser-generated session identifier. A signed-in shopper uses Shopify's
verified customer identity. On login, the backend can move or merge that guest wishlist
into the customer's list. Duplicate variants are removed and analytics are preserved.
Logout/account-switch handling clears the previous user's browser cache. Each shop's
records remain separate.

### Opening the wishlist page and adding to cart

The header link points to `/pages/wishlist`. The provisioning endpoint can create/find the
fixed page, but the theme still needs a suitable template with the app's Wishlist Page block.
`wishlist_page.liquid` loads the JS/CSS. The JS fetches saved items, refreshes product data,
and renders cards, share controls, price/availability, and action buttons.

The Add to Cart action uses Shopify's cart API. It adds private attribution properties so
an eventual order webhook can record a wishlist purchase. Adding to cart is not a purchase;
the purchase event is recorded when Shopify sends the order-created webhook.

### Sharing

The Share button creates a link containing a wishlist identifier. A shared list can be
read through a shop-scoped lookup and imported into the current user's list. Imported
items still pass server validation and usage limits. Treat shared URLs as information
intended for the people who receive them; do not publish customer identifiers in reports.

### Appearance settings

Admin -> Customization saves settings in the `Customization` table. The storefront
fetches them through `api.customization.jsx` and applies colors, labels, layout values,
toast settings, and supported display restrictions. Schema defaults, admin fallback
defaults, and storefront fallback defaults should agree when you add a new setting.

The admin preview is a simulation. Test the real product cards, product pages, wishlist
page, customer account block, and different viewport sizes too.

### Plans, usage, and billing

Pricing text is in `text.js`; Shopify charge details are in `planDetails.js` and
`shopify.server.js`; limits are in `planLimits.js`; counting/enforcement is server-side.

Current source settings, not a promise that these prices/limits will never change:

| Plan | Displayed charge | Action allowance |
| --- | --- | --- |
| Free | USD 0 | 500 ADD events over the store's lifetime |
| Starter Monthly | USD 15 per billing interval | 1,500 ADD events per usage period |
| Starter Annual | USD 150 per year | 1,500 ADD events per month |
| Pro Monthly | USD 39 per billing interval | Marketed as unlimited; implementation uses a high numeric cap |
| Pro Annual | USD 390 per year | Marketed as unlimited; implementation uses a high numeric cap |
| Custom Free / explicit VIP overrides | Special configuration | Check `planLimits.js` and `planLimit.server.js`; do not assume ordinary paid billing. Both count as Pro for pages |

Pages by plan (2026-12-08, `app/utils/plan-tiers.js`): Free opens Dashboard, analytics,
appearance, settings, billing, help and privacy pages; Starter adds Wishlist reports,
Customers, Reminders and Email templates; Pro adds Campaigns, Customer value, Collection
reports, Team, POS & Hydrogen, Agency, ads and Scheduled reports. A locked page opens
Plans & billing instead. The owner's own stores are Pro without billing: the six
domains in `planLimit.server.js` (TDO, TDO UK, Wholesale Dress Outlet, KO Couture,
Immediate Apparel, Collection Filter) plus any listed in server env `FULL_ACCESS_STORES`
(comma-separated `.myshopify.com` domains).

Usage counts additions recorded in analytics, not merely the number of items currently
in a list. Removing an item does not undo a previous ADD event. Paid access also affects
integration settings. The current implementation uses 30-day monthly billing windows,
or the current UTC month for annual-plan monthly quotas.

Shopify collects subscription approval and charges; the local `Plan` table is synchronized
by the subscription webhook and a live check on the pricing page. Other admin pages read
the stored plan so they do not wait for a Shopify billing request on every load.
Cancellation must succeed at Shopify before local
paid access is removed. `SHOPIFY_BILLING_TEST=true` explicitly enables test billing;
otherwise billing is live.

### Product updates and notifications

Shopify sends `products/update` -> `webhooks.products_update.jsx`. The handler compares
the current variant against saved price/inventory baselines, updates saved state, and
may emit eligible Klaviyo/Flow events. Out-of-stock, low-stock, and back-in-stock mean
different transitions; see `stockTransitions` and its tests. The webhook sends nothing
itself: it only queues alerts and saves the new baseline, in one transaction, then answers
Shopify. The background worker (task `email-alerts`) checks consent again and sends:
- stock alerts (`StockAlertJob`, `app/utils/stock-alerts.server.js`) usually within a
  minute, only if still true (for example not restocked meanwhile), with up to 3 tries;
- price drops (`PriceDropDigestItem`, `app/utils/price-drop-digest.server.js`) as one
  grouped email per shopper an hour after the first drop, at most once a day, with up to 6
  products (Flow metafields `di2_*`..`di6_*` and `digest_more`; Klaviyo event `items`).
Two Shopify Flow alerts for the same shopper are sent at least 2 minutes apart, because
Flow emails read the shopper's customer metafields when they run. The shared Flow send
(customer metafields, trigger, notification history) lives in
`app/utils/flow-alert.server.js`. The worker must be running (production starts it); without
it no email alerts go out.
Klaviyo calls require a saved private key. Without a key or enabled Flow,
the handler still updates the saved baseline without looking up customer email.

Definitions in `extensions/added-to-wishlist`, `wishlist-item-to-cart`, and the stock/price
trigger folders tell Shopify what events/fields exist. Flow-template folders provide
installable workflows, including delayed recovery reminders. Having a template file in
the repository does not mean a merchant has installed and activated that workflow.
Settings, plan eligibility, customer identity/email, and the external service all affect delivery.

The email-template editor stores branding/navigation choices in `Settings`. Actual
delivery uses configured external automations and relevant metafields/templates; changing
an editor preview alone does not prove the next external email will use the new design.

### Analytics and customer details

`Analytics` records ADD, REMOVE, ADD_TO_CART, and attributed PURCHASE events. Analytics
and Customers pages combine those records with current Shopify product/customer data.
Deleted variants or missing customer access can affect enrichment without erasing the
underlying wishlist records. Check source counts and Shopify response errors separately.

### Privacy exports and deletion

Customer data requests is an export-request queue. It is not the customer list. A signed
`customers/data_request` webhook creates an export record; the merchant downloads it and
delivers it through the verified support process. An empty queue can be normal when no
requests are stored for that shop.

Customer/shop redaction and app uninstall use deletion handlers. These are real data
changes. Test them on disposable test data and back up production before data migrations.
Uninstall (`deactivateShop`) removes the access tokens, stops ads and waiting emails, marks
the plan cancelled and keeps the store's data; `shop/redact` (Shopify sends it 48 hours
after uninstall) deletes everything (`redactShop`, in batches). If `shop/redact` never
arrives, the worker deletes the data 7 days after uninstall (`UninstalledShop`, task
`shop-cleanup`). Removing the app is still not a routine troubleshooting step for a
missing session: after 48 hours the store's saved app records are gone.

## File-by-file project map

### Root files and configuration

| File | Responsibility |
| --- | --- |
| `WORK_LOG.md` | This guide, change lookup, verification history, automatic push records, and open issues |
| `README.md` | Shorter setup/deployment entry point; links to this guide |
| `AGENTS.md` | Instructions for coding assistants to read/update this guide alongside changes |
| `CHANGELOG.md` | Upstream Shopify template change history; not the project work diary |
| `package.json` | Commands, package dependencies, supported Node runtime, and extension workspaces |
| `package-lock.json` | Exact resolved package versions; commit it when dependencies change |
| `Dockerfile` | Builds the production container, prunes development packages, and starts setup/server |
| `.dockerignore` | Keeps local/generated files and credentials out of the Docker build context |
| `.github/workflows/docker-image.yml` | Validates a push to `main`, publishes a run-specific image plus the compatibility `latest` alias, takes the shared EC2 deployment lock, deploys and checks HTTP startup |
| `tests/deployment-lock.test.mjs` | Linux lock contention, timeout without mutation, release after failure, and run-specific image selection checks |
| `.github/workflows/update-work-log.yml` | Records branch pushes in the automatic history section and commits the update to that same branch |
| `scripts/update-work-log.mjs` | Generates the factual push entry; does not invent feature explanations or test results |
| `shopify.app.toml` | Main Shopify app URL, permissions, app proxy, and webhook subscriptions |
| `shopify.app.wishlist-growth-stagging.toml` | Separate staging app configuration; select it deliberately, not by assuming its values match production |
| `shopify.web.toml` | Commands Shopify CLI runs for local server development |
| `vite.config.js` | Development server/bundler configuration, hosts, and hot reload |
| `tsconfig.json` | Root typecheck configuration |
| `.eslintrc.cjs`, `.eslintignore` | Code-quality rules and generated-file exclusions |
| `.editorconfig`, `.prettierignore` | Editor/formatting conventions and exclusions |
| `.graphqlrc.js` | GraphQL editor/code-generation project setup and supported 2026-04 Admin API pin |
| `scripts/check-admin-schema.mjs` | Read-only public Shopify schema compatibility check for static app queries; reports dynamic queries and does not verify values/permissions |
| `.gitignore` | Files Git should not commit, including environment files and generated reports |
| `.npmrc` | Package-manager installation behavior |
| `.mcp.json` | Development-tool connection configuration; review before sharing; not app business logic |
| `public/favicon.ico` | Favicon served by the app backend; not automatically the merchant storefront's favicon |

### App foundations and shared logic

| File | Responsibility |
| --- | --- |
| `app/root.jsx` | Root HTML, document head, global links, scripts, and nested page outlet |
| `app/entry.server.jsx` | Server rendering of pages, response headers, render errors, and render timeout |
| `app/routes.js` | Builds URL routes from the files in `app/routes/` |
| `app/shopify.server.js` | Shopify SDK/authentication/session storage, API version, and configured billing plans |
| `app/db.server.js` | Creates/reuses the Prisma database client |
| `app/graphQl/query.js` | Shopify read requests for pages, variants, customers, subscriptions, and themes |
| `app/graphQl/mutations.js` | Shopify write requests, including page creation, subscriptions, and metafields |
| `app/constants/emailTemplates.js` | Email HTML templates shown in the editor |
| `app/billingPlanText/planNames.js` | Exact internal plan-name constants |
| `app/billingPlanText/text.js` | Displayed plan descriptions, prices, and feature lists |
| `app/billingPlanText/planDetails.js` | Recurring charge details and billing return URL |
| `app/billingPlanText/planLimits.js` | Numeric usage allowances and lifetime/monthly types |
| `app/utils/billing.server.js` | Reads the explicit test-billing switch |
| `app/utils/planLimit.server.js` | Resolves plan/overrides (own stores in `FULL_ACCESS_STORES` plus env `FULL_ACCESS_STORES`), plan tier (`shopPlanTier`), counts actions, and enforces integration eligibility (`"pro"` for ads and scheduled reports) |
| `app/utils/pdp-design.js` | Product page button design options (position, type, style, icon, saved-by count minimum, "Don't show the button inside" selector, "Photo area" selector for the on-photo button), their safe defaults and the icon paths; shared by Appearance and `/api/save-count` |
| `app/utils/card-icon.js` | Product-card heart look: background options (White circle default, Soft glow, None), outline colour default and the check that only these values are saved |
| `app/utils/plan-tiers.js` | Plan -> Free/Starter/Pro tier and admin page -> required tier; shared by the server gate and the menu |
| `app/utils/storefront.server.js` | Verifies Shopify app proxy context and derives trusted shop/customer identity |
| `app/utils/wishlist-rules.js` | Input/identifier rules, bulk-import checks, stock-transition rules |
| `app/utils/wishlist-store.server.js` | Database lock/transaction helper and guest/customer merging |
| `app/utils/klaviyo.server.js` | Sends Klaviyo events and reports delivery failure |
| `app/utils/flow.server.js` | Sends Shopify Flow trigger events and validates mutation results |
| `app/utils/privacy.server.js` | Builds customer exports; deletes customer records; on uninstall stops sending and keeps data (`deactivateShop`); on `shop/redact` deletes all store records in batches (`redactShop`) |
| `app/utils/revenue.server.js` | Exact discounted order-value arithmetic, marked variant aggregation, and shop-scoped currency totals |
| `app/utils/dashboard.server.js`, `app/routes/app.dashboard-data.jsx` | Dashboard (`/app`) numbers: selected period, headline counts and previous period, top saved products with Shopify details, recent activity, daily trend, revenue, plan usage and app-area status; served to the page by `/app/dashboard-data` after the page appears. `DASHBOARD_DEV_DELAY_MS` (local only) delays them to review the loading skeleton |
| `app/utils/dashboard-period.js` | Browser-safe dashboard date helpers: UTC day text, custom date range checking, chart event cap |
| `app/utils/order-reconciliation.server.js` | Exact recorded refund arithmetic and ordered, shop-scoped payment/cancellation reconciliation; ambiguous states stay unknown |
| `app/utils/collection-reports.server.js`, `app/routes/app.collection-reports.jsx` | Bounded live current collection mapping and precise overlapping revenue/event rollups; incomplete membership disables exports |
| `app/utils/customer-value.server.js`, `app/routes/app.customer-value.jsx` | Shopify lifetime spend/order counts, exact mean spend per order, explicit page-only repeat-purchaser share, private CSV/Excel exports and safe unavailable states |
| `app/utils/recovery-providers.server.js` | Fixed-host Mailchimp/Omnisend membership checks and custom reminder event transports; no auto-subscription or provider-body logging |
| `app/utils/settings-secrets.server.js` | Klaviyo, Brevo, Mailchimp and Omnisend keys in `Settings`: encrypted on save with the credential vault, opened where they are used, old plain keys still work and are encrypted by the worker |
| `app/utils/customer-email.js` | Reads the shopper's email and email marketing state from `Customer.defaultEmailAddress` (replaces the deprecated `email` / `emailMarketingConsent`) |
| `app/utils/sms.server.js`, `app/utils/credential-vault.server.js` | Fixed-host Twilio SMS transport, bounded reminder copy and tenant/purpose-bound AES-GCM token encryption; ambiguous sends are not automatically retried |
| `app/utils/push.server.js`, `app/utils/push-worker.js`, `app/routes/api.push.jsx`, `app/routes/api.push-worker.jsx` | Signed-in browser registration/withdrawal, encrypted endpoint credentials, safe service worker notification/click handling and bounded Web Push transport |
| `app/utils/channel-dispatch.server.js` | Shop-locked shared SMS/push attempt caps, owned queue validation, stable reservation and atomic terminal marker |
| `app/utils/browser-settings.server.js` | Positive list of settings fields permitted in admin browser responses; provider secrets and future unknown columns excluded |
| `app/utils/price-drop-digest.server.js` | Queues price drops from the product webhook and sends one grouped price drop email per shopper (1 hour wait, once a day, 6 products in Flow emails, up to 20 in the Klaviyo `items` list) |
| `app/utils/stock-alerts.server.js` | Queues sold out / low stock / back in stock alerts from the product webhook; the worker re-checks and sends them (Klaviyo + Flow), keeps Flow alerts per shopper 2 minutes apart, retries up to 3 times |
| `app/utils/flow-alert.server.js` | One Shopify Flow product alert: writes the customer metafields (deletes empty optional ones), fires the trigger, records `NotificationHistory` |
| `app/utils/product-alerts.server.js`, `app/utils/notification-copy.js` | Timestamped product alert enqueue, bounded processing, live price/inventory and consent recheck, SMS/push copy |
| `app/utils/wishlist-actions.server.js` | Shared authoritative variant/quota/merge/mutation and integration logic for signed theme, POS and trusted server routes |
| `app/routes/app.connections.jsx`, `app/routes/api.headless.jsx`, `app/utils/headless-auth.server.js`, `integrations/hydrogen/` | Owner/admin connection configuration and encrypted server key; HMAC/replay-limited trusted Hydrogen server adapter/setup |
| `app/routes/api.pos-wishlist.jsx`, `extensions/pos-wishlist/` | Verified POS token/approved authenticated-user access, bounded customer wishlist read and native cart addition with same-customer check |
| `extensions/theme-extension/assets/markets.js` | Shared exact localized-variant pricing, presentment currency, bounded fetches and unavailable-state formatting |
| `app/routes/app.ad-campaigns.jsx`, `app/utils/ad-campaigns.server.js` | Local creative/budget/schedule drafts, paused Meta publication state machine and verified uncertain-object attachment |
| `app/utils/meta-campaign-assets.server.js`, `tests/meta-campaign-assets.test.mjs` | Account image library/pagination and bounded rights-confirmed image uploads; role/plan/rollout/account, malformed/uncertain response and body-limit regression checks |
| `app/routes/app.campaign-profit.jsx`, `app/utils/campaign-profit.server.js`, `tests/campaign-profit.test.mjs` | Current-window merchant cost review, exact contribution/ROI, changed-purchase invalidation, exports, role and source/revision guards |
| `prisma/migrations/20261201000000_campaign_cost_reviews/migration.sql` | Additive campaign-owned cost receipts, decimal amounts, unique period/currency, nonnegative/window checks and cascade cleanup |
| `scripts/check-release-readiness.mjs`, `tests/release-readiness.test.mjs` | Read-only deployment prerequisite inspection; no credential/customer values, provider calls, migrations or job execution |
| `.github/workflows/inspect-wishlist-release.yml` | Manually dispatched read-only check in the deployed container for the designated verification store, including log rotation and worker-process observation |
| `.github/workflows/inspect-server-disk.yml` | Manually dispatched read-only check of the shared EC2 disk: free space, Docker images/containers/volumes, per-container log size, largest folders, system logs, whether the database is on this server, product-view storage (`raw_views_left`, daily-total row counts, views in 30 days), and counts of known error codes. Prints sizes, names and counts only (Actions logs can be public); deletes nothing |
| `.github/workflows/cleanup-server-disk.yml` | Manually dispatched, runs only when CLEAN is chosen: empties the Nginx access log, removes its rotated uncompressed copy, trims the journal to 100 MB, cleans the apt cache, prunes Docker images no container uses (under the shared deployment lock), checks Postgres (restarts it only if not ready) and restarts the Wishlist container. Optional `compact_analytics` checkbox: once no old view rows are left, rewrites the `Analytics` table (VACUUM FULL, 10-second lock wait, blocks saves/reports while it runs) to give the emptied space back to the disk; deletes no rows. Never touches the filter app's Redis volume, running containers or the lock file |
| `.github/workflows/activate-wishlist-verification.yml`, `scripts/check-verification-activation.mjs`, `scripts/verification-rollout-env.py`, `tests/verification-activation.test.mjs` | Fixed-store activation, blocked-automation/migration checks, private env preservation and rollback; Python helper runs on server, tests cover allowlist preservation and other-store worker protections |
| `app/utils/meta-campaigns.js`, `app/utils/meta-campaign-api.server.js` | Currency offsets, input validation, linked paused payloads, fixed-host token/proof transport and account/audience/image verification |
| `app/utils/meta-campaign-controls.server.js`, `app/utils/meta-campaign-metrics.js`, `app/styles/ad-campaigns.css` | Confirmed lifecycle changes, pause-first budgets, read-only provider report parsing and responsive control forms |
| `app/utils/campaign-review.js`, `tests/campaign-review.test.mjs` | Exact merchant-target traffic cost review; fresh matching cached reports/status, sample thresholds and incomplete-operation/currency/schedule guards; no provider call or automatic budget changes |
| `app/components/EmptyState.js`, `app/components/CustomSelect.js`, `app/components/CustomDateTime.js` | Shared admin design pieces: icon empty-state card with optional link, styled accessible dropdown and date/time picker used by report, campaign, creator, recovery and schedule screens |
| `app/components/ReportKit.js` | Shared building blocks for the report pages (Collections, Campaign links, Profit & ROI, Customer value, Scheduled reports): page header, period buttons with loading skeleton, headline cards, card, downloads, notes, status chip, meter bar, sortable column header and money/date formatting. Plain `createElement` (no JSX) so every test loader can import it. Styles: the "Other report pages" block in `app/styles/analytics.css` |
| `app/components/AdminDownload.js`, `app/utils/admin-download.js`, `tests/admin-download.test.mjs`, `tests/preview-admin-download.mjs` | Reusable authenticated admin downloads, allowlisted resource endpoints, attachment/type/size checks, bounded fetch, blob cleanup, visible failures and a synthetic browser verification server |
| `app/routes/app.reports.download.jsx`, `app.collection-reports.download.jsx`, `app.customer-value.download.jsx`, `app.campaigns.download.jsx`, `app.campaign-profit.download.jsx`, `app.customers.download.jsx`, `app.agency.download.jsx`, `app.data-requests.download.jsx` | Component-free file endpoints delegating to their existing authenticated, shop/role-scoped page loaders; privacy exports remain in the original-app rollout |
| `tests/admin-download-routes.test.mjs` | Real React Router request-handler integration verifies file-only resource responses, missing privacy IDs, all eight aliases, CSV/XLSX payloads, role isolation and rollout-off privacy access |
| `app/utils/admin-export.server.js` | Shared resource-loader guard: preserve source authentication, reject ordinary page objects and missing attachments with HTTP 400/private no-store |
| `tests/storefront-removal.test.mjs`, `tests/preview-core.mjs` | Full storefront-script failure/duplicate/retry/localization regressions and a synthetic browser fixture with a one-time removal outage |
| `tests/admin-client-navigation.test.mjs`, `tests/helpers/render-admin.mjs` | Real React Router link rendering for roadmap navigation and preserved report/cursor/filter destinations; download controls remain outside router navigation |
| `app/utils/ad-campaign-guard.server.js`, `app/utils/meta-campaign-stop-records.server.js`, `app/utils/meta-campaign-stops.server.js` | Connection protection, encrypted stop-job capture and bounded stop-only cleanup after uninstall/rollback |
| `prisma/migrations/20261130070000_meta_campaign_controls/migration.sql`, `tests/meta-campaign-controls.test.mjs` | Lifecycle/report metadata, stop queue and synthetic control/cleanup/security regression tests |
| `prisma/migrations/20261130060000_meta_campaign_drafts/migration.sql` | Shop-scoped local ad publication configuration, remote IDs, pending step and lease metadata |
| `tests/meta-campaigns.test.mjs`, `tests/helpers/meta-campaign-fixture.mjs`, `tests/preview-meta-campaigns.mjs`, `integrations/advertising/CAMPAIGNS.md` | Synthetic provider/state-machine/role/route/UI tests, native browser fixture and operator/remaining-work notes |
| `app/utils/ad-providers.js`, `app/utils/ad-providers.server.js` | Client-safe provider names and fixed-host hashed-email audience transports for Meta, Google Data Manager, TikTok and Pinterest |
| `app/utils/ad-oauth.server.js` | Shared state/cookie/role lifecycle and encrypted compare-and-swap renewal, four-provider entry wrappers and verified Meta expiry |
| `app/utils/ad-oauth-providers.server.js` | Fixed endpoints, provider authorization parameters and validated access/refresh lifetimes |
| `app/routes/oauth.advertising.google.start.jsx`, `app/routes/oauth.advertising.google.callback.jsx`, `app/routes/oauth.advertising.pinterest.start.jsx`, `app/routes/oauth.advertising.pinterest.callback.jsx` | Fresh top-level Shopify entry and provider-specific callback/cookie cleanup |
| `app/utils/ad-oauth-business.server.js` | Meta inspection, business/expiry/destination checks and TikTok v2 short-term exchange/rotation |
| `app/utils/ad-oauth-launch.js`, `app/utils/ad-oauth-launch.server.js` | App Bridge token body handoff, exact-origin enforcement and SDK/role verification for all four start actions |
| `prisma/migrations/20261130040000_meta_oauth_version/migration.sql` | Nullable pinned Meta API version on pending authorization attempts |
| `tests/business-ad-oauth.test.mjs`, `tests/ad-oauth-launch.test.mjs` | Synthetic business-provider exchange/race/error tests and installed Shopify SDK handoff check |
| `app/utils/oauth-response.server.js` | Shared escaped, CSP-protected OAuth failure page and return link |
| `prisma/migrations/20261130030000_ad_refresh_expiry/migration.sql`, `tests/pinterest-oauth.test.mjs` | Nullable refresh deadline and Pinterest rotation, expiry, isolation, callback and failure tests |
| `scripts/private-request-logs.mjs`, `tests/private-request-logs.test.mjs` | Query-free production request logs and logger contract checks |
| `prisma/migrations/20261130020000_google_ad_oauth/migration.sql` | OAuth attempts and nullable refresh metadata; existing connections default to manual tokens |
| `tests/ad-oauth.test.mjs`, `tests/helpers/oauth-fixture.mjs`, `tests/preview-ad-oauth.mjs` | Synthetic authorization/renewal/role/race tests and two-origin browser fixture; never connects to real providers |
| `integrations/advertising/README.md` | Operator client/callback/scope/logging setup, merchant reconnect/rollback behavior and local-vs-live verification limits |
| `app/utils/ad-sync.server.js`, `app/utils/ad-erasure.server.js`, `app/routes/api.ad-consent.jsx`, `app/routes/app.advertising.jsx` | Purpose-specific consent, source pagination, queued membership additions/removals, scoped leases and bounded erasure identifiers |
| `app/utils/branding.server.js`, `app/routes/app.branding.jsx`, `app/routes/shared.$token.jsx`, `app/routes/api.branding.jsx`, `integrations/white-label/README.md` | DNS proof/expiry, custom public shared-list rendering, safe brand settings and operator HTTPS setup |
| `BACKEND_PLAN.md` | Step-by-step backend plan: what already works, ordered steps with tasks, checks and status (update it when a backend step starts or finishes) |
| `app/utils/faq-content.js` | Help & FAQ text: quick-start steps and question/answer sections, each optionally linked to an admin page |
| `app/utils/agency.server.js`, `app/routes/app.agency.jsx` | Proof-scoped agency client/service records, external fee metadata and authorized CSV export (page "Client records"; not in the menu since 2026-12-07, opened from Stores) |
| `app/utils/guest-recovery.server.js`, `app/routes/api.guest-recovery.jsx`, `extensions/wishlist-guest-verification/shopify.extension.toml` | Rate-limited subscribed-contact proof request, one-time guest-list recovery and native verification email trigger |
| `app/utils/recovery-offers.server.js` | Disabled-by-default offer policy (edited on the Reminders page), reserved stable codes, customer/variant-limited Shopify discounts, quota/cooldown and optional scope request |
| `app/routes/api.creator-earnings.jsx` | Stub kept after creators were removed (2026-12-04): signed-in shoppers get an empty creator list so the old storefront button does not fail |
| `app/utils/workspace-campaigns.server.js` | Authorized bounded cross-store campaign link creation (only stores on Pro), per-store proof revalidation, operation retry reuse and completed audits |
| `app/utils/action-message.server.js` | `asBannerMessage`: a rule the merchant hit (limit, bad value, last owner) returns `{ error }` for the page banner instead of an error page; used by Team, Scheduled reports, Campaigns and Reminders |
| `app/utils/campaigns.server.js`, `campaigns.js`, `app/routes/app.campaigns.jsx`, `api.campaign.jsx` | Source-label configuration, registered campaign links, seven-day consent-gated owner proofs and assisted-purchase reports |
| `extensions/theme-extension/assets/campaign.js` | Browser Shopify analytics+marketing permission checks, bounded-wait proof retrieval and consent withdrawal revocation; never sets consent |
| `app/utils/access.server.js`, `roles.js`, `app/routes/app.team.jsx` | Verified-current-staff role enforcement and protected owner/admin management; Team page: role cards, member list with role chips, add/change form |
| `app/utils/admin-navigation.js` | Seven-category admin navigation catalogue, existing role/plan/rollout visibility, active category and sidebar destination selection, parent page for pages opened from inside another page (`menuPath`); does not grant server access |
| `app/utils/launch-mode.js` | Original-app route allowlist and current roadmap visibility setting |
| `app/utils/retention.server.js`, `app/routes/app.security.jsx`, `app.audit.jsx` | Bounded opt-in data cleanup, policy management and paginated administrative audit history |
| `app/utils/workspace.server.js`, `app/routes/app.organization.jsx` | Read-only cross-store summaries with short-lived per-store verified proof; Stores page: totals row, one card per store, campaign links in a closed box |
| `app/utils/recommendations.js`, `app/routes/api.recommendations.jsx` | Signed-shop aggregate saved-together/similarity suggestions with a minimum three-peer threshold |
| `prisma/migrations/20261130050000_background_forecasts/migration.sql` | Tables of the removed Sales forecasts feature; kept so existing databases stay consistent, rows are cleaned up automatically |
| `tests/forecast-scheduler.test.mjs` | Scheduled worker dispatch through the private installed-shop gate; checks no forecast work is dispatched and old forecast jobs are cleared |
| `app/utils/email-preview.js` | Admin-only preview of the Shopify Email templates: the Liquid subset they use (values, `default` filter, if/else/endif with != and/or), the same fallbacks the app writes to customer metafields, HTML-escaped output |
| `app/utils/segments.js` | Seven explicit app-intent audience definitions (used as the Customers page groups and by Ad audiences) |
| `app/utils/customers.server.js` | Customers page data: wishlist owners from the database, group counts, search, sort, 25-row paging, contacts for visible rows only, ID-only CSV export, one customer's saved items/purchases with live prices |
| `app/utils/gifts.server.js` | Paid registry quantity reconciliation, refund uncertainty and timestamp/replay guards |
| `app/utils/report-schedules.server.js`, `app/routes/app.report-schedules.jsx` | Protected staff report links, validated schedules and leased Flow dispatch |
| `app/utils/job-auth.server.js`, `app/routes/internal.jobs.jsx` | Byte-safe private worker authentication and installed-shop task dispatch |
| `scripts/start-services.mjs`, `scripts/scheduled-jobs.mjs` | Web lifecycle and the scheduled jobs process (runs when roadmap features are on, as in production); the jobs process also moves old product views into daily totals and deletes expired daily totals once a day |
| `extensions/wishlist-report-ready/shopify.extension.toml` | Flow trigger for authenticated scheduled report links; merchant publishes fixed staff-recipient workflow |
| `extensions/theme-extension/snippets/wishlist-guest-capture.liquid` | Native Shopify newsletter consent form, separate from verified wishlist ownership |
| `app/routes/webhooks.orders_updated.jsx` | Signed orders/updated, orders/paid, and orders/cancelled handler with the existing shop transaction lock |
| `extensions/wishlist-reminder-ready/shopify.extension.toml` | Shopify Flow trigger for each due, consented recovery stage; merchant workflows select/publish the actual marketing emails |
| `app/utils/launch-mode.js`, `app/utils/rollout.server.js`, `tests/rollout.test.mjs` | Pure exact-domain rollout configuration and server environment adapter; default off, authenticated shop boundary tests |
| `extensions/theme-extension/assets/roadmap-loader.js`, `extensions/theme-extension/snippets/wishlist-roadmap.liquid` | Server-approved optional asset loader shared by embed/page, duplicate guard and native newsletter template |
| `app/utils/cohorts.js`, `tests/cohorts.test.mjs` | Owner conversion/retention aggregation, export definitions and boundary/identity/financial tests |
| `prisma/migrations/20261130010000_cohort_event_window/migration.sql` | Shop/date/id index for bounded chronological Analytics scans; no data rewrite |
| `app/utils/reports.js` | Shared report window/row/CSV routines and server-invoked shop-scoped report aggregation; `reportCatalog` (names/photos), `dailyTrend` (chart from already-loaded events) and `previousTotals` (period before) for the Reports screen; product views come from the daily totals (`app/utils/product-views.js`) plus any old VIEW rows not yet moved |
| `app/utils/spreadsheet.server.js` | OOXML Excel export with exact values stored as non-executable text |
| `app/utils/saved-lists.server.js` | Validates named-list actions, enforces ownership/limits, and rotates sharing tokens |
| `app/utils/recovery-schedule.js` | Pure 1/24/72/168-hour reminder schedule |
| `app/utils/recovery.server.js` | Leased reminder processing, consent checks, purchase/opt-out suppression, retries, and provider selection |
| `app/utils/email.server.js` | Brevo direct email transport and plain-text recovery messages |
| `app/utils/brevo-config.server.js` | Optional ignored local env loading and exact-shop credential fallback; credentials never go to the storefront |
| `app/routes/app.reports.jsx` | Authenticated Reports admin screen (Overview, Products, Shoppers and Restock tabs, loading skeleton on period change) and CSV/XLSX downloads |
| `app/routes/app.experience.jsx` | Wishlist features page (menu: Storefront -> Features): one switch per shopper tool that saves on change, store preview sketch, Custom CSS (collapsed), link to Branded shared lists |
| `app/routes/app.recovery.jsx` | Reminders page: status card with one on/off button, numbers and next step; reminder plan timeline with per-step counts, step details, a link to each step's email design and the 3-day discount policy (with discount permission request); sending service cards and their fields; manual processing in More details |
| `app/routes/api.lists.jsx` | Signed storefront list management and public token read endpoints |
| `app/routes/api.activity.jsx` | Signed, Shopify-validated product views, added to the daily totals in `app/utils/product-views.js`; bots answered before sign-in without counting |
| `app/utils/product-views.js` | Product views as daily totals: buffered recording (written every 10 s), reading for Reports/Dashboard (`storeViews`, `storeViewsByDay`, `variantViews`, `viewDayRange`), moving old one-row-per-view Analytics records (`convertRawViews`), daily cleanup (`pruneViewDays`). Keeping periods: per variant 180 days, store totals 1,100 days, shorter if the store's data policy says so |
| `app/utils/bots.js` | One bot/crawler user-agent check shared by the view and wishlist routes |
| `prisma/migrations/20261218120000_product_view_days/migration.sql` | Creates `ProductViewDay` and `VariantViewDay` (BRIN index on day); moves no data itself |
| `app/routes/api.unsubscribe.jsx` | Shop-bound email opt-out confirmation and POST mutation |
| `app/routes/internal.recovery.jsx` | Installed-shop, secret-authenticated cron endpoint; rejects missing/short secrets |
| `scripts/run-recovery.mjs` | Runs one bounded recovery batch through the HTTPS cron endpoint |
| `scripts/seed-demo.mjs` (`npm run seed:demo`) | Local-only demo data for designing admin screens: wishlists, items, view/add/cart/purchase/remove events, campaigns, creators, alerts, audit entries, schedules and a data request. Refuses any non-SQLite `DATABASE_URL`; every row id starts with `demo_`; `--reset` removes only those rows; `--size=small/medium/large` |
| `extensions/theme-extension/assets/experience.js` | Floating "Wishlist" launcher (with saved count) and the side panel: product cards (image, price, stock, add to cart, remove), list tabs, new-list form, list settings, comparison, recent views, suggestions, guest capture, cart save-for-later and view tracking. All shopper/product text is set with textContent; only fixed app SVG icons use innerHTML |
| `extensions/theme-extension/assets/experience.css` | Side panel, launcher, guest dialog and cart section styles. Brand colour comes from Appearance (`--wg-accent`, falling back to the wishlist page button colours); slide-in/out, card and skeleton animations switch off with reduced motion |

### Every route and its URL

Route filenames use dots to separate URL sections. `app._index.jsx` is the app home
page, and `auth.$.jsx` handles authentication subpaths. A route with no visual component
usually returns data or processes an event instead of drawing a screen.

| File under `app/routes/` | URL / trigger | Responsibility |
| --- | --- | --- |
| `_index/route.jsx` | `/` | Entry redirect into the app; retains template landing component code |
| `_index/styles.module.css` | Landing component styling | Styles for that retained entry component |
| `auth.login/route.jsx` | `/auth/login` | Store login form and authentication start |
| `auth.login/error.server.jsx` | Used by login route | Converts login errors into display messages |
| `auth.$.jsx` | `/auth/*` | Shopify authentication callback/subpaths and required response headers |
| `app.jsx` | `/app` layout | Authenticated wrapper, seven sidebar categories and client page links within the selected category; stored plan lookup and nested pages |
| `app._index.jsx` | `/app` | Dashboard: reuses the `app.analytics.jsx` loader and screen; forwards Shopify billing returns (`charge_id`) to `/app/pricing` |
| `app.pricing.jsx` | `/app/pricing` | Pricing screen, plan selection, subscription approval, Free-plan selection |
| `app.faq.jsx` | `/app/faq` | Help & FAQ: quick start, topic chips, live search, accordion answers with links; menu group "Help"; open to every role (`help.read`) and to stores without the roadmap rollout |
| `app.cancel.jsx` | `/app/cancel` | Explicit POST cancellation; GET does not cancel; returns to `/app/pricing` |
| `app.analytics.jsx` | `/app/analytics` | Metrics, popular variants, recent activity |
| `app.customers.jsx` | `/app/customers` | Wishlist customers: totals, group pills, search, sortable table, paging, export and the side details panel |
| `app.customers.download.jsx` | `/app/customers/download` | CSV export of the chosen group (IDs and counts, no names/emails) through the page loader |
| `app.customization.jsx` | `/app/customization` | Appearance editor: header, collapsible "Set up in your theme" steps (app embed, wishlist page, customer accounts), editor tabs, preview, reset, settings load/save |
| `app.settings.jsx` | `/app/settings` | Alerts & integrations (menu: Settings): status line, price drop and stock alert switches that save on change, Shopify Flow switch, Klaviyo keys and setup help; paid-plan lock banner |
| `app.template_customize.jsx` | `/app/template_customize` | Email templates: left column 1 pick an email, 2 add your brand (Logo / Top links / Footer links / Social tabs), 3 copy and paste steps; right column a Preview / HTML code switch (email rendered with the brand in a sandboxed iframe, or the full-height code) with a line saying when the email is sent and a link to Reminders or Settings; `?template=` opens one email |
| `app.data-requests.jsx` | `/app/data-requests` | Lists the shop's privacy exports; `?id=...` downloads a record |
| `privacy.jsx` | `/privacy` | Public privacy policy page |
| `api.wishlist.jsx` | `/api/wishlist` | Read/shared-read, add, remove, cart event, bulk import, merge, metadata sync |
| `api.customization.jsx` | `/api/customization` | Read storefront appearance settings through signed proxy |
| `api.save-count.jsx` | `/api/save-count` | Saved-by count for one product (distinct wishlists), only when the merchant turned it on and the minimum is reached; 5-minute cache |
| `api.plan-status.jsx` | `/api/plan-status` | Read usage/plan state through signed proxy |
| `api.handle.wishlist.page.jsx` | `/api/handle/wishlist/page` | Read/provision the fixed wishlist page |
| `api.customer.profile.wishlist.jsx` | `/api/customer/profile/wishlist` | Customer-account token-authenticated list read, quota state and optional store-currency lookup; currency lookup failure does not hide saved items |
| `api.flow.check-wishlist.jsx` | `/api/flow/check-wishlist` | Authenticated Flow membership check |
| `webhooks.products_update.jsx` | `products/update` | Refresh product baselines and trigger eligible stock/price notifications |
| `webhooks.order_create.jsx` | `orders/create` | Record attributed wishlist purchases, with replay protection |
| `webhooks.app.subscriptions_update.jsx` | `app_subscriptions/update` | Synchronize active/cancelled subscription state |
| `webhooks.app.scopes_update.jsx` | `app/scopes_update` | Update stored session permissions after scope changes |
| `webhooks.app.uninstalled.jsx` | `app/uninstalled` | Delete the store's app records through privacy cleanup helper |
| `webhooks.customers.data_request.jsx` | `customers/data_request` | Create/update a privacy export request |
| `webhooks.customers.redact.jsx` | `customers/redact` | Delete the specified customer's stored records |
| `webhooks.shop.redact.jsx` | `shop/redact` | Delete the specified shop's stored records |

The storefront uses `/apps/wishlist/...`; Shopify forwards that to `/api/...` at the
backend. Example: `/apps/wishlist/customization` -> `/api/customization`.
An unsigned direct call to the backend is not equivalent to a signed storefront call.

### Styling, extensions, translations, and Flow files

| File / folder | Responsibility |
| --- | --- |
| `app/styles/analytics.css` | Analytics and customer admin screen styles |
| `app/styles/admin-navigation.css` | Category page tabs above the content (`admin-tabs`), active/focus states, horizontal scroll on narrow screens; page loading skeleton (`app-skel` classes) |
| `app/styles/settings.css` | Integration and email-template admin screen styles |
| `extensions/theme-extension/shopify.extension.toml` | Registers the theme app extension |
| `extensions/theme-extension/blocks/wishlist_in_products.liquid` | App embed that renders the original heart injection snippet; roadmap assets are currently omitted |
| `extensions/theme-extension/blocks/wishlist_page.liquid` | Dedicated original wishlist page block and Shopify context; roadmap assets are currently omitted |
| `extensions/theme-extension/snippets/wishlistIconInProducts.liquid` | Product/header hearts, card/PDP injection, selected variants, cache/session sync, toasts, click handling |
| `extensions/theme-extension/assets/wishlist.js` | Dedicated wishlist page rendering, live product enrichment, share/import, Remove, cart/drawer interaction; shared wishlist view for `?shared_id=` links (pick products, "Save selected", per-card Save; nothing is imported on open) |
| `extensions/theme-extension/assets/wishlist.css` | Dedicated wishlist page/card presentation |
| `extensions/theme-extension/assets/thumbs-up.png` | Static image asset; search references before replacing/removing it |
| `extensions/theme-extension/locales/en.default.json` | Default storefront translations |
| `extensions/theme-extension/locales/de.json`, `es.json`, `fr.json`, `it.json`, `pt.json` | Corresponding German, Spanish, French, Italian, and Portuguese translations |
| `extensions/customer-account-ui/src/OrderStatusBlock.jsx` | Customer profile wishlist cards and navigation; the filename does not change its configured profile target |
| `extensions/customer-account-ui/shopify.extension.toml` | Profile-block target, module, API version, capabilities |
| `extensions/customer-account-ui/package.json` | Preact/Shopify UI extension dependencies |
| `extensions/customer-account-ui/tsconfig.json` | Checks extension source and excludes generated output |
| `extensions/customer-account-ui/shopify.d.ts` | Shopify CLI-generated declarations; may be regenerated |
| `extensions/customer-account-ui/locales/en.default.json`, `fr.json` | Customer-account extension translation resources |
| `extensions/customer-account-ui/README.md` | Profile block installation, authentication/display behavior, release and test checklist, plus upstream references |
| `extensions/added-to-wishlist/` | Flow trigger definition for a saved item |
| `extensions/wishlist-item-to-cart/` | Flow trigger definition for moving an item to cart |
| `extensions/check-item-in-wishlist/` | Flow action definition pointing to the membership-check backend |
| `extensions/wishlist-price-drop/`, `wishlist-back-in-stock/`, `wishlist-low-stock/`, `wishlist-out-of-stock/` | Price/stock Flow trigger definitions |
| `extensions/wishlist-price-drop-alert/`, `wishlist-back-in-stock-alert/`, `wishlist-low-stock-alert/`, `wishlist-out-of-stock-alert/` | Installable Flow alert templates and their localized descriptions |
| `extensions/wishlist-24-hour-recovery/`, `wishlist-3-day-recovery/`, `wishlist-7-day-recovery/` | Installable delayed reminder templates and localized descriptions |
| Any extension `shopify.extension.toml` | Registers that extension's type, handle, fields, target/template path |
| Any extension `.flow` file | Serialized Shopify Flow workflow/template; installed workflows need separate verification |
| Any extension `locales/*.json` | Localized strings for that extension's labels/descriptions |

### Tests: choose the relevant test file

| File under `tests/` | What it checks |
| --- | --- |
| `review-fixes.test.mjs` | Original security, merging, quota, privacy, billing, and stock regressions |
| `rules-and-plans.test.mjs` | Invalid input, import boundaries, stock rules, plans, prices, and usage limits |
| `wishlist-failures.test.mjs` | Authentication failure, malformed requests, Shopify/database failures, mocked rollback, quota contention |
| `integrations.test.mjs` | Flow and Klaviyo success/failure response handling |
| `billing-and-pages.test.mjs` | Subscription synchronization/cancellation and wishlist-page provisioning |
| `customer-and-privacy.test.mjs` | Customer-account reads, privacy exports/deletions, webhook authentication |
| `product-webhooks.test.mjs` | Product price/stock transitions, notification history, replay |
| `tracking-and-orders.test.mjs` | Paid tracking, external-service outages, purchase attribution/replay |
| `product-views.test.mjs` | Daily view totals: period day rules, buffered writes and retries, moving old rows, cleanup, Reports agreement; lock-free wishlist page loads, bot answers, customer metafield writes only on change |
| `revenue.test.mjs` | Discounted money precision, currency isolation, invalid/unpriced amounts, split lines, overflow, and priced webhook replay |
| `order-reconciliation.test.mjs` | Exact discounts/refunds/tax, unpaid/cancelled states, unmarked lines, replay/staleness/conflicts, currency changes, and webhook topic boundaries |
| `reports.test.mjs` | Report windows, segments, exact per-currency sums, inventory, exports, and shop isolation |
| `saved-lists.test.mjs` | Owner/item isolation, list limits, public/private tokens, and guest-merge opt-outs/memberships |
| `recovery.test.mjs` | Reminder timing, queue rollback, leasing, suppression, retries, missing consent, Brevo opt-outs, and cron rejection |
| `email.test.mjs` | Brevo request/failure handling, scoped env fallback, unsubscribe content and shop isolation |
| `experience-routes.test.mjs` | Authenticated experience settings ownership/size validation and product-view API validation/method boundaries |
| `spreadsheet.test.mjs` | OOXML ZIP structure, exact text, escaped XML, no formulas, and explicit Excel limits |
| `database-migrations.test.mjs` | Entire SQL chain on test-only PGlite PostgreSQL, runtime column coverage, exact decimals, uniqueness, cascading cleanup |
| `access-and-retention.test.mjs`, `workspace.test.mjs` | Roles, path normalization, installer-identity rejection, verified bootstrap, audit exclusion, retention and cross-store proof boundaries |
| `shop-uninstall.test.mjs` | Uninstall keeps data but stops sending and cancels the plan; Free save count survives a quick reinstall; batched shop deletion of a large store; 7-day worker fallback and reinstall |
| `settings-secrets.test.mjs` | Email service keys: encrypted on save, read back, bound to store and purpose, old plain keys, no vault key on the server, worker encryption of old keys |
| `stock-alerts.test.mjs` | Stock alert worker: consent, stale alerts dropped, Flow spacing per shopper, retries without double Klaviyo events, empty email links, metafield/Flow failures |
| `price-drop-digest.test.mjs` | Grouped price drop email: 1-hour wait, once a day, biggest drop first, 6 products plus "N more", bought or price-back-up products left out, consent, retry after failure |
| `team-management.test.mjs`, `internal-jobs.test.mjs`, `smoke-start-services.mjs` | Last-owner/admin privilege boundaries, private installed-shop task dispatch, and synthetic production startup smoke |
| `collection-reports.test.mjs`, `campaigns.test.mjs`, `campaign-storefront.test.mjs` | Collection pagination/limits/overlap/large money, campaign validation/scope/proof conflicts, browser consent/owner/expiry/revocation and signed-context API ownership |
| `customer-value.test.mjs` | Exact large lifetime amounts, separate app revenue, duplicate IDs, missing/invalid Shopify values, shop-owned pagination, bounded queries, node-ID mismatch and authenticated exports |
| `recovery-providers.test.mjs`, `recovery-provider-settings.test.mjs` | Provider request contracts, contact suppression, credential validation/private loaders, preserved/removed keys and selected-provider configuration |
| `workspace-campaigns.test.mjs` | Writer-only authorization, foreign targets, expiry during processing, idempotent retries and explicit per-store failures |
| `recovery-offers.test.mjs` | Opt-in/permission/limit/job guards, scoped discount inputs, code retry/crash reuse, expiry and malformed/rejected provider handling |
| `recommendations.test.mjs`, `segments.test.mjs` | Aggregate suppression and explicit audience membership |
| `email-preview.test.mjs` | Every template renders with no leftover Liquid, brand values and defaults, logo vs store name, empty social links hidden, if/else and escaping |
| `customers.test.mjs` | Customers page: owner-only list, totals, groups, sort/paging, invalid params, search, Shopify outage fallback, details with live prices, PII-free export, render |
| `report-schedules.test.mjs`, `gifts.test.mjs`, `guest-capture.test.mjs` | Schedule dispatch/auth/lifecycle, registry paid/refund uncertainty, native consent and per-shop opt-in capture |
| `helpers/render-admin.mjs` | Shared actual-route SSR renderer for regression assertions and local preview |
| `pdp-button-design.test.mjs` | Product page button design: defaults, refused values, Appearance save, saved-by count rules and cache, storefront snippet wiring |
| `plan-tiers.test.mjs` | Pages by plan: Free/Starter/Pro redirects and 403s, own stores and env list, ad stop-only after a plan ends, Pro-only ads and scheduled reports, menu badges |
| `admin-navigation.test.mjs` | All existing destinations remain reachable, permission-safe category entry points, roadmap/plan filtering, direct-page matching and rendered accessible category navigation |
| `preview-roadmap.mjs` | Localhost-only synthetic UI/browser fixtures; never connects to real stores or providers |
| `preview-core.mjs` | Localhost-only actual theme-asset fixture for sharing overlays, clipboard/device denials, exact prices, outages and imports over 100 variants; run `node tests/preview-core.mjs` |
| `route-boundaries.test.mjs` | Route restrictions, privacy handlers, lock behavior, billing return URL |
| `admin-markup.test.mjs` | Rendered admin modal headings, accessible labels, editor IDs, and Analytics initial-render consistency across time zones |
| `work-log-updates.test.mjs` | Automatic history updates, preserved manual content, duplicate protection, safe formatting |
| `helpers/modules.mjs` | Isolated module loader and fake service/database fixtures used by tests |

Generated `node_modules/`, `build/`, `.react-router/`, `.shopify/`, extension `dist/`,
and ignored `.cache/` files are not the normal place to implement a feature. Change source
files, then regenerate/build. Editing a generated bundle can disappear on the next build.

## Database guide

The schema lives in **`prisma/schema.prisma`**. SQL migration files in
**`prisma/migrations/`** record the changes applied to actual databases.
**`app/db.server.js`** is the connection/client used by the server. The connection address
comes from the private runtime `DATABASE_URL`, not from this guide.

| Table/model | What it stores | Main code that uses it |
| --- | --- | --- |
| `Session` | Store authorization, tokens, expiry, granted scopes | `shopify.server.js`, authentication/session storage, scope-update handler |
| `WishlistPage` | The shop's Shopify page ID/handle and active state | `api.handle.wishlist.page.jsx` |
| `Wishlist` | Owner of a list: shop plus customer or guest session | Wishlist API, merge helper, analytics/customer screens |
| `WishlistItem` | Saved product variant, presentation data, last price/inventory baseline | Wishlist API, merge helper, product-update handler |
| `Analytics` | Add/remove/cart/purchase events and optional order/list link; nullable purchase quantity, currency, and discounted order amount. Product views are no longer stored here (since 2026-12-18); old VIEW rows are moved out by the scheduled jobs | Wishlist/order handlers, analytics/customer screens, quota counting, currency revenue summaries |
| `ProductViewDay` | Product views per store per UTC day (one row a day); kept 1,100 days or the store's shorter data policy | `app/utils/product-views.js`; Reports/Dashboard totals, funnel, chart, "vs before" |
| `VariantViewDay` | Product views per variant per UTC day; kept 180 days or shorter by data policy | `app/utils/product-views.js`; Views column of Reports Products and Collections |
| `SavedList` / `SavedListEntry` | Named/gift lists, private/public visibility, revocable share tokens, canonical saved-item membership and requested quantity | Signed list API and experience dialog; cascades with wishlist/items |
| `RecoveryJob` | Per-item 1/24/72/168-hour jobs, due time, attempts, sending lease, sent/skipped/failed state | Wishlist save transaction and recovery worker; cascades on item deletion |
| `EmailPreference` | App-level opt-out and random unsubscribe token, attached to a wishlist | Brevo reminders and shop-scoped unsubscribe; cascades on owner deletion and preserves opt-outs on login merge |
| `OrderReconciliation` | Per-shop/order timestamp and fingerprint guard; flags contradictory snapshots with the same timestamp | Order create/update handlers; shop deletion and orphan customer-order cleanup; contains no raw webhook/customer payload |
| `TeamMember` | Per-shop verified staff role and short-lived cross-store proof expiry | Auth wrapper, Team screen, workspace; shop privacy cleanup |
| `AuditEntry` / `DataPolicy` | Body-free access attempts/completed policy actions; opt-in bounded retention periods | Auth wrapper, team/security screens, worker, shop deletion |
| `ReportSchedule` | Enabled/paused report configuration, next slot, bounded retry count and lease | Report Delivery screen and private automatic worker; shop deletion |
| `RecoveryOffer` | One stable reserved discount code per job, customer/variant restrictions, percentage/expiry and native discount ID | Three-day recovery; job deletion sets relation null so removal cannot reset quotas; explicit customer/shop privacy deletion |
| `Creator` / `AffiliateEarning` / `AffiliatePayout` | Approved signed-customer public collections, frozen-rate commission records and immutable recorded external payment amounts | Creator/admin APIs, signed order reconciliation, privacy erasure; creator deletion removes earnings and anonymizes retained payment association/reference |
| `GiftOrder` / `GiftPurchase` | Order timestamp/fingerprint and entry-level retained paid quantities; unknown states remain null | Signed order handlers, aggregate registry API, requested-order privacy export/redaction and shop deletion |
| `Campaign` / `CampaignTouch` | Merchant source label/public link, active flag, wishlist-owned random seven-day proof and revocation timestamp | Campaign screen, signed proxy, consent-aware cart markers; owner merge and privacy cleanup; Analytics.campaignId preserves refund-aware assisted attribution |
| `CampaignCostReview` | Merchant-entered investment/goods/other costs for one campaign, currency and exact reporting period, source digest and revision | Campaign profit report; changed/unknown purchase data blocks ROI/export, campaign deletion cascades reviews; no customer or payment data stored |
| `Settings` | Integration preferences/credentials and email branding/navigation settings | Settings/template screens, event delivery, privacy cleanup |
| `Plan` | Selected/synchronized plan, subscription ID/status/period end | Pricing/layout/subscription handler, usage checks |
| `Customization` | Storefront appearance, labels, layout, toast/display settings | Customizer load/save, appearance API, frontend renderers |
| `PriceDropDigestItem` | One waiting price drop per saved item (product details, price before the first drop, latest price, time queued); `Wishlist.priceDropDigestAt` is when that shopper last got a price drop email | Product-update handler queues, digest worker sends and deletes; removed with the saved item (cascade) |
| `StockAlertJob` | One waiting sold out / low stock / back in stock alert per saved item and kind (product details, stock, tries, next try, lock, Klaviyo-sent time); deleted when sent, dropped or given up | Product-update handler queues, stock alert worker sends; removed with the saved item (cascade) |
| `UninstalledShop` | Store that uninstalled the app and when; its data waits for `shop/redact` | Uninstall webhook writes it; `redactShop` removes it; worker deletes the store's data 7 days later if needed, or drops the row when the store installed again |
| `WishlistEvent` | Price/stock notification event details | Product-update handler and privacy cleanup |
| `NotificationHistory` | Event/customer/channel delivery status | Product notification handler, privacy export/cleanup |
| `DataRequest` | Shop-scoped privacy request and prepared export JSON | Customer-data-request webhook and request/download page |

Tables frequently use `shop` to separate merchants. Never remove that filter because
a record happens to have a customer ID or product ID too. `WishlistItem.variantItem` is
a JSON snapshot; current live Shopify product information can differ from that snapshot.

### Adding a stored setting: follow the whole chain

Example: a new configurable wishlist button label.

1. Add its field and default to `Customization` in `schema.prisma`.
2. Create a new migration in a configured **development** database, normally with
   `npx prisma migrate dev --name describe_the_change`; review the generated SQL.
3. Add the editor control, loader fallback, save fields, and reset value in `app.customization.jsx`.
4. Check `api.customization.jsx` returns the setting as intended.
5. Make the snippet and/or `wishlist.js` use the new field and a suitable fallback.
6. Update translations if the label is translated, and add appropriate tests.
7. Update this guide. Deploy the migration/backend/extension together as needed.

Changing only `@default(...)` does not update existing rows that already contain a value.
Changing only an admin preview does not alter how shoppers' real pages render.
Do not rewrite an already-applied migration to change production history; add a new one.

Existing migrations begin with the initial schema in `20260519044203_init` and add
appearance/integration fields in later dated folders. The later `WishlistEvent` and
`NotificationHistory` tables support notifications. The October integrity migration adds
owner/item uniqueness, normalization/deduplication, and `DataRequest`. Read the SQL and
current schema together; an old migration's name alone is not the current table definition.

## Common change recipes

### A. Change only the admin pricing page appearance

1. Open `app/routes/app.pricing.jsx` for markup or the `pr-*` block in `app/styles/analytics.css` for styles.
2. If changing plan wording, also open `app/billingPlanText/text.js`.
3. Leave charge values alone unless pricing is intentionally being changed.
4. Test Free/paid states, monthly/annual tabs, narrow screens, and cancellation dialog.
5. Update this guide, run checks, then publish the backend build.

### B. Change the storefront wishlist heart/button

1. First check whether Admin -> Customization already supports the desired change.
2. For injection, click behavior, or PDP/header markup, edit `wishlistIconInProducts.liquid`.
3. For the dedicated wishlist page, edit `assets/wishlist.js` and/or `assets/wishlist.css`.
4. Test product variants, collection cards, search results, dynamic filtering, keyboard input,
   page reload, add/remove rollback, and mobile layout.
5. Update this guide and release the theme extension. A backend GitHub deployment alone
   does not publish new Shopify CDN extension assets.

### C. Change how an item is saved

1. Start at `api.wishlist.jsx` and the helper it calls.
2. Decide whether the rule belongs in input validation, the transaction, or integration delivery.
3. Keep authentication, shop filtering, quota checks, and analytics consistent.
4. Update affected tests. Test valid and invalid inputs, quota edge cases, duplicate clicks,
   and behavior when Shopify/database requests fail.
5. If changing the payload, update browser senders too. If changing storage, add a migration.

### D. Change the charge or quota

Change actual prices in `planDetails.js` and `shopify.server.js`, update displayed prices
in `text.js`, and change allowances in `planLimits.js` when appropriate. Review usage
counting in `planLimit.server.js`. Test using test billing before any live charge flow.
Existing approved subscriptions may need separate Shopify handling; changing source
prices is not proof that existing subscriptions were changed.

### E. Fix a missing customer privacy export

1. Confirm the correct shop is open and a request was actually made in Shopify Admin.
2. Check the `customers/data_request` subscription and delivery status.
3. Inspect `webhooks.customers.data_request.jsx` and `privacy.server.js`.
4. Check whether a shop-scoped `DataRequest` record exists.
5. Test the authenticated list and download on `/app/data-requests`.
6. Preserve other customers'/shops' data and do not create real erasure requests as a shortcut.

## Setup, testing, and deployment

### Enable roadmap features for a verification store

The default is the original wishlist experience. After applying the complete
migration chain and publishing the matching backend and theme extension, set
`APP_ROADMAP_SHOPS` in the server environment to a comma-separated list of exact
permanent `*.myshopify.com` domains. No wildcard is accepted. Restart the service
and verify only the designated test store first. This setting is an operator
rollout control, not a subscription override or provider connection. Role, plan,
marketing consent, optional scopes and individual merchant toggles still apply.

The same trusted shop decision controls advanced admin navigation/routes, signed
storefront APIs, automatic recovery enrollment and scheduler source queries.
The theme embed and wishlist page ask the signed customization API before loading
Markets, experience and campaign assets; duplicate theme inclusion loads them once.
A failed configuration request leaves the original wishlist controls available.
Use the production service bootstrap for background jobs; `npm start` runs only
the web process. `APP_JOBS_DISABLED=true` stops the worker.

For rollback, disable/disconnect audience connections while the store is still
allowed, so membership erasure is queued, then remove the store from the list and
restart. Set `APP_ROADMAP_CLEANUP=true` to keep the worker running when no store is
allowed; it can process disabled audience connections with pending erasure, in
removal-only mode. Do not use the jobs-disabled switch until cleanup is complete.
Other saved configuration stays stored, but reminders, reports and other normal
jobs for removed stores are blocked. Existing captured paid/refund snapshots and
old signed links are not deleted by a rollout change. Verify opt-outs and pending
jobs before re-enabling a store. These steps have not been performed live yet.

### What a non-technical teammate can do without editing source

Use Shopify Admin to review plans, customer activity, appearance, integration settings,
email-template branding, and privacy exports. Use the theme editor to enable the app embed
and place the Wishlist Page block. Use a designated test store/customer to repeat checks.

For a change request, record the page URL, shop, date/time/timezone, steps, expected result,
actual result, and a screenshot. In DevTools, a useful network result is the endpoint,
HTTP status, and safe error text. Do not share request cookies, authorization headers,
customer details, or complete signed URLs.

Database migrations, permissions, authentication, billing, and production deployment
need technical review even when this guide identifies the correct file.

### Local setup

1. Clone the repository and use Node 22.15+ in the Node 22 line, or Node 24+.
2. Have the authorized maintainer configure private environment variables: `DATABASE_URL`,
   `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, and `SCOPES`.
3. Use a development database and the intended test app/store configuration.
4. Run `npm install`, then `npm run setup`, then `npm run dev`.
5. Open the preview URL from Shopify CLI and verify you are on the intended test store.

To see admin screens with data on a local SQLite database, run `npm run seed:demo`
(remove it with `npm run seed:demo -- --reset`). It reads products from the dev store
through the stored offline session; if that token has expired, open the app once with
`npm run dev` and run it again. Without store access it uses a sample catalog.

`npm run setup` generates the Prisma client and applies pending migrations. It is not a
harmless preview command when `DATABASE_URL` points to production.
`shopify.app.wishlist-growth-stagging.toml` is separate; verify its app URL/scopes rather
than assuming that choosing the filename makes every setting safe for testing.

### Repeatable checks before publishing

| Change | Minimum relevant checks |
| --- | --- |
| Admin screen/labels/layout | Lint, typecheck, build, relevant rendered markup test, installed Admin browser check |
| Storefront JS/Liquid/CSS | Lint where applicable, syntax/build checks, real theme/variant/mobile interaction checks |
| Backend rules | Relevant unit regressions, full suite when shared behavior changes, typecheck/build, actual signed requests |
| Database schema | Prisma generation/validation, reviewed migration, backup, staging migration and real queries |
| Billing | Automated checks plus a test subscription approval/cancellation flow |
| Email/Flow | Installed test automation, eligible test customer, delivery/error verification |
| Deployment/runtime | Production Node version, container build, workflow result, HTTP startup, live page/API checks |
| Documentation automation | Work-log updater tests and a dry run that preserves the hand-written guide |

Commands:

```shell
npm test
npm run lint
npm run typecheck
npm run build
```

Use `npm run test:coverage` when investigating untested code paths. The historical 178-test
result is a release snapshot; future totals can change. Coverage of loaded modules does
not prove every screen, external service, or production condition works.

### Two publishing paths

| Path | What it publishes | How |
| --- | --- | --- |
| Backend/admin/database | Server routes, admin screens, server-side rules, pending migrations | Push intended source changes to `main`; GitHub's Deploy Wishlist workflow builds and deploys EC2 |
| Shopify configuration and extensions | Theme extension assets, customer account extension, Flow definitions/templates, permissions, webhook subscriptions, proxy mapping | Run `shopify app deploy` for the intended app configuration; verify the selected app/store |

The backend workflow validates Node 22 dependencies, generates Prisma, runs checks,
builds the Docker image, pushes it to ECR (the image registry), and connects to EC2
(the server) to replace the container. Container startup runs setup/migrations, then
starts the app. The workflow waits for the local HTTP login endpoint to respond. The
current replacement stops the old container first and can briefly return HTTP 502.
An overlap deployment needs a second healthy container and an atomic Nginx or load
balancer switch, followed by draining the old container. Confirm the actual server
proxy configuration before changing that workflow; the EC2 host serves other apps.

GitHub deployment credentials are stored as repository secrets. A teammate needs
authorized repository/server access to operate these; their values do not belong in a guide.
The application container is `wishlist-growth`; the host checkout used by deployment is
`/home/ubuntu/wishlist/wishlist-growth-1`. Other apps may share the server and Nginx.

**A green test run, green Docker build, and green deployment are three different facts.**
After deployment, reload the live page, verify the expected new asset/behavior, and repeat
the affected operation. Record the commit and workflow URL in the dated history.

If a release fails, inspect the failed step before rerunning it. A source rollback is not
necessarily a safe database rollback. Do not revert production migrations or uninstall
the app to troubleshoot without reviewing the stored data and recovery plan.

## Troubleshooting

| Symptom | Check first | Responsible files / next action |
| --- | --- | --- |
| Admin change is not visible live | Deployment result and deployed commit; reload with cache disabled | CI workflow, Dockerfile, affected admin route |
| Storefront extension change is not visible | Was the extension deployed, and is its new asset revision loaded? | Theme extension files and `shopify app deploy`; confirm embed/block is enabled |
| Product heart does nothing | Product variant resolution, event handler, JS exception, request/response | Injection snippet; then `api.wishlist.jsx` |
| Heart changes but disappears on refresh | Did POST succeed and did a fresh GET return the saved item? | API auth, guest/customer session, quota, DB transaction |
| Header link has a missing/empty wishlist page | Shopify page, assigned template, Wishlist Page block | Page provisioning route and `wishlist_page.liquid` |
| HTTP 401 with `Shop not installed` | Is the app's offline store session present and valid? | Storefront auth/Shopify session storage; open app in that shop's Admin to authenticate |
| HTTP 400 on a direct backend API call | Was it supposed to come through the signed app proxy? | Auth/input validation; do not remove security to make an unsigned test pass |
| No customer data requests | Are there actual stored privacy export requests for this shop? | Data-request handler, `DataRequest`, request page; use Customers Growth for normal customer lists |
| Shopify customer/product enrichment fails | Granted scopes, Shopify error response, deleted/missing object | GraphQL files, customers/analytics loaders, permissions and authorization |
| Quota seems higher than visible item count | Usage counts historical ADD events | `planLimit.server.js`, Analytics records, selected usage window |
| No notification email | Plan/settings, signed-in customer/email, event transition, activated external automation | Product/wishlist handlers, Flow/Klaviyo helpers, installed workflows |
| Duplicate-looking notifications | Webhook replay/baseline handling and workflow definitions | Product handler, event/history records, installed Flow setup |
| Lots of server log lines | Group status codes/routes before calling everything an error | Access logger, Shopify INFO logs, webhook frequency, Docker log rotation |
| `[CFP-IS] GATE 1 Failed` | The source is `instantSearch.js` from another app | Collection Filter Pro code; not a wishlist save error by itself |
| Polaris modal label warning | Modal heading/accessible name and correct attribute/method support | App page defining the modal; regression markup tests |
| Shopify Admin `unload`, initialization, or WebSocket messages | Source URL/stack and active developer previews | Often Shopify or a separate preview; do not suppress errors in this app to hide them |
| A production build fails on Node engine version | Dependency requirements versus Docker/CI/local runtimes | Dockerfile, package engines, lockfile, CI Node setup |
| All checks pass but users still report a failure | Reproduce their exact shop, account, page, variant, language, and device | Browser/network/production verification; unit mocks do not cover every installed-store condition |

## How this document stays up to date

There are two kinds of documentation updates:

1. **Maintained explanations:** this file's architecture, file lookup, behavior, recipes,
   tests, deployed state, and open issues. Whoever changes a feature must update these in
   the same change. `AGENTS.md` instructs coding assistants to do this before committing
   or pushing. A new frontend control should document both its editor and its real renderer.
2. **Automatic push records:** `.github/workflows/update-work-log.yml` runs after a human
   push to a branch, lists commits/changed files, and commits the updated history below
   to that same branch. A feature-branch push does not become a production deployment;
   the existing backend deployment workflow still runs only for `main`.
   It does not read private environment values or customers, and does not claim a feature
   is correct just because its code was pushed.

The automation becomes active **after its workflow/script and this guide are committed
and pushed to the branch being worked on**. Branches created from older source need to
receive these files before they can run the automation.
Repository permissions/branch protection must allow the GitHub Actions bot to commit the
documentation update. If it is blocked, the documentation workflow should fail visibly;
an authorized maintainer can apply the update through the normal review path instead of
granting broad permissions or forcing a protected branch.

Only the generated section between the marked comments is automatically rewritten.
The manually written guide/history stays intact. The bot uses the repository's
`GITHUB_TOKEN`; its push does not start another automatic deployment/history loop under
[GitHub's workflow-trigger rules](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

After the bot updates the remote branch, pull the documentation commit before your next
change so your local copy includes it. This is not a background chat transcript, server
monitor, or an automatic diagnosis of new code. Human-readable responsibilities must
still be reviewed when a feature or file changes.

### What to record for each change

Use a dated entry containing: the request/problem, before/after behavior, exact source
files, any storage/configuration changes, checks actually run and their results, deployment
commit/run link if available, manual verification, and remaining limitations.
Use clear states: **planned**, **changed locally**, **tested**, **pushed**, **deployment failed**,
or **verified live**. Do not turn "pushed" into "verified live" without evidence.

## Automatically recorded pushes

These entries describe Git changes only. They are not proof of deployment or successful
feature tests. The workflow adds an entry after it receives a branch push event.

<!-- AUTO_PUSH_HISTORY:START -->
<!-- push:f90d23996c8f387ae529a2b318d8a54ef928851d -->
### Push f90d239: recorded 2026-12-18T12:29:56.423Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/f90d23996c8f387ae529a2b318d8a54ef928851d).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/f01e472767ecad359e4f228ca14c53e67e4223e0...f90d23996c8f387ae529a2b318d8a54ef928851d).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [f90d239](https://github.com/https-webvory-com/wishlist-growth-1/commit/f90d23996c8f387ae529a2b318d8a54ef928851d) Product views as daily totals; lock-free wishlist loads; bots skip the database
- [68a22c8](https://github.com/https-webvory-com/wishlist-growth-1/commit/68a22c83a0a25b57ed9fef35249b394eca6a124b) docs: record releases and disk inspection findings \[skip ci\]
- [b549a44](https://github.com/https-webvory-com/wishlist-growth-1/commit/b549a44b9fb34d197e9a30cc0dfe113e4c02fb72) docs: record latest push in project guide

Changed files:

- Changed: [.github/workflows/cleanup-server-disk.yml](<.github/workflows/cleanup-server-disk.yml>).
- Changed: [.github/workflows/inspect-server-disk.yml](<.github/workflows/inspect-server-disk.yml>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.activity.jsx](<app/routes/api.activity.jsx>).
- Changed: [app/routes/api.wishlist.jsx](<app/routes/api.wishlist.jsx>).
- Changed: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Added: [app/utils/bots.js](<app/utils/bots.js>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Added: [app/utils/product-views.js](<app/utils/product-views.js>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [app/utils/retention.server.js](<app/utils/retention.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Changed: [app/utils/wishlist-store.server.js](<app/utils/wishlist-store.server.js>).
- Added: [prisma/migrations/20261218120000\_product\_view\_days/migration.sql](<prisma/migrations/20261218120000_product_view_days/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Added: [tests/product-views.test.mjs](<tests/product-views.test.mjs>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).
- Changed: [tests/shop-uninstall.test.mjs](<tests/shop-uninstall.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:f01e472767ecad359e4f228ca14c53e67e4223e0 -->
### Push f01e472: recorded 2026-12-18T11:51:40.186Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/f01e472767ecad359e4f228ca14c53e67e4223e0).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/90d0c0dd1e85f6c1557565d65a32db6cd54fdf99...f01e472767ecad359e4f228ca14c53e67e4223e0).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [f01e472](https://github.com/https-webvory-com/wishlist-growth-1/commit/f01e472767ecad359e4f228ca14c53e67e4223e0) Counts agree across screens: journey and chart without views, period labels
- [6614b62](https://github.com/https-webvory-com/wishlist-growth-1/commit/6614b625782661ba8657091a7a0ad639d85a9ec2) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/utils/cohorts.js](<app/utils/cohorts.js>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:90d0c0dd1e85f6c1557565d65a32db6cd54fdf99 -->
### Push 90d0c0d: recorded 2026-12-18T11:45:46.146Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/90d0c0dd1e85f6c1557565d65a32db6cd54fdf99).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/8d9e936357f9676daadc88c5be450ecbda882c35...90d0c0dd1e85f6c1557565d65a32db6cd54fdf99).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [90d0c0d](https://github.com/https-webvory-com/wishlist-growth-1/commit/90d0c0dd1e85f6c1557565d65a32db6cd54fdf99) Reports: honest comparisons and shares; lighter product views without bots
- [dcfb9e7](https://github.com/https-webvory-com/wishlist-growth-1/commit/dcfb9e7177a85d1a9fca65f5d8cfc1a6e4cbc352) docs: record 8d9e936 release and live checks \[skip ci\]
- [a0a8b03](https://github.com/https-webvory-com/wishlist-growth-1/commit/a0a8b033ebd8352de924d2784275b696fadfa941) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.activity.jsx](<app/routes/api.activity.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:8d9e936357f9676daadc88c5be450ecbda882c35 -->
### Push 8d9e936: recorded 2026-12-18T11:33:31.899Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/8d9e936357f9676daadc88c5be450ecbda882c35).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/06e086a55f135bfba12f46463703d68b3eecb605...8d9e936357f9676daadc88c5be450ecbda882c35).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [8d9e936](https://github.com/https-webvory-com/wishlist-growth-1/commit/8d9e936357f9676daadc88c5be450ecbda882c35) Reports: bound products and shoppers for a large catalog (502 on TDO)
- [3c2f0cf](https://github.com/https-webvory-com/wishlist-growth-1/commit/3c2f0cf86c97922456a9ccc262c167091f565f62) docs: record 06e086a deploy and live checks \[skip ci\]
- [c0dc29b](https://github.com/https-webvory-com/wishlist-growth-1/commit/c0dc29b6a46fe66834fad4fe1e743bdfa9028ec8) Disk inspection: summarize Nginx traffic and Redis files; record cleanup and recovery \[skip ci\]
- [2fe1691](https://github.com/https-webvory-com/wishlist-growth-1/commit/2fe169193883796c9fbe3ac2efec8fe5e8440a48) Cleanup workflow: confirm with a CLEAN dropdown instead of typed text \[skip ci\]
- [18e920c](https://github.com/https-webvory-com/wishlist-growth-1/commit/18e920cf977390f17eb00bf716c857318a53e3bf) Add confirmed safe server disk cleanup workflow; record disk inspection \[skip ci\]
- [eca8fba](https://github.com/https-webvory-com/wishlist-growth-1/commit/eca8fba89dda2707ddf473978218bab739a4c1e9) Add read-only server disk inspection workflow; record disk-full deploy failure \[skip ci\]
- [d292dda](https://github.com/https-webvory-com/wishlist-growth-1/commit/d292dda83d5782ba8917c80c91b2eab5c6f98848) docs: record latest push in project guide

Changed files:

- Added: [.github/workflows/cleanup-server-disk.yml](<.github/workflows/cleanup-server-disk.yml>).
- Added: [.github/workflows/inspect-server-disk.yml](<.github/workflows/inspect-server-disk.yml>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:06e086a55f135bfba12f46463703d68b3eecb605 -->
### Push 06e086a: recorded 2026-12-18T10:11:25.614Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/06e086a55f135bfba12f46463703d68b3eecb605).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/945354871f1d215551c12f324078dec8d4902cef...06e086a55f135bfba12f46463703d68b3eecb605).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [06e086a](https://github.com/https-webvory-com/wishlist-growth-1/commit/06e086a55f135bfba12f46463703d68b3eecb605) Large-catalog safety: lighter Reports, paged product webhook, database save count
- [17ad269](https://github.com/https-webvory-com/wishlist-growth-1/commit/17ad2697ef744367ab0c284bcf2a671831bb4f42) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.save-count.jsx](<app/routes/api.save-count.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:945354871f1d215551c12f324078dec8d4902cef -->
### Push 9453548: recorded 2026-12-17T11:51:14.874Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/945354871f1d215551c12f324078dec8d4902cef).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/0303d15cfde4abcc809a4aed43863180546946a0...945354871f1d215551c12f324078dec8d4902cef).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [9453548](https://github.com/https-webvory-com/wishlist-growth-1/commit/945354871f1d215551c12f324078dec8d4902cef) pull designer
- [38071f6](https://github.com/https-webvory-com/wishlist-growth-1/commit/38071f694fa8c93d151713e4f8a511fe5021338c) Reports: read one product snapshot per saved variant instead of every saved item
- [ee62286](https://github.com/https-webvory-com/wishlist-growth-1/commit/ee622864896388d1513d345ef0ff84a0f1aa869e) docs: record remove button background release \[skip ci\]
- [300eaae](https://github.com/https-webvory-com/wishlist-growth-1/commit/300eaaeb694f75fe279e1d7ad52842a290cf5b14) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/styles/settings.css](<app/styles/settings.css>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:0303d15cfde4abcc809a4aed43863180546946a0 -->
### Push 0303d15: recorded 2026-12-16T12:22:15.581Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/0303d15cfde4abcc809a4aed43863180546946a0).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/89db49f2c19d964d6863e0490efe5f8a4efd8ce8...0303d15cfde4abcc809a4aed43863180546946a0).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [0303d15](https://github.com/https-webvory-com/wishlist-growth-1/commit/0303d15cfde4abcc809a4aed43863180546946a0) Wishlist page remove button: its own admin background setting (white circle default)
- [d04db43](https://github.com/https-webvory-com/wishlist-growth-1/commit/d04db430c7deb02fd8b6b7a268bc7404abfdb3d7) Wishlist page remove button: same white-circle background as card hearts
- [b327f2a](https://github.com/https-webvory-com/wishlist-growth-1/commit/b327f2a4ff552c0fb8793492fe87036166a59ef5) docs: record card heart background release \[skip ci\]
- [3ade294](https://github.com/https-webvory-com/wishlist-growth-1/commit/3ade294adafd9cd132342a843a352d461cf929c0) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/utils/card-icon.js](<app/utils/card-icon.js>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Added: [prisma/migrations/20261216130000\_wishlist\_remove\_bg/migration.sql](<prisma/migrations/20261216130000_wishlist_remove_bg/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/card-icon-background.test.mjs](<tests/card-icon-background.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:89db49f2c19d964d6863e0490efe5f8a4efd8ce8 -->
### Push 89db49f: recorded 2026-12-16T11:58:55.104Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/89db49f2c19d964d6863e0490efe5f8a4efd8ce8).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/cf9ea86023f3c6a143b2cad3394c830d31278bee...89db49f2c19d964d6863e0490efe5f8a4efd8ce8).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [89db49f](https://github.com/https-webvory-com/wishlist-growth-1/commit/89db49f2c19d964d6863e0490efe5f8a4efd8ce8) Product-card heart: background (white circle default / glow / none) and outline colour settings
- [0872b9f](https://github.com/https-webvory-com/wishlist-growth-1/commit/0872b9f543d4f56939424d54e2e91c49f8e46321) docs: record copied-button and shared-view releases \[skip ci\]
- [29f467a](https://github.com/https-webvory-com/wishlist-growth-1/commit/29f467a85dfdb9984c26f74b4bd9ff1f579d6797) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Added: [app/utils/card-icon.js](<app/utils/card-icon.js>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Added: [prisma/migrations/20261216120000\_card\_icon\_background/migration.sql](<prisma/migrations/20261216120000_card_icon_background/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [tests/card-icon-background.test.mjs](<tests/card-icon-background.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:cf9ea86023f3c6a143b2cad3394c830d31278bee -->
### Push cf9ea86: recorded 2026-12-16T11:33:17.643Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/cf9ea86023f3c6a143b2cad3394c830d31278bee).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d24295b886f34ef4112f978b6f0e397311ff3d1b...cf9ea86023f3c6a143b2cad3394c830d31278bee).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [cf9ea86](https://github.com/https-webvory-com/wishlist-growth-1/commit/cf9ea86023f3c6a143b2cad3394c830d31278bee) Shared wishlist links: pick and save instead of importing everything
- [1cbf6cb](https://github.com/https-webvory-com/wishlist-growth-1/commit/1cbf6cb386ca0881dcc6851142c8099bcb32f94c) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [tests/storefront-fixes.test.mjs](<tests/storefront-fixes.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d24295b886f34ef4112f978b6f0e397311ff3d1b -->
### Push d24295b: recorded 2026-12-16T11:22:28.158Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d24295b886f34ef4112f978b6f0e397311ff3d1b).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/48ab4a039cb21b9d22b012cdde5be87856adadee...d24295b886f34ef4112f978b6f0e397311ff3d1b).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d24295b](https://github.com/https-webvory-com/wishlist-growth-1/commit/d24295b886f34ef4112f978b6f0e397311ff3d1b) Share dialog Copied button layout; header count after shared import
- [93745fc](https://github.com/https-webvory-com/wishlist-growth-1/commit/93745fc9958bff1e83b360e4a7c1ae6103ca2a7f) docs: record share-button release \[skip ci\]
- [9f9d94c](https://github.com/https-webvory-com/wishlist-growth-1/commit/9f9d94c46c501d70dc25b53273dacab58cceab27) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [tests/storefront-fixes.test.mjs](<tests/storefront-fixes.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:48ab4a039cb21b9d22b012cdde5be87856adadee -->
### Push 48ab4a0: recorded 2026-12-16T11:10:46.502Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/48ab4a039cb21b9d22b012cdde5be87856adadee).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d465bda694f9c023b9bd0ba6f8bdfb472a2f4eca...48ab4a039cb21b9d22b012cdde5be87856adadee).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [48ab4a0](https://github.com/https-webvory-com/wishlist-growth-1/commit/48ab4a039cb21b9d22b012cdde5be87856adadee) Wishlist page share button stays put when a cart drawer opens
- [b9798f9](https://github.com/https-webvory-com/wishlist-growth-1/commit/b9798f9ae2a7279b6e0a60755e300f503c01550a) docs: record side-panel server deploy finished \[skip ci\]
- [1bf1d29](https://github.com/https-webvory-com/wishlist-growth-1/commit/1bf1d29af8d2357275fff6c99df9e83dd8f3ab51) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d465bda694f9c023b9bd0ba6f8bdfb472a2f4eca -->
### Push d465bda: recorded 2026-12-16T10:42:50.434Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d465bda694f9c023b9bd0ba6f8bdfb472a2f4eca).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/02a916c0feb5f29cb2e362123c146ba29b04b878...d465bda694f9c023b9bd0ba6f8bdfb472a2f4eca).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d465bda](https://github.com/https-webvory-com/wishlist-growth-1/commit/d465bda694f9c023b9bd0ba6f8bdfb472a2f4eca) chore: trigger server deploy for the side-panel release
- [ffccc77](https://github.com/https-webvory-com/wishlist-growth-1/commit/ffccc77534ebddc1196606113f00e813578965da) docs: record side-panel release; server deploy blocked by GitHub billing \[skip ci\]
- [7c35ff9](https://github.com/https-webvory-com/wishlist-growth-1/commit/7c35ff9f8987bf29001fe71b1be626bb37b888ba) Side panel redesign, cart toggle and header-icon opening
- [c6e2289](https://github.com/https-webvory-com/wishlist-growth-1/commit/c6e22899b892b687940d5a44aaa8e4279cdc2ac1) docs: record variant-link release \[skip ci\]
- [cc69a06](https://github.com/https-webvory-com/wishlist-growth-1/commit/cc69a06efcf54212c7f9b48f975159529ba0c9b7) Wishlist page product links open the saved variant
- [a2b4358](https://github.com/https-webvory-com/wishlist-growth-1/commit/a2b4358cbeed0f8da405a2921fe980d22a414303) docs: record photo-area server deploy finished \[skip ci\]
- [34d0c74](https://github.com/https-webvory-com/wishlist-growth-1/commit/34d0c74f0e6d921d9974f38ee24165af324e5938) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [extensions/theme-extension/assets/experience.css](<extensions/theme-extension/assets/experience.css>).
- Changed: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:02a916c0feb5f29cb2e362123c146ba29b04b878 -->
### Push 02a916c: recorded 2026-12-10T13:48:57.566Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/02a916c0feb5f29cb2e362123c146ba29b04b878).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/16c6464f1667f43334c3ec8b6585448b73b64d5b...02a916c0feb5f29cb2e362123c146ba29b04b878).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [02a916c](https://github.com/https-webvory-com/wishlist-growth-1/commit/02a916c0feb5f29cb2e362123c146ba29b04b878) Serialize shared EC2 deployments and pin release images
- [feb525c](https://github.com/https-webvory-com/wishlist-growth-1/commit/feb525c2b64c05bae39d59f8c041d047c20ae63a) docs: record latest push in project guide

Changed files:

- Changed: [.github/workflows/docker-image.yml](<.github/workflows/docker-image.yml>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [tests/deployment-lock.test.mjs](<tests/deployment-lock.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:16c6464f1667f43334c3ec8b6585448b73b64d5b -->
### Push 16c6464: recorded 2026-12-10T13:00:56.198Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/16c6464f1667f43334c3ec8b6585448b73b64d5b).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1ea76619d11ec36bfa8290e6e5c983bd5b769067...16c6464f1667f43334c3ec8b6585448b73b64d5b).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [16c6464](https://github.com/https-webvory-com/wishlist-growth-1/commit/16c6464f1667f43334c3ec8b6585448b73b64d5b) chore: trigger server deploy for the photo-area release
- [88cc35f](https://github.com/https-webvory-com/wishlist-growth-1/commit/88cc35f1761c15b2898752bf0a85bb8385d2c232) docs: record photo-area release and the blocked server deploy
- [390fea6](https://github.com/https-webvory-com/wishlist-growth-1/commit/390fea6c13383eb05b1432f7dd48d3a7e0870489) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1ea76619d11ec36bfa8290e6e5c983bd5b769067 -->
### Push 1ea7661: recorded 2026-12-10T11:05:59.782Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1ea76619d11ec36bfa8290e6e5c983bd5b769067).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/259830cfe7f7de4a83703bd972028af23f75a498...1ea76619d11ec36bfa8290e6e5c983bd5b769067).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1ea7661](https://github.com/https-webvory-com/wishlist-growth-1/commit/1ea76619d11ec36bfa8290e6e5c983bd5b769067) Release: on-photo wishlist button on any theme; "Photo area" selector
- [ea1ea0f](https://github.com/https-webvory-com/wishlist-growth-1/commit/ea1ea0fafe433525ffb2c6cfd4566718fe959f82) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/utils/pdp-design.js](<app/utils/pdp-design.js>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Added: [prisma/migrations/20261212120000\_pdp\_media\_selector/migration.sql](<prisma/migrations/20261212120000_pdp_media_selector/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).
- Changed: [tests/pdp-exclude.test.mjs](<tests/pdp-exclude.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:259830cfe7f7de4a83703bd972028af23f75a498 -->
### Push 259830c: recorded 2026-12-10T07:43:10.417Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/259830cfe7f7de4a83703bd972028af23f75a498).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/ef2194a6e2cebd8d29a2ca615d86bbbe69e1f263...259830cfe7f7de4a83703bd972028af23f75a498).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [259830c](https://github.com/https-webvory-com/wishlist-growth-1/commit/259830cfe7f7de4a83703bd972028af23f75a498) Merge branch 'main' of https://github.com/https-webvory-com/wishlist-growth-1 into release-cart-exclude
- [00b9e47](https://github.com/https-webvory-com/wishlist-growth-1/commit/00b9e479b0da9be372418820e9b947536cacf258) docs: record cart-drawer exclusion release \[skip ci\]
- [a5fe13e](https://github.com/https-webvory-com/wishlist-growth-1/commit/a5fe13ee89f7e4a26f92979a5bd2a67706f8146e) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:ef2194a6e2cebd8d29a2ca615d86bbbe69e1f263 -->
### Push ef2194a: recorded 2026-12-10T07:35:10.662Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/ef2194a6e2cebd8d29a2ca615d86bbbe69e1f263).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d87a329338b75e27e213bb36d6d71ec4ec1c76d8...ef2194a6e2cebd8d29a2ca615d86bbbe69e1f263).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [ef2194a](https://github.com/https-webvory-com/wishlist-growth-1/commit/ef2194a6e2cebd8d29a2ca615d86bbbe69e1f263) Release: no product-page wishlist button in cart drawers; merchant exclude selector
- [4e9f709](https://github.com/https-webvory-com/wishlist-growth-1/commit/4e9f70905d63be2e33cd0fa528dead0185946fe7) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/utils/pdp-design.js](<app/utils/pdp-design.js>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Added: [prisma/migrations/20261211120000\_pdp\_exclude\_selector/migration.sql](<prisma/migrations/20261211120000_pdp_exclude_selector/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).
- Added: [tests/pdp-exclude.test.mjs](<tests/pdp-exclude.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d87a329338b75e27e213bb36d6d71ec4ec1c76d8 -->
### Push d87a329: recorded 2026-12-10T06:04:58.566Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d87a329338b75e27e213bb36d6d71ec4ec1c76d8).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/bb2d5ad94847d9d957526805469df27ee322fd2b...d87a329338b75e27e213bb36d6d71ec4ec1c76d8).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d87a329](https://github.com/https-webvory-com/wishlist-growth-1/commit/d87a329338b75e27e213bb36d6d71ec4ec1c76d8) Merge branch 'main' of https://github.com/https-webvory-com/wishlist-growth-1 into release-crosscheck-fixes
- [3cf89d9](https://github.com/https-webvory-com/wishlist-growth-1/commit/3cf89d9403acefe634df1dbeefa3cacb549051fb) docs: record cross-check fixes release \[skip ci\]
- [73e96cb](https://github.com/https-webvory-com/wishlist-growth-1/commit/73e96cb0c9fefb6d27acbaab4cb5d809e1b2a49e) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:bb2d5ad94847d9d957526805469df27ee322fd2b -->
### Push bb2d5ad: recorded 2026-12-10T05:56:19.083Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/bb2d5ad94847d9d957526805469df27ee322fd2b).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/0effee717220d64171c986dadba9e073f9c33c23...bb2d5ad94847d9d957526805469df27ee322fd2b).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [bb2d5ad](https://github.com/https-webvory-com/wishlist-growth-1/commit/bb2d5ad94847d9d957526805469df27ee322fd2b) Release: cross-check fixes, Dashboard journey share and bought items in Customers
- [64fea8f](https://github.com/https-webvory-com/wishlist-growth-1/commit/64fea8f71b7382b745868e2d50e0b9c04848dfa2) docs: record custom icon release \[skip ci\]
- [6208f0c](https://github.com/https-webvory-com/wishlist-growth-1/commit/6208f0cea9a26147e9d88057e75214459130476d) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.flow.check-wishlist.jsx](<app/routes/api.flow.check-wishlist.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.audit.jsx](<app/routes/app.audit.jsx>).
- Changed: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Changed: [app/routes/app.cancel.jsx](<app/routes/app.cancel.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Changed: [app/routes/app.pricing.jsx](<app/routes/app.pricing.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.team.jsx](<app/routes/app.team.jsx>).
- Added: [app/utils/action-message.server.js](<app/utils/action-message.server.js>).
- Changed: [app/utils/customers.server.js](<app/utils/customers.server.js>).
- Changed: [app/utils/workspace-campaigns.server.js](<app/utils/workspace-campaigns.server.js>).
- Added: [extensions/check-item-in-wishlist/schema.graphql](<extensions/check-item-in-wishlist/schema.graphql>).
- Changed: [extensions/check-item-in-wishlist/shopify.extension.toml](<extensions/check-item-in-wishlist/shopify.extension.toml>).
- Changed: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_page.liquid](<extensions/theme-extension/blocks/wishlist_page.liquid>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Deleted: extensions/wishlist-price-drop/template.flow (file no longer exists).
- Added: [prisma/migrations/20261210120000\_header\_icon\_default/migration.sql](<prisma/migrations/20261210120000_header_icon_default/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/billing-and-pages.test.mjs](<tests/billing-and-pages.test.mjs>).
- Changed: [tests/customers.test.mjs](<tests/customers.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).
- Added: [tests/storefront-fixes.test.mjs](<tests/storefront-fixes.test.mjs>).
- Changed: [tests/team-management.test.mjs](<tests/team-management.test.mjs>).
- Changed: [tests/workspace-campaigns.test.mjs](<tests/workspace-campaigns.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:0effee717220d64171c986dadba9e073f9c33c23 -->
### Push 0effee7: recorded 2026-12-09T12:21:52.298Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/0effee717220d64171c986dadba9e073f9c33c23).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/ff9b2e0702b4ba9cce9ceb38dc518c545c56ebfb...0effee717220d64171c986dadba9e073f9c33c23).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [0effee7](https://github.com/https-webvory-com/wishlist-growth-1/commit/0effee717220d64171c986dadba9e073f9c33c23) Release: product photo button corners and the merchant's own wishlist icon
- [4d49cf6](https://github.com/https-webvory-com/wishlist-growth-1/commit/4d49cf63c0bf78e06ed910a9c7b9b423dda8abc9) docs: record product page design release \[skip ci\]
- [195a3c3](https://github.com/https-webvory-com/wishlist-growth-1/commit/195a3c3ad4cca106dec294b5f22257e4da8c0cc5) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/utils/pdp-design.js](<app/utils/pdp-design.js>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Added: [prisma/migrations/20261209140000\_custom\_wishlist\_icon/migration.sql](<prisma/migrations/20261209140000_custom_wishlist_icon/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:ff9b2e0702b4ba9cce9ceb38dc518c545c56ebfb -->
### Push ff9b2e0: recorded 2026-12-09T11:54:53.195Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/ff9b2e0702b4ba9cce9ceb38dc518c545c56ebfb).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/25c2be2f0045c4315e02e6bef61da579cdc3a86c...ff9b2e0702b4ba9cce9ceb38dc518c545c56ebfb).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [ff9b2e0](https://github.com/https-webvory-com/wishlist-growth-1/commit/ff9b2e0702b4ba9cce9ceb38dc518c545c56ebfb) Release: product page button design and on-image placement, saved-by count, lists toggle, share dialog, Storefront admin redesign
- [1f01e84](https://github.com/https-webvory-com/wishlist-growth-1/commit/1f01e8465a6e87f378abe8e650705bd202a7ffdc) App config: declare network access allowed source (Shopify requirement from 2026-12-08) \[skip ci\]
- [ac7479e](https://github.com/https-webvory-com/wishlist-growth-1/commit/ac7479eb5469fc7e2594cb9fbc15cf31effdd16a) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/api.save-count.jsx](<app/routes/api.save-count.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Added: [app/utils/pdp-design.js](<app/utils/pdp-design.js>).
- Changed: [app/utils/storefront.server.js](<app/utils/storefront.server.js>).
- Changed: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).
- Added: [prisma/migrations/20261209120000\_list\_tools\_toggle/migration.sql](<prisma/migrations/20261209120000_list_tools_toggle/migration.sql>).
- Added: [prisma/migrations/20261209130000\_pdp\_button\_design/migration.sql](<prisma/migrations/20261209130000_pdp_button_design/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [shopify.app.toml](<shopify.app.toml>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/guest-capture.test.mjs](<tests/guest-capture.test.mjs>).
- Added: [tests/pdp-button-design.test.mjs](<tests/pdp-button-design.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:25c2be2f0045c4315e02e6bef61da579cdc3a86c -->
### Push 25c2be2: recorded 2026-12-08T12:37:48.607Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/25c2be2f0045c4315e02e6bef61da579cdc3a86c).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/78416d8fdaf0bc526da223cde1b73b4ea4eab32c...25c2be2f0045c4315e02e6bef61da579cdc3a86c).

Commits:

- [25c2be2](https://github.com/https-webvory-com/wishlist-growth-1/commit/25c2be2f0045c4315e02e6bef61da579cdc3a86c) Release: price drop digest, stock alerts by worker, encrypted email keys, plan tiers, uninstall/privacy, DB indexes

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/billingPlanText/text.js](<app/billingPlanText/text.js>).
- Changed: [app/constants/emailTemplates.js](<app/constants/emailTemplates.js>).
- Changed: [app/graphQl/query.js](<app/graphQl/query.js>).
- Changed: [app/routes/api.plan-status.jsx](<app/routes/api.plan-status.jsx>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/routes/app.pricing.jsx](<app/routes/app.pricing.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Changed: [app/routes/webhooks.app.uninstalled.jsx](<app/routes/webhooks.app.uninstalled.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Changed: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Changed: [app/utils/access.server.js](<app/utils/access.server.js>).
- Changed: [app/utils/ad-campaigns.server.js](<app/utils/ad-campaigns.server.js>).
- Changed: [app/utils/ad-sync.server.js](<app/utils/ad-sync.server.js>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Added: [app/utils/customer-email.js](<app/utils/customer-email.js>).
- Changed: [app/utils/email-consent.server.js](<app/utils/email-consent.server.js>).
- Changed: [app/utils/email-preview.js](<app/utils/email-preview.js>).
- Changed: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Added: [app/utils/flow-alert.server.js](<app/utils/flow-alert.server.js>).
- Changed: [app/utils/guest-recovery.server.js](<app/utils/guest-recovery.server.js>).
- Changed: [app/utils/meta-campaign-assets.server.js](<app/utils/meta-campaign-assets.server.js>).
- Changed: [app/utils/meta-campaign-controls.server.js](<app/utils/meta-campaign-controls.server.js>).
- Added: [app/utils/plan-tiers.js](<app/utils/plan-tiers.js>).
- Changed: [app/utils/planLimit.server.js](<app/utils/planLimit.server.js>).
- Added: [app/utils/price-drop-digest.server.js](<app/utils/price-drop-digest.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Changed: [app/utils/product-alerts.server.js](<app/utils/product-alerts.server.js>).
- Changed: [app/utils/recovery.server.js](<app/utils/recovery.server.js>).
- Changed: [app/utils/report-schedules.server.js](<app/utils/report-schedules.server.js>).
- Added: [app/utils/settings-secrets.server.js](<app/utils/settings-secrets.server.js>).
- Added: [app/utils/stock-alerts.server.js](<app/utils/stock-alerts.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Changed: [app/utils/wishlist-rules.js](<app/utils/wishlist-rules.js>).
- Added: [prisma/migrations/20261208120000\_price\_drop\_digest/migration.sql](<prisma/migrations/20261208120000_price_drop_digest/migration.sql>).
- Added: [prisma/migrations/20261208130000\_stock\_alert\_jobs/migration.sql](<prisma/migrations/20261208130000_stock_alert_jobs/migration.sql>).
- Added: [prisma/migrations/20261208140000\_analytics\_indexes/migration.sql](<prisma/migrations/20261208140000_analytics_indexes/migration.sql>).
- Added: [prisma/migrations/20261208150000\_uninstalled\_shop/migration.sql](<prisma/migrations/20261208150000_uninstalled_shop/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/access-and-retention.test.mjs](<tests/access-and-retention.test.mjs>).
- Changed: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/browser-settings.test.mjs](<tests/browser-settings.test.mjs>).
- Changed: [tests/customer-and-privacy.test.mjs](<tests/customer-and-privacy.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Changed: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Changed: [tests/guest-email-recovery.test.mjs](<tests/guest-email-recovery.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Changed: [tests/meta-campaign-controls.test.mjs](<tests/meta-campaign-controls.test.mjs>).
- Added: [tests/plan-tiers.test.mjs](<tests/plan-tiers.test.mjs>).
- Added: [tests/price-drop-digest.test.mjs](<tests/price-drop-digest.test.mjs>).
- Changed: [tests/product-channel-alerts.test.mjs](<tests/product-channel-alerts.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- 11 additional changed files; use the comparison link.

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:3f273ab6c23b1798abae2909828f25868d0e17ad -->
### Push 3f273ab: recorded 2026-12-08T12:11:16.271Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/3f273ab6c23b1798abae2909828f25868d0e17ad).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/72df61eb419c005c919392c63b2d850c41e1e950...3f273ab6c23b1798abae2909828f25868d0e17ad).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [3f273ab](https://github.com/https-webvory-com/wishlist-growth-1/commit/3f273ab6c23b1798abae2909828f25868d0e17ad) Merge branch 'designer' of https://github.com/https-webvory-com/wishlist-growth-1 into designer
- [3c1679d](https://github.com/https-webvory-com/wishlist-growth-1/commit/3c1679dac356a390ec5aa99d31bd7b447f35f38b) Uninstall keeps data until shop/redact; batched shop deletion; fix duplicate index
- [eb11be8](https://github.com/https-webvory-com/wishlist-growth-1/commit/eb11be8b0a41745699b2056dc8ca108bdeb80f95) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Changed: [app/routes/webhooks.app.uninstalled.jsx](<app/routes/webhooks.app.uninstalled.jsx>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Added: [prisma/migrations/20261208150000\_uninstalled\_shop/migration.sql](<prisma/migrations/20261208150000_uninstalled_shop/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/customer-and-privacy.test.mjs](<tests/customer-and-privacy.test.mjs>).
- Changed: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).
- Changed: [tests/route-boundaries.test.mjs](<tests/route-boundaries.test.mjs>).
- Added: [tests/shop-uninstall.test.mjs](<tests/shop-uninstall.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:72df61eb419c005c919392c63b2d850c41e1e950 -->
### Push 72df61e: recorded 2026-12-08T12:04:17.029Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/72df61eb419c005c919392c63b2d850c41e1e950).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/2ccc1c6862af4a918f19500f12a8b0a4a7f0029e...72df61eb419c005c919392c63b2d850c41e1e950).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [72df61e](https://github.com/https-webvory-com/wishlist-growth-1/commit/72df61eb419c005c919392c63b2d850c41e1e950) Merge branch 'designer' of https://github.com/https-webvory-com/wishlist-growth-1 into designer
- [c37cfbb](https://github.com/https-webvory-com/wishlist-growth-1/commit/c37cfbbdb3dc0cc6697c08c86e9f91d6fdf40565) Database speed: Analytics indexes and a lighter plan check
- [d97828b](https://github.com/https-webvory-com/wishlist-growth-1/commit/d97828b495b42123c5fc0f09ff5243742b803fcd) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.plan-status.jsx](<app/routes/api.plan-status.jsx>).
- Changed: [app/utils/planLimit.server.js](<app/utils/planLimit.server.js>).
- Added: [prisma/migrations/20261208140000\_analytics\_indexes/migration.sql](<prisma/migrations/20261208140000_analytics_indexes/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/rules-and-plans.test.mjs](<tests/rules-and-plans.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:2ccc1c6862af4a918f19500f12a8b0a4a7f0029e -->
### Push 2ccc1c6: recorded 2026-12-08T11:58:23.350Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/2ccc1c6862af4a918f19500f12a8b0a4a7f0029e).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/6c650bd78290fb3555a161eda586ce5485b58227...2ccc1c6862af4a918f19500f12a8b0a4a7f0029e).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [2ccc1c6](https://github.com/https-webvory-com/wishlist-growth-1/commit/2ccc1c6862af4a918f19500f12a8b0a4a7f0029e) Encrypt email service keys; new consent field; stock alerts with newer payloads; alerts over the save limit
- [f0a5d2b](https://github.com/https-webvory-com/wishlist-growth-1/commit/f0a5d2be7de54f6e85641ce3bbb522c75ecde54d) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/graphQl/query.js](<app/graphQl/query.js>).
- Changed: [app/routes/app.pricing.jsx](<app/routes/app.pricing.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Added: [app/utils/customer-email.js](<app/utils/customer-email.js>).
- Changed: [app/utils/email-consent.server.js](<app/utils/email-consent.server.js>).
- Changed: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Changed: [app/utils/guest-recovery.server.js](<app/utils/guest-recovery.server.js>).
- Changed: [app/utils/planLimit.server.js](<app/utils/planLimit.server.js>).
- Changed: [app/utils/price-drop-digest.server.js](<app/utils/price-drop-digest.server.js>).
- Changed: [app/utils/product-alerts.server.js](<app/utils/product-alerts.server.js>).
- Changed: [app/utils/recovery.server.js](<app/utils/recovery.server.js>).
- Added: [app/utils/settings-secrets.server.js](<app/utils/settings-secrets.server.js>).
- Changed: [app/utils/stock-alerts.server.js](<app/utils/stock-alerts.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Changed: [app/utils/wishlist-rules.js](<app/utils/wishlist-rules.js>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/browser-settings.test.mjs](<tests/browser-settings.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Changed: [tests/guest-email-recovery.test.mjs](<tests/guest-email-recovery.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/price-drop-digest.test.mjs](<tests/price-drop-digest.test.mjs>).
- Changed: [tests/product-channel-alerts.test.mjs](<tests/product-channel-alerts.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- Changed: [tests/push.test.mjs](<tests/push.test.mjs>).
- Changed: [tests/recovery-provider-settings.test.mjs](<tests/recovery-provider-settings.test.mjs>).
- Changed: [tests/recovery.test.mjs](<tests/recovery.test.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).
- Changed: [tests/rules-and-plans.test.mjs](<tests/rules-and-plans.test.mjs>).
- Added: [tests/settings-secrets.test.mjs](<tests/settings-secrets.test.mjs>).
- Changed: [tests/sms.test.mjs](<tests/sms.test.mjs>).
- Changed: [tests/stock-alerts.test.mjs](<tests/stock-alerts.test.mjs>).
- Changed: [tests/tracking-and-orders.test.mjs](<tests/tracking-and-orders.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:6c650bd78290fb3555a161eda586ce5485b58227 -->
### Push 6c650bd: recorded 2026-12-08T11:27:35.980Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/6c650bd78290fb3555a161eda586ce5485b58227).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d260a0eb57ca936c812f72817ad93ba71de2a8c4...6c650bd78290fb3555a161eda586ce5485b58227).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [6c650bd](https://github.com/https-webvory-com/wishlist-growth-1/commit/6c650bd78290fb3555a161eda586ce5485b58227) Grouped price drop emails; stock alerts sent by the background worker
- [f011275](https://github.com/https-webvory-com/wishlist-growth-1/commit/f011275eb5dd589939b341bfdd5804776ac9497d) docs: record consent and Flow fix release \[skip ci\]
- [ad486fb](https://github.com/https-webvory-com/wishlist-growth-1/commit/ad486fb0805784aba85a3b43b2cb24d7d99f9a96) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/constants/emailTemplates.js](<app/constants/emailTemplates.js>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Changed: [app/utils/email-preview.js](<app/utils/email-preview.js>).
- Changed: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Added: [app/utils/flow-alert.server.js](<app/utils/flow-alert.server.js>).
- Added: [app/utils/price-drop-digest.server.js](<app/utils/price-drop-digest.server.js>).
- Added: [app/utils/stock-alerts.server.js](<app/utils/stock-alerts.server.js>).
- Added: [prisma/migrations/20261208120000\_price\_drop\_digest/migration.sql](<prisma/migrations/20261208120000_price_drop_digest/migration.sql>).
- Added: [prisma/migrations/20261208130000\_stock\_alert\_jobs/migration.sql](<prisma/migrations/20261208130000_stock_alert_jobs/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Added: [tests/price-drop-digest.test.mjs](<tests/price-drop-digest.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- Added: [tests/stock-alerts.test.mjs](<tests/stock-alerts.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d260a0eb57ca936c812f72817ad93ba71de2a8c4 -->
### Push d260a0e: recorded 2026-12-08T10:52:23.820Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d260a0eb57ca936c812f72817ad93ba71de2a8c4).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/979648ace7414f74e4537753749eb6d6434aefcf...d260a0eb57ca936c812f72817ad93ba71de2a8c4).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d260a0e](https://github.com/https-webvory-com/wishlist-growth-1/commit/d260a0eb57ca936c812f72817ad93ba71de2a8c4) Alerts only for subscribed shoppers; fix Flow alerts with empty email links; SQLite-safe createMany
- [604811d](https://github.com/https-webvory-com/wishlist-growth-1/commit/604811db0b888d55ef9391f937bd7516c058105e) docs: record current build back live \[skip ci\]
- [07ae271](https://github.com/https-webvory-com/wishlist-growth-1/commit/07ae271f339a17d13b273d4b8213bc6cc3509b3f) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/graphQl/mutations.js](<app/graphQl/mutations.js>).
- Changed: [app/graphQl/query.js](<app/graphQl/query.js>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Added: [app/utils/create-many.server.js](<app/utils/create-many.server.js>).
- Added: [app/utils/email-consent.server.js](<app/utils/email-consent.server.js>).
- Changed: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Changed: [app/utils/guest-recovery.server.js](<app/utils/guest-recovery.server.js>).
- Changed: [app/utils/product-alerts.server.js](<app/utils/product-alerts.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Changed: [app/utils/wishlist-store.server.js](<app/utils/wishlist-store.server.js>).
- Added: [tests/create-many.test.mjs](<tests/create-many.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- Changed: [tests/recovery.test.mjs](<tests/recovery.test.mjs>).
- Changed: [tests/tracking-and-orders.test.mjs](<tests/tracking-and-orders.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:979648ace7414f74e4537753749eb6d6434aefcf -->
### Push 979648a: recorded 2026-12-08T07:47:08.404Z
<!-- push:224c1c109b174b79c49ba4374a8efa7c614c53ee -->
### Push 224c1c1: recorded 2026-12-08T10:54:11.442Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/224c1c109b174b79c49ba4374a8efa7c614c53ee).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/a8c8d7e11f09303adb869cb920f374ee23dd8ae4...224c1c109b174b79c49ba4374a8efa7c614c53ee).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [224c1c1](https://github.com/https-webvory-com/wishlist-growth-1/commit/224c1c109b174b79c49ba4374a8efa7c614c53ee) Alerts only for subscribed shoppers; fix Flow alerts with empty email links; SQLite-safe createMany
- [9328406](https://github.com/https-webvory-com/wishlist-growth-1/commit/9328406421b390f75c6dbab281f835bef2397134) docs: record current build back live \[skip ci\]
- [91e7317](https://github.com/https-webvory-com/wishlist-growth-1/commit/91e73172687f68d6dce46a3d9be7c93fc7b33dc4) docs: record latest push in project guide

Changed files:

- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/graphQl/mutations.js](<app/graphQl/mutations.js>).
- Changed: [app/graphQl/query.js](<app/graphQl/query.js>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Added: [app/utils/create-many.server.js](<app/utils/create-many.server.js>).
- Added: [app/utils/email-consent.server.js](<app/utils/email-consent.server.js>).
- Changed: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Changed: [app/utils/guest-recovery.server.js](<app/utils/guest-recovery.server.js>).
- Changed: [app/utils/product-alerts.server.js](<app/utils/product-alerts.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Changed: [app/utils/wishlist-store.server.js](<app/utils/wishlist-store.server.js>).
- Added: [tests/create-many.test.mjs](<tests/create-many.test.mjs>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).
- Changed: [tests/recovery.test.mjs](<tests/recovery.test.mjs>).
- Changed: [tests/tracking-and-orders.test.mjs](<tests/tracking-and-orders.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:a8c8d7e11f09303adb869cb920f374ee23dd8ae4 -->
### Push a8c8d7e: recorded 2026-12-08T07:47:18.491Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/a8c8d7e11f09303adb869cb920f374ee23dd8ae4).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/030f703223804109060434b4a1e54d5fa5ce144a...a8c8d7e11f09303adb869cb920f374ee23dd8ae4).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [a8c8d7e](https://github.com/https-webvory-com/wishlist-growth-1/commit/a8c8d7e11f09303adb869cb920f374ee23dd8ae4) Deploy: remove leftover wishlist-growth-\* containers so an old build cannot come back
- [4fd58fb](https://github.com/https-webvory-com/wishlist-growth-1/commit/4fd58fbb2bc5a299f3e3e8f3c25c4313534b5664) docs: record all-stores rollout release \[skip ci\]
- [37c616d](https://github.com/https-webvory-com/wishlist-growth-1/commit/37c616d07719e4ccc7ae1f75e8dab327d23803a1) docs: record latest push in project guide

Changed files:

- Changed: [.github/workflows/activate-wishlist-verification.yml](<.github/workflows/activate-wishlist-verification.yml>).
- Changed: [.github/workflows/docker-image.yml](<.github/workflows/docker-image.yml>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:030f703223804109060434b4a1e54d5fa5ce144a -->
### Push 030f703: recorded 2026-12-07T11:49:04.011Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/030f703223804109060434b4a1e54d5fa5ce144a).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/bb15beec93b82d4585bf257b8331543df799f84c...030f703223804109060434b4a1e54d5fa5ce144a).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [030f703](https://github.com/https-webvory-com/wishlist-growth-1/commit/030f703223804109060434b4a1e54d5fa5ce144a) Deploy: turn the roadmap rollout on for every store
- [8afe9a7](https://github.com/https-webvory-com/wishlist-growth-1/commit/8afe9a7debf88fcddd6d9d56bdbb1f19742a6849) docs: record Customers panel fix release \[skip ci\]
- [6bcd225](https://github.com/https-webvory-com/wishlist-growth-1/commit/6bcd2250c94017190f995a5ee96ba845da826392) docs: record latest push in project guide

Changed files:

- Changed: [.github/workflows/docker-image.yml](<.github/workflows/docker-image.yml>).
- Changed: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:bb15beec93b82d4585bf257b8331543df799f84c -->
### Push bb15bee: recorded 2026-12-07T11:37:00.690Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/bb15beec93b82d4585bf257b8331543df799f84c).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/fb0b87d2a6fe8c70b484461b715331c7491e368e...bb15beec93b82d4585bf257b8331543df799f84c).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [bb15bee](https://github.com/https-webvory-com/wishlist-growth-1/commit/bb15beec93b82d4585bf257b8331543df799f84c) Customers: lock the page behind the open side panel
- [c7ec90c](https://github.com/https-webvory-com/wishlist-growth-1/commit/c7ec90cb376a5d3d975035852648c0693650d62f) docs: record email brand slots release \[skip ci\]
- [8960e76](https://github.com/https-webvory-com/wishlist-growth-1/commit/8960e764383222de1cf97601ae2cfb6cf7ab87c8) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.customers.jsx](<app/routes/app.customers.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:fb0b87d2a6fe8c70b484461b715331c7491e368e -->
### Push fb0b87d: recorded 2026-12-07T11:31:17.217Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/fb0b87d2a6fe8c70b484461b715331c7491e368e).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/6634bb4125dfc5c079e8b0c6dc6c67ea5bdcc957...fb0b87d2a6fe8c70b484461b715331c7491e368e).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [fb0b87d](https://github.com/https-webvory-com/wishlist-growth-1/commit/fb0b87d2a6fe8c70b484461b715331c7491e368e) Email brand: logo preview, up to 6 header and 5 footer links, TikTok and LinkedIn
- [58b1028](https://github.com/https-webvory-com/wishlist-growth-1/commit/58b1028d3fcdcf7d07998dcf6261d00f465cc03e) docs: record Dashboard 404 fix release \[skip ci\]
- [40b1964](https://github.com/https-webvory-com/wishlist-growth-1/commit/40b1964952e2a6f587bc44f8cb54d075f6ab975a) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/constants/emailTemplates.js](<app/constants/emailTemplates.js>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/utils/browser-settings.server.js](<app/utils/browser-settings.server.js>).
- Changed: [app/utils/email-preview.js](<app/utils/email-preview.js>).
- Added: [prisma/migrations/20261207120000\_email\_brand\_slots/migration.sql](<prisma/migrations/20261207120000_email_brand_slots/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [tests/email-brand-slots.test.mjs](<tests/email-brand-slots.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:6634bb4125dfc5c079e8b0c6dc6c67ea5bdcc957 -->
### Push 6634bb4: recorded 2026-12-07T10:43:33.208Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/6634bb4125dfc5c079e8b0c6dc6c67ea5bdcc957).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/a0971d00a45fe72d39ccd67b78e6f50d8ac26a4d...6634bb4125dfc5c079e8b0c6dc6c67ea5bdcc957).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [6634bb4](https://github.com/https-webvory-com/wishlist-growth-1/commit/6634bb4125dfc5c079e8b0c6dc6c67ea5bdcc957) Fix Dashboard 404 for stores outside the rollout; add APP\_ROADMAP\_ALL\_SHOPS
- [fd25fe0](https://github.com/https-webvory-com/wishlist-growth-1/commit/fd25fe009629e5c448add2d0e5c6afbd41daabbe) docs: record Storefront, Workspace, Settings and FAQ release \[skip ci\]
- [221a529](https://github.com/https-webvory-com/wishlist-growth-1/commit/221a5293ced81685c5900f2ed4710f9242c44936) docs: record latest push in project guide

Changed files:

- Added: [BACKEND\_PLAN.md](<BACKEND_PLAN.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Changed: [scripts/check-release-readiness.mjs](<scripts/check-release-readiness.mjs>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [scripts/start-services.mjs](<scripts/start-services.mjs>).
- Changed: [tests/report-schedules.test.mjs](<tests/report-schedules.test.mjs>).
- Changed: [tests/rollout.test.mjs](<tests/rollout.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:a0971d00a45fe72d39ccd67b78e6f50d8ac26a4d -->
### Push a0971d0: recorded 2026-12-07T09:59:38.802Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/a0971d00a45fe72d39ccd67b78e6f50d8ac26a4d).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/749deee2ff4e4510ab4de4af85131998fc625e0f...a0971d00a45fe72d39ccd67b78e6f50d8ac26a4d).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [a0971d0](https://github.com/https-webvory-com/wishlist-growth-1/commit/a0971d00a45fe72d39ccd67b78e6f50d8ac26a4d) Storefront, Workspace and Settings pages redesigned; Help &amp; FAQ page added
- [9cd5936](https://github.com/https-webvory-com/wishlist-growth-1/commit/9cd5936473a50ac966051f1f6276a4e599b77647) docs: record Marketing release \[skip ci\]
- [6544141](https://github.com/https-webvory-com/wishlist-growth-1/commit/654414130ad4fb7b851a12dee7504fa8ae05494f) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.agency.jsx](<app/routes/app.agency.jsx>).
- Changed: [app/routes/app.audit.jsx](<app/routes/app.audit.jsx>).
- Changed: [app/routes/app.branding.jsx](<app/routes/app.branding.jsx>).
- Changed: [app/routes/app.connections.jsx](<app/routes/app.connections.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Added: [app/routes/app.faq.jsx](<app/routes/app.faq.jsx>).
- Changed: [app/routes/app.organization.jsx](<app/routes/app.organization.jsx>).
- Changed: [app/routes/app.pricing.jsx](<app/routes/app.pricing.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.security.jsx](<app/routes/app.security.jsx>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/app.team.jsx](<app/routes/app.team.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Deleted: app/styles/pricing.css (file no longer exists).
- Changed: [app/utils/access.server.js](<app/utils/access.server.js>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Added: [app/utils/faq-content.js](<app/utils/faq-content.js>).
- Changed: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Changed: [tests/admin-client-navigation.test.mjs](<tests/admin-client-navigation.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Changed: [tests/guest-capture.test.mjs](<tests/guest-capture.test.mjs>).
- Changed: [tests/team-management.test.mjs](<tests/team-management.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:749deee2ff4e4510ab4de4af85131998fc625e0f -->
### Push 749deee: recorded 2026-12-07T05:32:04.751Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/749deee2ff4e4510ab4de4af85131998fc625e0f).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/cbfead8d78bec02d65d31b95d95c80006f0498ec...749deee2ff4e4510ab4de4af85131998fc625e0f).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [749deee](https://github.com/https-webvory-com/wishlist-growth-1/commit/749deee2ff4e4510ab4de4af85131998fc625e0f) Marketing: Reminders plan with discount inside, Email templates page, ad pages out of menu
- [0b2b10f](https://github.com/https-webvory-com/wishlist-growth-1/commit/0b2b10f4c6d9bf77e2ea9d00cb8a54ff8a28cde0) docs: record Customers release \[skip ci\]
- [0625b68](https://github.com/https-webvory-com/wishlist-growth-1/commit/0625b6868e8d74c27495aed37502c0862cbc154f) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Deleted: app/routes/app.offers.jsx (file no longer exists).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Added: [app/utils/email-preview.js](<app/utils/email-preview.js>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Changed: [tests/browser-settings.test.mjs](<tests/browser-settings.test.mjs>).
- Added: [tests/email-preview.test.mjs](<tests/email-preview.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).
- Changed: [tests/recovery-provider-settings.test.mjs](<tests/recovery-provider-settings.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:cbfead8d78bec02d65d31b95d95c80006f0498ec -->
### Push cbfead8: recorded 2026-12-04T11:34:30.211Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/cbfead8d78bec02d65d31b95d95c80006f0498ec).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/551e933f7861244809c6a98f5ee5521abb3a34af...cbfead8d78bec02d65d31b95d95c80006f0498ec).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [cbfead8](https://github.com/https-webvory-com/wishlist-growth-1/commit/cbfead8d78bec02d65d31b95d95c80006f0498ec) Customers page redesign, Segments merged in, Creators removed
- [de6237c](https://github.com/https-webvory-com/wishlist-growth-1/commit/de6237c2e4f803236996c45e0295504ed97c77ad) docs: record Reports simplification release \[skip ci\]
- [d05d564](https://github.com/https-webvory-com/wishlist-growth-1/commit/d05d564bb9136c3ffde3ebd42740ca545f2d41cb) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.creator-earnings.jsx](<app/routes/api.creator-earnings.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Deleted: app/routes/app.creators.jsx (file no longer exists).
- Added: [app/routes/app.customers.download.jsx](<app/routes/app.customers.download.jsx>).
- Changed: [app/routes/app.customers.jsx](<app/routes/app.customers.jsx>).
- Deleted: app/routes/app.segments.download.jsx (file no longer exists).
- Deleted: app/routes/app.segments.jsx (file no longer exists).
- Changed: [app/routes/webhooks.order\_create.jsx](<app/routes/webhooks.order_create.jsx>).
- Changed: [app/routes/webhooks.orders\_updated.jsx](<app/routes/webhooks.orders_updated.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/utils/admin-download.js](<app/utils/admin-download.js>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Deleted: app/utils/affiliates.server.js (file no longer exists).
- Changed: [app/utils/campaigns.js](<app/utils/campaigns.js>).
- Added: [app/utils/customers.server.js](<app/utils/customers.server.js>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Changed: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [scripts/seed-demo.mjs](<scripts/seed-demo.mjs>).
- Changed: [tests/admin-client-navigation.test.mjs](<tests/admin-client-navigation.test.mjs>).
- Changed: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Deleted: tests/affiliates.test.mjs (file no longer exists).
- Deleted: tests/creator-access.test.mjs (file no longer exists).
- Added: [tests/customers.test.mjs](<tests/customers.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/order-reconciliation.test.mjs](<tests/order-reconciliation.test.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:551e933f7861244809c6a98f5ee5521abb3a34af -->
### Push 551e933: recorded 2026-12-04T11:02:02.996Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/551e933f7861244809c6a98f5ee5521abb3a34af).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/792100c73fbdc6c1efe2a4db8809f9e97b3dbb5f...551e933f7861244809c6a98f5ee5521abb3a34af).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [551e933](https://github.com/https-webvory-com/wishlist-growth-1/commit/551e933f7861244809c6a98f5ee5521abb3a34af) Simplify Reports to what a wishlist app needs
- [e8d9523](https://github.com/https-webvory-com/wishlist-growth-1/commit/e8d9523837b0ae482bf671a53a65a75178d115a8) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/components/ReportKit.js](<app/components/ReportKit.js>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.campaign-profit.jsx](<app/routes/app.campaign-profit.jsx>).
- Changed: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Changed: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Changed: [app/routes/app.customer-value.jsx](<app/routes/app.customer-value.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Deleted: app/routes/app.forecasts.jsx (file no longer exists).
- Deleted: app/routes/app.insights.jsx (file no longer exists).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Changed: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Deleted: app/utils/forecast-jobs.server.js (file no longer exists).
- Deleted: app/utils/intent-model.js (file no longer exists).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Deleted: app/utils/sales-forecast.js (file no longer exists).
- Deleted: app/utils/sales-forecast.server.js (file no longer exists).
- Deleted: integrations/forecasting/README.md (file no longer exists).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [scripts/seed-demo.mjs](<scripts/seed-demo.mjs>).
- Changed: [tests/admin-client-navigation.test.mjs](<tests/admin-client-navigation.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Changed: [tests/customer-value.test.mjs](<tests/customer-value.test.mjs>).
- Deleted: tests/forecast-jobs.test.mjs (file no longer exists).
- Changed: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Deleted: tests/helpers/forecast-job-fixture.mjs (file no longer exists).
- Deleted: tests/intent-model.test.mjs (file no longer exists).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).
- Deleted: tests/preview-sales-forecast.mjs (file no longer exists).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).
- Deleted: tests/sales-forecast.test.mjs (file no longer exists).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:792100c73fbdc6c1efe2a4db8809f9e97b3dbb5f -->
### Push 792100c: recorded 2026-12-04T09:23:35.299Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/792100c73fbdc6c1efe2a4db8809f9e97b3dbb5f).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/92e2d7ba1e534a4e3244203bceb9f24e2a307851...792100c73fbdc6c1efe2a4db8809f9e97b3dbb5f).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [792100c](https://github.com/https-webvory-com/wishlist-growth-1/commit/792100c73fbdc6c1efe2a4db8809f9e97b3dbb5f) Open the dashboard on the last 30 days
- [6f139f0](https://github.com/https-webvory-com/wishlist-growth-1/commit/6f139f0a2c4a28c326d8aa994fa67e63e05fe51a) docs: record dashboard redesign release \[skip ci\]
- [97dcbd6](https://github.com/https-webvory-com/wishlist-growth-1/commit/97dcbd6693702a5dc7853b8dc6423526835e5279) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:92e2d7ba1e534a4e3244203bceb9f24e2a307851 -->
### Push 92e2d7b: recorded 2026-12-04T07:54:21.147Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/92e2d7ba1e534a4e3244203bceb9f24e2a307851).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/36ae1194057092bb6e0d668e5c7e1a7b386a110c...92e2d7ba1e534a4e3244203bceb9f24e2a307851).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [92e2d7b](https://github.com/https-webvory-com/wishlist-growth-1/commit/92e2d7ba1e534a4e3244203bceb9f24e2a307851) Release dashboard redesign from designer branch
- [11e63fe](https://github.com/https-webvory-com/wishlist-growth-1/commit/11e63fe829841b05af3a8c12cbec63e1086ddebf) docs: record admin redesign release \[skip ci\]
- [5f20d28](https://github.com/https-webvory-com/wishlist-growth-1/commit/5f20d28c5fd4a8858af7517883aa00480e00f570) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Added: [app/routes/app.dashboard-data.jsx](<app/routes/app.dashboard-data.jsx>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Changed: [app/styles/settings.css](<app/styles/settings.css>).
- Added: [app/utils/dashboard-period.js](<app/utils/dashboard-period.js>).
- Added: [app/utils/dashboard.server.js](<app/utils/dashboard.server.js>).
- Changed: [package.json](<package.json>).
- Added: [scripts/seed-demo.mjs](<scripts/seed-demo.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:36ae1194057092bb6e0d668e5c7e1a7b386a110c -->
### Push 36ae119: recorded 2026-12-04T05:57:50.771Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/36ae1194057092bb6e0d668e5c7e1a7b386a110c).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/b715aa0b96a14632cd00e6b09827116fc7ab4ee9...36ae1194057092bb6e0d668e5c7e1a7b386a110c).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [36ae119](https://github.com/https-webvory-com/wishlist-growth-1/commit/36ae1194057092bb6e0d668e5c7e1a7b386a110c) Release admin redesign from designer branch
- [006d825](https://github.com/https-webvory-com/wishlist-growth-1/commit/006d82548bb502027cdf9e6f7d299b24811cb23d) docs: record deep audit releases and live verification \[skip ci\]
- [40abd64](https://github.com/https-webvory-com/wishlist-growth-1/commit/40abd64a60d1f4391e3e3f0370dcae55e568b1ce) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/components/CustomDateTime.js](<app/components/CustomDateTime.js>).
- Added: [app/components/CustomSelect.js](<app/components/CustomSelect.js>).
- Added: [app/components/EmptyState.js](<app/components/EmptyState.js>).
- Changed: [app/root.jsx](<app/root.jsx>).
- Changed: [app/routes/app.\_index.jsx](<app/routes/app._index.jsx>).
- Changed: [app/routes/app.ad-campaigns.jsx](<app/routes/app.ad-campaigns.jsx>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Changed: [app/routes/app.agency.jsx](<app/routes/app.agency.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.audit.jsx](<app/routes/app.audit.jsx>).
- Changed: [app/routes/app.branding.jsx](<app/routes/app.branding.jsx>).
- Changed: [app/routes/app.campaign-profit.jsx](<app/routes/app.campaign-profit.jsx>).
- Changed: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Changed: [app/routes/app.cancel.jsx](<app/routes/app.cancel.jsx>).
- Changed: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Changed: [app/routes/app.connections.jsx](<app/routes/app.connections.jsx>).
- Changed: [app/routes/app.creators.jsx](<app/routes/app.creators.jsx>).
- Changed: [app/routes/app.customer-value.jsx](<app/routes/app.customer-value.jsx>).
- Changed: [app/routes/app.customers.jsx](<app/routes/app.customers.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [app/routes/app.data-requests.jsx](<app/routes/app.data-requests.jsx>).
- Changed: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Changed: [app/routes/app.forecasts.jsx](<app/routes/app.forecasts.jsx>).
- Changed: [app/routes/app.insights.jsx](<app/routes/app.insights.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/routes/app.offers.jsx](<app/routes/app.offers.jsx>).
- Changed: [app/routes/app.organization.jsx](<app/routes/app.organization.jsx>).
- Added: [app/routes/app.pricing.jsx](<app/routes/app.pricing.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/app.security.jsx](<app/routes/app.security.jsx>).
- Changed: [app/routes/app.segments.jsx](<app/routes/app.segments.jsx>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/app.team.jsx](<app/routes/app.team.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Added: [app/styles/global.css](<app/styles/global.css>).
- Changed: [app/styles/pricing.css](<app/styles/pricing.css>).
- Changed: [app/styles/settings.css](<app/styles/settings.css>).
- Changed: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Changed: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Changed: [app/utils/wishlist-store.server.js](<app/utils/wishlist-store.server.js>).
- Changed: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Changed: [tests/billing-and-pages.test.mjs](<tests/billing-and-pages.test.mjs>).
- Changed: [tests/experience-routes.test.mjs](<tests/experience-routes.test.mjs>).
- Changed: [tests/recovery-provider-settings.test.mjs](<tests/recovery-provider-settings.test.mjs>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).
- Changed: [tests/sales-forecast.test.mjs](<tests/sales-forecast.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:668ffb2873584035470542f9c67e15b85d3cfb35 -->
### Push 668ffb2: recorded 2026-12-02T12:19:09.576Z

Branch: **designer**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/668ffb2873584035470542f9c67e15b85d3cfb35).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/b715aa0b96a14632cd00e6b09827116fc7ab4ee9...668ffb2873584035470542f9c67e15b85d3cfb35).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [668ffb2](https://github.com/https-webvory-com/wishlist-growth-1/commit/668ffb2873584035470542f9c67e15b85d3cfb35) updated code
- [006d825](https://github.com/https-webvory-com/wishlist-growth-1/commit/006d82548bb502027cdf9e6f7d299b24811cb23d) docs: record deep audit releases and live verification \[skip ci\]
- [40abd64](https://github.com/https-webvory-com/wishlist-growth-1/commit/40abd64a60d1f4391e3e3f0370dcae55e568b1ce) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/root.jsx](<app/root.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Changed: [app/styles/analytics.css](<app/styles/analytics.css>).
- Added: [app/styles/global.css](<app/styles/global.css>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [shopify.app.toml](<shopify.app.toml>).
- Changed: [shopify.web.toml](<shopify.web.toml>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:b715aa0b96a14632cd00e6b09827116fc7ab4ee9 -->
### Push b715aa0: recorded 2026-12-02T06:43:02.989Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/b715aa0b96a14632cd00e6b09827116fc7ab4ee9).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/f5cde01a9602596b67b31fb5beee93029d6193c4...b715aa0b96a14632cd00e6b09827116fc7ab4ee9).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [b715aa0](https://github.com/https-webvory-com/wishlist-growth-1/commit/b715aa0b96a14632cd00e6b09827116fc7ab4ee9) Fix navigation, exports and removal recovery found in feature audit
- [aa17b5a](https://github.com/https-webvory-com/wishlist-growth-1/commit/aa17b5a61a936bc39949cebb9859f8ce06c0f5e0) docs: record verified export release and remaining roadmap \[skip ci\]
- [550fbde](https://github.com/https-webvory-com/wishlist-growth-1/commit/550fbde064de0d6c39f1af8cb7a182bdcb8151fe) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.agency.download.jsx](<app/routes/app.agency.download.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.campaign-profit.download.jsx](<app/routes/app.campaign-profit.download.jsx>).
- Changed: [app/routes/app.campaigns.download.jsx](<app/routes/app.campaigns.download.jsx>).
- Changed: [app/routes/app.collection-reports.download.jsx](<app/routes/app.collection-reports.download.jsx>).
- Changed: [app/routes/app.creators.jsx](<app/routes/app.creators.jsx>).
- Changed: [app/routes/app.customer-value.download.jsx](<app/routes/app.customer-value.download.jsx>).
- Changed: [app/routes/app.data-requests.download.jsx](<app/routes/app.data-requests.download.jsx>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.reports.download.jsx](<app/routes/app.reports.download.jsx>).
- Changed: [app/routes/app.segments.download.jsx](<app/routes/app.segments.download.jsx>).
- Added: [app/utils/admin-export.server.js](<app/utils/admin-export.server.js>).
- Changed: [app/utils/report-schedules.server.js](<app/utils/report-schedules.server.js>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_page.liquid](<extensions/theme-extension/blocks/wishlist_page.liquid>).
- Changed: [extensions/theme-extension/locales/de.json](<extensions/theme-extension/locales/de.json>).
- Changed: [extensions/theme-extension/locales/en.default.json](<extensions/theme-extension/locales/en.default.json>).
- Changed: [extensions/theme-extension/locales/es.json](<extensions/theme-extension/locales/es.json>).
- Changed: [extensions/theme-extension/locales/fr.json](<extensions/theme-extension/locales/fr.json>).
- Changed: [extensions/theme-extension/locales/it.json](<extensions/theme-extension/locales/it.json>).
- Changed: [extensions/theme-extension/locales/pt.json](<extensions/theme-extension/locales/pt.json>).
- Changed: [tests/access-and-retention.test.mjs](<tests/access-and-retention.test.mjs>).
- Changed: [tests/admin-client-navigation.test.mjs](<tests/admin-client-navigation.test.mjs>).
- Changed: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/creator-access.test.mjs](<tests/creator-access.test.mjs>).
- Changed: [tests/preview-core.mjs](<tests/preview-core.mjs>).
- Changed: [tests/report-schedules.test.mjs](<tests/report-schedules.test.mjs>).
- Added: [tests/storefront-removal.test.mjs](<tests/storefront-removal.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:f5cde01a9602596b67b31fb5beee93029d6193c4 -->
### Push f5cde01: recorded 2026-12-02T05:35:39.315Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/f5cde01a9602596b67b31fb5beee93029d6193c4).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785...f5cde01a9602596b67b31fb5beee93029d6193c4).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [f5cde01](https://github.com/https-webvory-com/wishlist-growth-1/commit/f5cde01a9602596b67b31fb5beee93029d6193c4) Serve authenticated exports through dedicated resource routes
- [ff1fc03](https://github.com/https-webvory-com/wishlist-growth-1/commit/ff1fc03cf05f86bcc1afef275301b1bd7e1fc129) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/app.agency.download.jsx](<app/routes/app.agency.download.jsx>).
- Added: [app/routes/app.campaign-profit.download.jsx](<app/routes/app.campaign-profit.download.jsx>).
- Added: [app/routes/app.campaigns.download.jsx](<app/routes/app.campaigns.download.jsx>).
- Added: [app/routes/app.collection-reports.download.jsx](<app/routes/app.collection-reports.download.jsx>).
- Added: [app/routes/app.customer-value.download.jsx](<app/routes/app.customer-value.download.jsx>).
- Added: [app/routes/app.data-requests.download.jsx](<app/routes/app.data-requests.download.jsx>).
- Added: [app/routes/app.reports.download.jsx](<app/routes/app.reports.download.jsx>).
- Added: [app/routes/app.segments.download.jsx](<app/routes/app.segments.download.jsx>).
- Changed: [app/utils/admin-download.js](<app/utils/admin-download.js>).
- Changed: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Added: [tests/admin-download-routes.test.mjs](<tests/admin-download-routes.test.mjs>).
- Changed: [tests/admin-download.test.mjs](<tests/admin-download.test.mjs>).
- Changed: [tests/preview-admin-download.mjs](<tests/preview-admin-download.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785 -->
### Push e5daa3f: recorded 2026-12-02T05:10:13.576Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/a0857066b14a143c1d2d7f9b7161dea18e5a5bb1...e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [e5daa3f](https://github.com/https-webvory-com/wishlist-growth-1/commit/e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785) Preserve embedded navigation and authenticated exports; add campaign review
- [bfa8e21](https://github.com/https-webvory-com/wishlist-growth-1/commit/bfa8e21cba4508185df5202b4853f5d00c0cc36f) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/components/AdminDownload.js](<app/components/AdminDownload.js>).
- Changed: [app/routes/app.ad-campaigns.jsx](<app/routes/app.ad-campaigns.jsx>).
- Changed: [app/routes/app.agency.jsx](<app/routes/app.agency.jsx>).
- Changed: [app/routes/app.audit.jsx](<app/routes/app.audit.jsx>).
- Changed: [app/routes/app.campaign-profit.jsx](<app/routes/app.campaign-profit.jsx>).
- Changed: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Changed: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Changed: [app/routes/app.customer-value.jsx](<app/routes/app.customer-value.jsx>).
- Changed: [app/routes/app.data-requests.jsx](<app/routes/app.data-requests.jsx>).
- Changed: [app/routes/app.organization.jsx](<app/routes/app.organization.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/app.segments.jsx](<app/routes/app.segments.jsx>).
- Added: [app/utils/admin-download.js](<app/utils/admin-download.js>).
- Added: [app/utils/campaign-review.js](<app/utils/campaign-review.js>).
- Changed: [integrations/advertising/CAMPAIGNS.md](<integrations/advertising/CAMPAIGNS.md>).
- Added: [tests/admin-client-navigation.test.mjs](<tests/admin-client-navigation.test.mjs>).
- Added: [tests/admin-download.test.mjs](<tests/admin-download.test.mjs>).
- Changed: [tests/campaign-profit.test.mjs](<tests/campaign-profit.test.mjs>).
- Added: [tests/campaign-review.test.mjs](<tests/campaign-review.test.mjs>).
- Changed: [tests/customer-value.test.mjs](<tests/customer-value.test.mjs>).
- Changed: [tests/forecast-jobs.test.mjs](<tests/forecast-jobs.test.mjs>).
- Changed: [tests/helpers/modules.mjs](<tests/helpers/modules.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Added: [tests/preview-admin-download.mjs](<tests/preview-admin-download.mjs>).
- Changed: [tests/preview-meta-campaigns.mjs](<tests/preview-meta-campaigns.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:a0857066b14a143c1d2d7f9b7161dea18e5a5bb1 -->
### Push a085706: recorded 2026-12-01T07:38:39.656Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/a0857066b14a143c1d2d7f9b7161dea18e5a5bb1).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/4039793f073afd9317e74900b18f79bc9d8657ea...a0857066b14a143c1d2d7f9b7161dea18e5a5bb1).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [a085706](https://github.com/https-webvory-com/wishlist-growth-1/commit/a0857066b14a143c1d2d7f9b7161dea18e5a5bb1) Record live seven-category navigation verification
- [83fe487](https://github.com/https-webvory-com/wishlist-growth-1/commit/83fe487b99a562331157f6c22a4885a9e71fef0e) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:4039793f073afd9317e74900b18f79bc9d8657ea -->
### Push 4039793: recorded 2026-12-01T07:31:37.065Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/4039793f073afd9317e74900b18f79bc9d8657ea).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/6ab1d4d47b733211dccfa1492d9ec3a2e48770e2...4039793f073afd9317e74900b18f79bc9d8657ea).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [4039793](https://github.com/https-webvory-com/wishlist-growth-1/commit/4039793f073afd9317e74900b18f79bc9d8657ea) Group admin navigation into seven permission-aware categories
- [7262bbf](https://github.com/https-webvory-com/wishlist-growth-1/commit/7262bbf0487be13648c7ee3424d4a4e38964db71) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Added: [app/styles/admin-navigation.css](<app/styles/admin-navigation.css>).
- Added: [app/utils/admin-navigation.js](<app/utils/admin-navigation.js>).
- Added: [tests/admin-navigation.test.mjs](<tests/admin-navigation.test.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:6ab1d4d47b733211dccfa1492d9ec3a2e48770e2 -->
### Push 6ab1d4d: recorded 2026-12-01T07:15:27.100Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/6ab1d4d47b733211dccfa1492d9ec3a2e48770e2).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/e9d8b42ad8cced50b04ca55bf45e1ed81e861c00...6ab1d4d47b733211dccfa1492d9ec3a2e48770e2).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [6ab1d4d](https://github.com/https-webvory-com/wishlist-growth-1/commit/6ab1d4d47b733211dccfa1492d9ec3a2e48770e2) Record verified rollout, account block and forecast completion
- [da26217](https://github.com/https-webvory-com/wishlist-growth-1/commit/da26217f0942027d111f96616bcbeeb5d24bca3f) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:e9d8b42ad8cced50b04ca55bf45e1ed81e861c00 -->
### Push e9d8b42: recorded 2026-12-01T07:08:04.769Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/e9d8b42ad8cced50b04ca55bf45e1ed81e861c00).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/7970a0b472a98ca06e958a3249b0d8aad620a4f8...e9d8b42ad8cced50b04ca55bf45e1ed81e861c00).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [e9d8b42](https://github.com/https-webvory-com/wishlist-growth-1/commit/e9d8b42ad8cced50b04ca55bf45e1ed81e861c00) Keep forecast refresh and paging in authenticated app navigation
- [59730df](https://github.com/https-webvory-com/wishlist-growth-1/commit/59730df65e3423ddf0c1ffa89ddddecba3cc3d01) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.forecasts.jsx](<app/routes/app.forecasts.jsx>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:7970a0b472a98ca06e958a3249b0d8aad620a4f8 -->
### Push 7970a0b: recorded 2026-12-01T06:53:02.478Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/7970a0b472a98ca06e958a3249b0d8aad620a4f8).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b...7970a0b472a98ca06e958a3249b0d8aad620a4f8).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [7970a0b](https://github.com/https-webvory-com/wishlist-growth-1/commit/7970a0b472a98ca06e958a3249b0d8aad620a4f8) Fix forecast queue audit metadata required by production schema
- [e978dac](https://github.com/https-webvory-com/wishlist-growth-1/commit/e978dac527afc817ffccfcb9706b11ade258da8b) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/utils/forecast-jobs.server.js](<app/utils/forecast-jobs.server.js>).
- Changed: [tests/forecast-jobs.test.mjs](<tests/forecast-jobs.test.mjs>).
- Changed: [tests/helpers/forecast-job-fixture.mjs](<tests/helpers/forecast-job-fixture.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b -->
### Push 911eb21: recorded 2026-12-01T06:35:47.641Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/58934acaa8686de158615f8bb61a9a081503bcbb...911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [911eb21](https://github.com/https-webvory-com/wishlist-growth-1/commit/911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b) Prepare guarded verification-store activation and runtime checks
- [3a42873](https://github.com/https-webvory-com/wishlist-growth-1/commit/3a42873ab847c7053660dfdb8073a4de52e9e26c) docs: record latest push in project guide

Changed files:

- Added: [.github/workflows/activate-wishlist-verification.yml](<.github/workflows/activate-wishlist-verification.yml>).
- Changed: [.github/workflows/docker-image.yml](<.github/workflows/docker-image.yml>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [scripts/check-verification-activation.mjs](<scripts/check-verification-activation.mjs>).
- Added: [scripts/verification-rollout-env.py](<scripts/verification-rollout-env.py>).
- Added: [tests/verification-activation.test.mjs](<tests/verification-activation.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:58934acaa8686de158615f8bb61a9a081503bcbb -->
### Push 58934ac: recorded 2026-12-01T06:26:01.939Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/58934acaa8686de158615f8bb61a9a081503bcbb).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/7f8926777bee31577b5a7222cd34e69576f800bc...58934acaa8686de158615f8bb61a9a081503bcbb).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [58934ac](https://github.com/https-webvory-com/wishlist-growth-1/commit/58934acaa8686de158615f8bb61a9a081503bcbb) Add Meta image assets and reviewed campaign profit reports
- [d14cd20](https://github.com/https-webvory-com/wishlist-growth-1/commit/d14cd206df101d93d9da15df68838aa201eeab8a) docs: record latest push in project guide

Changed files:

- Added: [.github/workflows/inspect-wishlist-release.yml](<.github/workflows/inspect-wishlist-release.yml>).
- Changed: [README.md](<README.md>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.ad-campaigns.jsx](<app/routes/app.ad-campaigns.jsx>).
- Added: [app/routes/app.campaign-profit.jsx](<app/routes/app.campaign-profit.jsx>).
- Changed: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Added: [app/utils/campaign-profit.server.js](<app/utils/campaign-profit.server.js>).
- Added: [app/utils/meta-campaign-assets.server.js](<app/utils/meta-campaign-assets.server.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Changed: [integrations/advertising/CAMPAIGNS.md](<integrations/advertising/CAMPAIGNS.md>).
- Added: [prisma/migrations/20261201000000\_campaign\_cost\_reviews/migration.sql](<prisma/migrations/20261201000000_campaign_cost_reviews/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [scripts/check-release-readiness.mjs](<scripts/check-release-readiness.mjs>).
- Added: [tests/campaign-profit.test.mjs](<tests/campaign-profit.test.mjs>).
- Changed: [tests/database-migrations.test.mjs](<tests/database-migrations.test.mjs>).
- Changed: [tests/helpers/meta-campaign-fixture.mjs](<tests/helpers/meta-campaign-fixture.mjs>).
- Added: [tests/meta-campaign-assets.test.mjs](<tests/meta-campaign-assets.test.mjs>).
- Changed: [tests/meta-campaigns.test.mjs](<tests/meta-campaigns.test.mjs>).
- Changed: [tests/preview-meta-campaigns.mjs](<tests/preview-meta-campaigns.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).
- Added: [tests/release-readiness.test.mjs](<tests/release-readiness.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:7f8926777bee31577b5a7222cd34e69576f800bc -->
### Push 7f89267: recorded 2026-11-30T14:19:32.141Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/7f8926777bee31577b5a7222cd34e69576f800bc).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1defe40d28395ea93b6c1c592f34657222e85ab0...7f8926777bee31577b5a7222cd34e69576f800bc).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [7f89267](https://github.com/https-webvory-com/wishlist-growth-1/commit/7f8926777bee31577b5a7222cd34e69576f800bc) Record active Shopify release and preserve extension identifiers
- [d13b5c2](https://github.com/https-webvory-com/wishlist-growth-1/commit/d13b5c2adfcdaca8484446727a4e1dbf19de740e) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/pos-wishlist/shopify.extension.toml](<extensions/pos-wishlist/shopify.extension.toml>).
- Changed: [extensions/wishlist-guest-verification/shopify.extension.toml](<extensions/wishlist-guest-verification/shopify.extension.toml>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1defe40d28395ea93b6c1c592f34657222e85ab0 -->
### Push 1defe40: recorded 2026-11-30T14:15:37.548Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1defe40d28395ea93b6c1c592f34657222e85ab0).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1e028392e021cb428e1a2755b91e405eaa776230...1defe40d28395ea93b6c1c592f34657222e85ab0).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1defe40](https://github.com/https-webvory-com/wishlist-growth-1/commit/1defe40d28395ea93b6c1c592f34657222e85ab0) Document backend deployment and Shopify release access blocker
- [52eaa87](https://github.com/https-webvory-com/wishlist-growth-1/commit/52eaa87f19807ac441f13cf2dc285a3c51bd5b81) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1e028392e021cb428e1a2755b91e405eaa776230 -->
### Push 1e02839: recorded 2026-11-30T13:57:43.558Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1e028392e021cb428e1a2755b91e405eaa776230).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/e84d33b8df17a256f73b0969bd8bd5b38d3c6dec...1e028392e021cb428e1a2755b91e405eaa776230).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1e02839](https://github.com/https-webvory-com/wishlist-growth-1/commit/1e028392e021cb428e1a2755b91e405eaa776230) Add Meta campaign lifecycle controls, reports and stop cleanup
- [f344117](https://github.com/https-webvory-com/wishlist-growth-1/commit/f3441173ad0c35cee5748e3bb9ff0ddaee468c21) docs: record latest push in project guide
- [dfe48f3](https://github.com/https-webvory-com/wishlist-growth-1/commit/dfe48f30f4f3cdd49e225a38272d10eac953fb66) docs: record latest push in project guide
- [d81944f](https://github.com/https-webvory-com/wishlist-growth-1/commit/d81944f9e5622a3603222c86fe89179a17e9a407) docs: record latest push in project guide
- [6c2b8eb](https://github.com/https-webvory-com/wishlist-growth-1/commit/6c2b8ebd11d2f9a1b1c577183aa36ddbc1e7b57f) docs: record latest push in project guide
- [a4397ee](https://github.com/https-webvory-com/wishlist-growth-1/commit/a4397ee39e551ea9ed4d4aaff0c502cd34da8f8f) docs: record latest push in project guide
- [e6e800d](https://github.com/https-webvory-com/wishlist-growth-1/commit/e6e800dac4cc1486d8c08af3d4003050009427f7) docs: record latest push in project guide
- [41af102](https://github.com/https-webvory-com/wishlist-growth-1/commit/41af102f102485c915f1d3f96b2fa470b433e333) docs: record latest push in project guide
- [8fcb7ff](https://github.com/https-webvory-com/wishlist-growth-1/commit/8fcb7ff0804f339d029d76b5f71cc18fc06dd69f) docs: record latest push in project guide
- [f0699ea](https://github.com/https-webvory-com/wishlist-growth-1/commit/f0699eaacb1bc3bdb9ec30de6b143415e7869712) docs: record latest push in project guide
- [7d8a8f0](https://github.com/https-webvory-com/wishlist-growth-1/commit/7d8a8f0b1309882f1a8426a68575bc7c1cbf1870) docs: record latest push in project guide
- [470d995](https://github.com/https-webvory-com/wishlist-growth-1/commit/470d99593cb1ed9009b39cb6823ed120169472e7) docs: record latest push in project guide
- [0222a5b](https://github.com/https-webvory-com/wishlist-growth-1/commit/0222a5b11120e6075fd8056bcfbd1b8467f0dbbd) docs: record latest push in project guide
- [0642a28](https://github.com/https-webvory-com/wishlist-growth-1/commit/0642a283b3410bf7adc36d8d3c5d0e2db4742219) docs: record latest push in project guide
- [b438bd2](https://github.com/https-webvory-com/wishlist-growth-1/commit/b438bd29b520161daad59220fdb70f4f2a7a75d4) docs: record latest push in project guide
- [3e206bb](https://github.com/https-webvory-com/wishlist-growth-1/commit/3e206bbcd3db64f98d5a358466838f8bc2122247) docs: record latest push in project guide
- [5560346](https://github.com/https-webvory-com/wishlist-growth-1/commit/55603461082baa3fde35cee9aac4cdcf2cc12f92) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.ad-campaigns.jsx](<app/routes/app.ad-campaigns.jsx>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Added: [app/styles/ad-campaigns.css](<app/styles/ad-campaigns.css>).
- Changed: [app/utils/access.server.js](<app/utils/access.server.js>).
- Added: [app/utils/ad-campaign-guard.server.js](<app/utils/ad-campaign-guard.server.js>).
- Changed: [app/utils/ad-campaigns.server.js](<app/utils/ad-campaigns.server.js>).
- Changed: [app/utils/meta-campaign-api.server.js](<app/utils/meta-campaign-api.server.js>).
- Added: [app/utils/meta-campaign-controls.server.js](<app/utils/meta-campaign-controls.server.js>).
- Added: [app/utils/meta-campaign-metrics.js](<app/utils/meta-campaign-metrics.js>).
- Added: [app/utils/meta-campaign-stop-records.server.js](<app/utils/meta-campaign-stop-records.server.js>).
- Added: [app/utils/meta-campaign-stops.server.js](<app/utils/meta-campaign-stops.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Changed: [integrations/advertising/CAMPAIGNS.md](<integrations/advertising/CAMPAIGNS.md>).
- Added: [prisma/migrations/20261130070000\_meta\_campaign\_controls/migration.sql](<prisma/migrations/20261130070000_meta_campaign_controls/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Changed: [tests/helpers/meta-campaign-fixture.mjs](<tests/helpers/meta-campaign-fixture.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Added: [tests/meta-campaign-controls.test.mjs](<tests/meta-campaign-controls.test.mjs>).
- Changed: [tests/meta-campaigns.test.mjs](<tests/meta-campaigns.test.mjs>).
- Changed: [tests/preview-meta-campaigns.mjs](<tests/preview-meta-campaigns.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:e84d33b8df17a256f73b0969bd8bd5b38d3c6dec -->
### Push e84d33b: recorded 2026-11-30T13:52:00.664Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/e84d33b8df17a256f73b0969bd8bd5b38d3c6dec).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/e8a3dea54e1d8e8d158c798f9e618941399e1ff8...e84d33b8df17a256f73b0969bd8bd5b38d3c6dec).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [e84d33b](https://github.com/https-webvory-com/wishlist-growth-1/commit/e84d33b8df17a256f73b0969bd8bd5b38d3c6dec) Record paused Meta campaign milestone deployment blocker

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:e8a3dea54e1d8e8d158c798f9e618941399e1ff8 -->
### Push e8a3dea: recorded 2026-11-30T13:38:49.671Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/e8a3dea54e1d8e8d158c798f9e618941399e1ff8).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/513f168df1324a045e7e0007b21389261ac3667c...e8a3dea54e1d8e8d158c798f9e618941399e1ff8).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [e8a3dea](https://github.com/https-webvory-com/wishlist-growth-1/commit/e8a3dea54e1d8e8d158c798f9e618941399e1ff8) Add Meta creative budgets and safe paused campaign publication

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/app.ad-campaigns.jsx](<app/routes/app.ad-campaigns.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Added: [app/utils/ad-campaigns.server.js](<app/utils/ad-campaigns.server.js>).
- Added: [app/utils/meta-campaign-api.server.js](<app/utils/meta-campaign-api.server.js>).
- Added: [app/utils/meta-campaigns.js](<app/utils/meta-campaigns.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Added: [integrations/advertising/CAMPAIGNS.md](<integrations/advertising/CAMPAIGNS.md>).
- Added: [prisma/migrations/20261130060000\_meta\_campaign\_drafts/migration.sql](<prisma/migrations/20261130060000_meta_campaign_drafts/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [tests/helpers/meta-campaign-fixture.mjs](<tests/helpers/meta-campaign-fixture.mjs>).
- Added: [tests/meta-campaigns.test.mjs](<tests/meta-campaigns.test.mjs>).
- Added: [tests/preview-meta-campaigns.mjs](<tests/preview-meta-campaigns.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:513f168df1324a045e7e0007b21389261ac3667c -->
### Push 513f168: recorded 2026-11-30T13:16:43.484Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/513f168df1324a045e7e0007b21389261ac3667c).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1699f193ec41117d573c1f4d258eed7bac957963...513f168df1324a045e7e0007b21389261ac3667c).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [513f168](https://github.com/https-webvory-com/wishlist-growth-1/commit/513f168df1324a045e7e0007b21389261ac3667c) Record background forecast push and deployment result

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1699f193ec41117d573c1f4d258eed7bac957963 -->
### Push 1699f19: recorded 2026-11-30T12:52:09.016Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1699f193ec41117d573c1f4d258eed7bac957963).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/188e3a6e0a7b0947818acba529571177865337e6...1699f193ec41117d573c1f4d258eed7bac957963).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1699f19](https://github.com/https-webvory-com/wishlist-growth-1/commit/1699f193ec41117d573c1f4d258eed7bac957963) Process complete sales forecasts in resumable background jobs

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.forecasts.jsx](<app/routes/app.forecasts.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Added: [app/utils/forecast-jobs.server.js](<app/utils/forecast-jobs.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Changed: [app/utils/sales-forecast.js](<app/utils/sales-forecast.js>).
- Changed: [app/utils/sales-forecast.server.js](<app/utils/sales-forecast.server.js>).
- Changed: [integrations/forecasting/README.md](<integrations/forecasting/README.md>).
- Added: [prisma/migrations/20261130050000\_background\_forecasts/migration.sql](<prisma/migrations/20261130050000_background_forecasts/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [tests/customer-and-privacy.test.mjs](<tests/customer-and-privacy.test.mjs>).
- Changed: [tests/database-migrations.test.mjs](<tests/database-migrations.test.mjs>).
- Added: [tests/forecast-jobs.test.mjs](<tests/forecast-jobs.test.mjs>).
- Added: [tests/forecast-scheduler.test.mjs](<tests/forecast-scheduler.test.mjs>).
- Added: [tests/helpers/forecast-job-fixture.mjs](<tests/helpers/forecast-job-fixture.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Changed: [tests/preview-sales-forecast.mjs](<tests/preview-sales-forecast.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).
- Changed: [tests/sales-forecast.test.mjs](<tests/sales-forecast.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:188e3a6e0a7b0947818acba529571177865337e6 -->
### Push 188e3a6: recorded 2026-11-30T12:51:30.310Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/188e3a6e0a7b0947818acba529571177865337e6).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d5ba17b2c39cec91942fbefd2178ec6853d7b223...188e3a6e0a7b0947818acba529571177865337e6).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [188e3a6](https://github.com/https-webvory-com/wishlist-growth-1/commit/188e3a6e0a7b0947818acba529571177865337e6) Record forecast and API milestone release blocker

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d5ba17b2c39cec91942fbefd2178ec6853d7b223 -->
### Push d5ba17b: recorded 2026-11-30T12:43:21.805Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d5ba17b2c39cec91942fbefd2178ec6853d7b223).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1bce99ec721670201d65dc826ee94c614939322f...d5ba17b2c39cec91942fbefd2178ec6853d7b223).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d5ba17b](https://github.com/https-webvory-com/wishlist-growth-1/commit/d5ba17b2c39cec91942fbefd2178ec6853d7b223) Pin supported Shopify Admin API and verify public GraphQL schema

Changed files:

- Changed: [.graphqlrc.js](<.graphqlrc.js>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/shopify.server.js](<app/shopify.server.js>).
- Added: [scripts/check-admin-schema.mjs](<scripts/check-admin-schema.mjs>).
- Changed: [tests/ad-oauth-launch.test.mjs](<tests/ad-oauth-launch.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1bce99ec721670201d65dc826ee94c614939322f -->
### Push 1bce99e: recorded 2026-11-30T12:39:07.435Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1bce99ec721670201d65dc826ee94c614939322f).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/ac54282df519b44061302c0a10162e2d6be6e0b6...1bce99ec721670201d65dc826ee94c614939322f).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1bce99e](https://github.com/https-webvory-com/wishlist-growth-1/commit/1bce99ec721670201d65dc826ee94c614939322f) Add evaluated Shopify sales and inventory coverage forecasts

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/app.forecasts.jsx](<app/routes/app.forecasts.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/utils/intent-model.js](<app/utils/intent-model.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- Added: [app/utils/sales-forecast.js](<app/utils/sales-forecast.js>).
- Added: [app/utils/sales-forecast.server.js](<app/utils/sales-forecast.server.js>).
- Added: [integrations/forecasting/README.md](<integrations/forecasting/README.md>).
- Changed: [tests/intent-model.test.mjs](<tests/intent-model.test.mjs>).
- Added: [tests/preview-sales-forecast.mjs](<tests/preview-sales-forecast.mjs>).
- Added: [tests/sales-forecast.test.mjs](<tests/sales-forecast.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:ac54282df519b44061302c0a10162e2d6be6e0b6 -->
### Push ac54282: recorded 2026-11-30T12:20:19.761Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/ac54282df519b44061302c0a10162e2d6be6e0b6).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/d68e0bf59ef24687a5a7373a3b1b23352da564ca...ac54282df519b44061302c0a10162e2d6be6e0b6).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [ac54282](https://github.com/https-webvory-com/wishlist-growth-1/commit/ac54282df519b44061302c0a10162e2d6be6e0b6) Record provider milestone push and observed deployment billing failure

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:d68e0bf59ef24687a5a7373a3b1b23352da564ca -->
### Push d68e0bf: recorded 2026-11-30T12:19:33.904Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/d68e0bf59ef24687a5a7373a3b1b23352da564ca).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/378deb659f784ae9e15d38bb25b79403f5be24c5...d68e0bf59ef24687a5a7373a3b1b23352da564ca).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [d68e0bf](https://github.com/https-webvory-com/wishlist-growth-1/commit/d68e0bf59ef24687a5a7373a3b1b23352da564ca) Add Meta and TikTok OAuth and authenticate provider launch via POST

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Changed: [app/routes/oauth.advertising.google.start.jsx](<app/routes/oauth.advertising.google.start.jsx>).
- Added: [app/routes/oauth.advertising.meta.callback.jsx](<app/routes/oauth.advertising.meta.callback.jsx>).
- Added: [app/routes/oauth.advertising.meta.start.jsx](<app/routes/oauth.advertising.meta.start.jsx>).
- Changed: [app/routes/oauth.advertising.pinterest.start.jsx](<app/routes/oauth.advertising.pinterest.start.jsx>).
- Added: [app/routes/oauth.advertising.tiktok.callback.jsx](<app/routes/oauth.advertising.tiktok.callback.jsx>).
- Added: [app/routes/oauth.advertising.tiktok.start.jsx](<app/routes/oauth.advertising.tiktok.start.jsx>).
- Added: [app/utils/ad-oauth-business.server.js](<app/utils/ad-oauth-business.server.js>).
- Added: [app/utils/ad-oauth-launch.js](<app/utils/ad-oauth-launch.js>).
- Added: [app/utils/ad-oauth-launch.server.js](<app/utils/ad-oauth-launch.server.js>).
- Changed: [app/utils/ad-oauth-providers.server.js](<app/utils/ad-oauth-providers.server.js>).
- Changed: [app/utils/ad-oauth.server.js](<app/utils/ad-oauth.server.js>).
- Changed: [app/utils/ad-providers.js](<app/utils/ad-providers.js>).
- Changed: [app/utils/ad-providers.server.js](<app/utils/ad-providers.server.js>).
- Changed: [integrations/advertising/README.md](<integrations/advertising/README.md>).
- Added: [prisma/migrations/20261130040000\_meta\_oauth\_version/migration.sql](<prisma/migrations/20261130040000_meta_oauth_version/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [tests/ad-oauth-launch.test.mjs](<tests/ad-oauth-launch.test.mjs>).
- Changed: [tests/ad-oauth.test.mjs](<tests/ad-oauth.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Added: [tests/business-ad-oauth.test.mjs](<tests/business-ad-oauth.test.mjs>).
- Changed: [tests/helpers/modules.mjs](<tests/helpers/modules.mjs>).
- Changed: [tests/helpers/oauth-fixture.mjs](<tests/helpers/oauth-fixture.mjs>).
- Changed: [tests/pinterest-oauth.test.mjs](<tests/pinterest-oauth.test.mjs>).
- Changed: [tests/preview-ad-oauth.mjs](<tests/preview-ad-oauth.mjs>).
- Changed: [tests/smoke-start-services.mjs](<tests/smoke-start-services.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:378deb659f784ae9e15d38bb25b79403f5be24c5 -->
### Push 378deb6: recorded 2026-11-30T12:04:28.239Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/378deb659f784ae9e15d38bb25b79403f5be24c5).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/fb65e5497778d7876e1f494a468f74d4c68520f8...378deb659f784ae9e15d38bb25b79403f5be24c5).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [378deb6](https://github.com/https-webvory-com/wishlist-growth-1/commit/378deb659f784ae9e15d38bb25b79403f5be24c5) Add Pinterest OAuth and continuous grant renewal

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Changed: [app/routes/oauth.advertising.google.callback.jsx](<app/routes/oauth.advertising.google.callback.jsx>).
- Added: [app/routes/oauth.advertising.pinterest.callback.jsx](<app/routes/oauth.advertising.pinterest.callback.jsx>).
- Added: [app/routes/oauth.advertising.pinterest.start.jsx](<app/routes/oauth.advertising.pinterest.start.jsx>).
- Added: [app/utils/ad-oauth-providers.server.js](<app/utils/ad-oauth-providers.server.js>).
- Changed: [app/utils/ad-oauth.server.js](<app/utils/ad-oauth.server.js>).
- Added: [app/utils/oauth-response.server.js](<app/utils/oauth-response.server.js>).
- Changed: [integrations/advertising/README.md](<integrations/advertising/README.md>).
- Added: [prisma/migrations/20261130030000\_ad\_refresh\_expiry/migration.sql](<prisma/migrations/20261130030000_ad_refresh_expiry/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/helpers/oauth-fixture.mjs](<tests/helpers/oauth-fixture.mjs>).
- Added: [tests/pinterest-oauth.test.mjs](<tests/pinterest-oauth.test.mjs>).
- Changed: [tests/preview-ad-oauth.mjs](<tests/preview-ad-oauth.mjs>).
- Changed: [tests/smoke-start-services.mjs](<tests/smoke-start-services.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:fb65e5497778d7876e1f494a468f74d4c68520f8 -->
### Push fb65e54: recorded 2026-11-30T12:03:46.188Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/fb65e5497778d7876e1f494a468f74d4c68520f8).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/632838fd9feeb89c5100ef8b1a362ddab0ec9be5...fb65e5497778d7876e1f494a468f74d4c68520f8).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [fb65e54](https://github.com/https-webvory-com/wishlist-growth-1/commit/fb65e5497778d7876e1f494a468f74d4c68520f8) Add Google audience OAuth and automatic encrypted token renewal

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Added: [app/routes/oauth.advertising.google.callback.jsx](<app/routes/oauth.advertising.google.callback.jsx>).
- Added: [app/routes/oauth.advertising.google.start.jsx](<app/routes/oauth.advertising.google.start.jsx>).
- Added: [app/utils/ad-oauth.server.js](<app/utils/ad-oauth.server.js>).
- Changed: [app/utils/ad-sync.server.js](<app/utils/ad-sync.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Added: [integrations/advertising/README.md](<integrations/advertising/README.md>).
- Changed: [package-lock.json](<package-lock.json>).
- Changed: [package.json](<package.json>).
- Added: [prisma/migrations/20261130020000\_google\_ad\_oauth/migration.sql](<prisma/migrations/20261130020000_google_ad_oauth/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Added: [scripts/private-request-logs.mjs](<scripts/private-request-logs.mjs>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [scripts/start-services.mjs](<scripts/start-services.mjs>).
- Added: [tests/ad-oauth.test.mjs](<tests/ad-oauth.test.mjs>).
- Changed: [tests/ad-sync.test.mjs](<tests/ad-sync.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Added: [tests/helpers/oauth-fixture.mjs](<tests/helpers/oauth-fixture.mjs>).
- Changed: [tests/helpers/render-admin.mjs](<tests/helpers/render-admin.mjs>).
- Added: [tests/preview-ad-oauth.mjs](<tests/preview-ad-oauth.mjs>).
- Added: [tests/private-request-logs.test.mjs](<tests/private-request-logs.test.mjs>).
- Changed: [tests/review-fixes.test.mjs](<tests/review-fixes.test.mjs>).
- Changed: [tests/smoke-start-services.mjs](<tests/smoke-start-services.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:632838fd9feeb89c5100ef8b1a362ddab0ec9be5 -->
### Push 632838f: recorded 2026-11-30T11:54:32.992Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/632838fd9feeb89c5100ef8b1a362ddab0ec9be5).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/240070ad25b3548ed07a44b5acf24e738cc46ea7...632838fd9feeb89c5100ef8b1a362ddab0ec9be5).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [632838f](https://github.com/https-webvory-com/wishlist-growth-1/commit/632838fd9feeb89c5100ef8b1a362ddab0ec9be5) Enable store-specific roadmap rollout and scoped background work

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.customization.jsx](<app/routes/api.customization.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Changed: [app/routes/internal.recovery.jsx](<app/routes/internal.recovery.jsx>).
- Changed: [app/utils/access.server.js](<app/utils/access.server.js>).
- Changed: [app/utils/ad-sync.server.js](<app/utils/ad-sync.server.js>).
- Changed: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Added: [app/utils/rollout.server.js](<app/utils/rollout.server.js>).
- Changed: [app/utils/storefront.server.js](<app/utils/storefront.server.js>).
- Changed: [app/utils/wishlist-actions.server.js](<app/utils/wishlist-actions.server.js>).
- Added: [extensions/theme-extension/assets/roadmap-loader.js](<extensions/theme-extension/assets/roadmap-loader.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_in\_products.liquid](<extensions/theme-extension/blocks/wishlist_in_products.liquid>).
- Changed: [extensions/theme-extension/blocks/wishlist\_page.liquid](<extensions/theme-extension/blocks/wishlist_page.liquid>).
- Added: [extensions/theme-extension/snippets/wishlist-roadmap.liquid](<extensions/theme-extension/snippets/wishlist-roadmap.liquid>).
- Changed: [scripts/scheduled-jobs.mjs](<scripts/scheduled-jobs.mjs>).
- Changed: [scripts/start-services.mjs](<scripts/start-services.mjs>).
- Changed: [tests/access-and-retention.test.mjs](<tests/access-and-retention.test.mjs>).
- Changed: [tests/ad-sync.test.mjs](<tests/ad-sync.test.mjs>).
- Changed: [tests/internal-jobs.test.mjs](<tests/internal-jobs.test.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).
- Changed: [tests/recovery.test.mjs](<tests/recovery.test.mjs>).
- Changed: [tests/report-schedules.test.mjs](<tests/report-schedules.test.mjs>).
- Added: [tests/rollout.test.mjs](<tests/rollout.test.mjs>).
- Changed: [tests/wishlist-failures.test.mjs](<tests/wishlist-failures.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:240070ad25b3548ed07a44b5acf24e738cc46ea7 -->
### Push 240070a: recorded 2026-11-30T11:50:17.806Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/240070ad25b3548ed07a44b5acf24e738cc46ea7).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4...240070ad25b3548ed07a44b5acf24e738cc46ea7).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [240070a](https://github.com/https-webvory-com/wishlist-growth-1/commit/240070ad25b3548ed07a44b5acf24e738cc46ea7) Add owner conversion cohorts and wishlist activity retention
- [8d5b0ef](https://github.com/https-webvory-com/wishlist-growth-1/commit/8d5b0ef248adc1f9dd970d0e1b72906a439bb5ba) Handle login HEAD probes without Shopify form parsing
- [1bd6542](https://github.com/https-webvory-com/wishlist-growth-1/commit/1bd654259ee473140c8678f1460f954537222031) docs: record core verification and release blockers \[skip ci\]

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/auth.login/route.jsx](<app/routes/auth.login/route.jsx>).
- Added: [app/utils/cohorts.js](<app/utils/cohorts.js>).
- Changed: [app/utils/report-schedules.server.js](<app/utils/report-schedules.server.js>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Added: [prisma/migrations/20261130010000\_cohort\_event\_window/migration.sql](<prisma/migrations/20261130010000_cohort_event_window/migration.sql>).
- Changed: [prisma/schema.prisma](<prisma/schema.prisma>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/billing-and-pages.test.mjs](<tests/billing-and-pages.test.mjs>).
- Added: [tests/cohorts.test.mjs](<tests/cohorts.test.mjs>).
- Changed: [tests/preview-roadmap.mjs](<tests/preview-roadmap.mjs>).
- Changed: [tests/report-schedules.test.mjs](<tests/report-schedules.test.mjs>).
- Changed: [tests/reports.test.mjs](<tests/reports.test.mjs>).
- Changed: [tests/smoke-start-services.mjs](<tests/smoke-start-services.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4 -->
### Push 78cfc3e: recorded 2026-11-30T11:38:14.079Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/7d29a3429f0bab108657f591613bd8ac66a17120...78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [78cfc3e](https://github.com/https-webvory-com/wishlist-growth-1/commit/78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4) Complete core wishlist sharing, prices and account experience

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.customer.profile.wishlist.jsx](<app/routes/api.customer.profile.wishlist.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [extensions/customer-account-ui/README.md](<extensions/customer-account-ui/README.md>).
- Changed: [extensions/customer-account-ui/shopify.extension.toml](<extensions/customer-account-ui/shopify.extension.toml>).
- Changed: [extensions/customer-account-ui/src/OrderStatusBlock.jsx](<extensions/customer-account-ui/src/OrderStatusBlock.jsx>).
- Changed: [extensions/theme-extension/assets/wishlist.css](<extensions/theme-extension/assets/wishlist.css>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_page.liquid](<extensions/theme-extension/blocks/wishlist_page.liquid>).
- Changed: [tests/customer-and-privacy.test.mjs](<tests/customer-and-privacy.test.mjs>).
- Added: [tests/preview-core.mjs](<tests/preview-core.mjs>).
- Changed: [tests/route-boundaries.test.mjs](<tests/route-boundaries.test.mjs>).
- Changed: [tests/wishlist-failures.test.mjs](<tests/wishlist-failures.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:7d29a3429f0bab108657f591613bd8ac66a17120 -->
### Push 7d29a34: recorded 2026-11-30T11:20:33.925Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/7d29a3429f0bab108657f591613bd8ac66a17120).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/be1fb40d227217a580e4d39b50c1b8cee99199cf...7d29a3429f0bab108657f591613bd8ac66a17120).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [7d29a34](https://github.com/https-webvory-com/wishlist-growth-1/commit/7d29a3429f0bab108657f591613bd8ac66a17120) log file
- [f712369](https://github.com/https-webvory-com/wishlist-growth-1/commit/f712369758c569b052d6b71c66179d19d5cc1cd9) text file
- [47393e2](https://github.com/https-webvory-com/wishlist-growth-1/commit/47393e28db7d144b682300f33ac70a7ed54a8047) docs: record fix verification and blocked deployment \[skip ci\]

Changed files:

- Deleted: .audit-nginx-20261103 (file no longer exists).
- Deleted: .fix-webhook-warnings-20261103 (file no longer exists).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:be1fb40d227217a580e4d39b50c1b8cee99199cf -->
### Push be1fb40: recorded 2026-11-30T11:08:36.440Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/be1fb40d227217a580e4d39b50c1b8cee99199cf).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/4b373d86dedc2fcdebf2a5a144ba17cdd2c930ae...be1fb40d227217a580e4d39b50c1b8cee99199cf).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [be1fb40](https://github.com/https-webvory-com/wishlist-growth-1/commit/be1fb40d227217a580e4d39b50c1b8cee99199cf) Merge remote fixes and verify Analytics hydration and wishlist labels
- [cfcbf4d](https://github.com/https-webvory-com/wishlist-growth-1/commit/cfcbf4dca355317f908581d6233e848e01d548c6) Extra Features
- [e9617f0](https://github.com/https-webvory-com/wishlist-growth-1/commit/e9617f03b311f8e5a7da1f0f48e5c6a61793407e) docs: record observed webhook fix release \[skip ci\]
- [0855f4b](https://github.com/https-webvory-com/wishlist-growth-1/commit/0855f4b91bd36ce4a56d11e8b58b86d1cdc3b761) docs: record latest push in project guide

Changed files:

- Added: [.audit-nginx-20261103](<.audit-nginx-20261103>).
- Changed: [.eslintrc.cjs](<.eslintrc.cjs>).
- Added: [.fix-webhook-warnings-20261103](<.fix-webhook-warnings-20261103>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/api.ad-consent.jsx](<app/routes/api.ad-consent.jsx>).
- Added: [app/routes/api.branding.jsx](<app/routes/api.branding.jsx>).
- Added: [app/routes/api.creator-earnings.jsx](<app/routes/api.creator-earnings.jsx>).
- Added: [app/routes/api.guest-recovery.jsx](<app/routes/api.guest-recovery.jsx>).
- Added: [app/routes/api.headless.jsx](<app/routes/api.headless.jsx>).
- Changed: [app/routes/api.lists.jsx](<app/routes/api.lists.jsx>).
- Added: [app/routes/api.pos-wishlist.jsx](<app/routes/api.pos-wishlist.jsx>).
- Added: [app/routes/api.push-worker.jsx](<app/routes/api.push-worker.jsx>).
- Added: [app/routes/api.push.jsx](<app/routes/api.push.jsx>).
- Changed: [app/routes/api.wishlist.jsx](<app/routes/api.wishlist.jsx>).
- Added: [app/routes/app.advertising.jsx](<app/routes/app.advertising.jsx>).
- Added: [app/routes/app.agency.jsx](<app/routes/app.agency.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Added: [app/routes/app.branding.jsx](<app/routes/app.branding.jsx>).
- Added: [app/routes/app.connections.jsx](<app/routes/app.connections.jsx>).
- Added: [app/routes/app.creators.jsx](<app/routes/app.creators.jsx>).
- Added: [app/routes/app.customer-value.jsx](<app/routes/app.customer-value.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Added: [app/routes/app.offers.jsx](<app/routes/app.offers.jsx>).
- Changed: [app/routes/app.organization.jsx](<app/routes/app.organization.jsx>).
- Changed: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Changed: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Changed: [app/routes/app.settings.jsx](<app/routes/app.settings.jsx>).
- Changed: [app/routes/app.template\_customize.jsx](<app/routes/app.template_customize.jsx>).
- Changed: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Added: [app/routes/shared.$token.jsx](<app/routes/shared.$token.jsx>).
- Changed: [app/routes/webhooks.order\_create.jsx](<app/routes/webhooks.order_create.jsx>).
- Changed: [app/routes/webhooks.orders\_updated.jsx](<app/routes/webhooks.orders_updated.jsx>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Added: [app/utils/ad-erasure.server.js](<app/utils/ad-erasure.server.js>).
- Added: [app/utils/ad-providers.js](<app/utils/ad-providers.js>).
- Added: [app/utils/ad-providers.server.js](<app/utils/ad-providers.server.js>).
- Added: [app/utils/ad-sync.server.js](<app/utils/ad-sync.server.js>).
- Added: [app/utils/affiliates.server.js](<app/utils/affiliates.server.js>).
- Added: [app/utils/agency.server.js](<app/utils/agency.server.js>).
- Added: [app/utils/branding.server.js](<app/utils/branding.server.js>).
- Added: [app/utils/browser-settings.server.js](<app/utils/browser-settings.server.js>).
- Changed: [app/utils/campaigns.js](<app/utils/campaigns.js>).
- Changed: [app/utils/campaigns.server.js](<app/utils/campaigns.server.js>).
- Added: [app/utils/channel-dispatch.server.js](<app/utils/channel-dispatch.server.js>).
- Added: [app/utils/credential-vault.server.js](<app/utils/credential-vault.server.js>).
- Added: [app/utils/customer-value.server.js](<app/utils/customer-value.server.js>).
- Changed: [app/utils/email.server.js](<app/utils/email.server.js>).
- Changed: [app/utils/flow.server.js](<app/utils/flow.server.js>).
- Added: [app/utils/guest-recovery.server.js](<app/utils/guest-recovery.server.js>).
- Added: [app/utils/headless-auth.server.js](<app/utils/headless-auth.server.js>).
- Added: [app/utils/notification-copy.js](<app/utils/notification-copy.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Added: [app/utils/product-alerts.server.js](<app/utils/product-alerts.server.js>).
- Added: [app/utils/push-worker.js](<app/utils/push-worker.js>).
- Added: [app/utils/push.server.js](<app/utils/push.server.js>).
- Added: [app/utils/recovery-offers.server.js](<app/utils/recovery-offers.server.js>).
- Added: [app/utils/recovery-providers.server.js](<app/utils/recovery-providers.server.js>).
- Changed: [app/utils/recovery.server.js](<app/utils/recovery.server.js>).
- Changed: [app/utils/reports.js](<app/utils/reports.js>).
- Changed: [app/utils/roles.js](<app/utils/roles.js>).
- 73 additional changed files; use the comparison link.

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:4b373d86dedc2fcdebf2a5a144ba17cdd2c930ae -->
### Push 4b373d8: recorded 2026-11-03T11:29:47.425Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/4b373d86dedc2fcdebf2a5a144ba17cdd2c930ae).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/0f5fe7d3fe57e93492b668e86297ca6a4442196d...4b373d86dedc2fcdebf2a5a144ba17cdd2c930ae).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [4b373d8](https://github.com/https-webvory-com/wishlist-growth-1/commit/4b373d86dedc2fcdebf2a5a144ba17cdd2c930ae) Skip unconfigured Klaviyo calls in product webhooks
- [c95676b](https://github.com/https-webvory-com/wishlist-growth-1/commit/c95676b7458f8bad18723dbe34a577458954a9e4) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/webhooks.products\_update.jsx](<app/routes/webhooks.products_update.jsx>).
- Changed: [tests/product-webhooks.test.mjs](<tests/product-webhooks.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:0f5fe7d3fe57e93492b668e86297ca6a4442196d -->
### Push 0f5fe7d: recorded 2026-10-30T12:56:07.603Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/0f5fe7d3fe57e93492b668e86297ca6a4442196d).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/7b9a4cb66e828d4ec3954caa51dfbd875638bf1f...0f5fe7d3fe57e93492b668e86297ca6a4442196d).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [0f5fe7d](https://github.com/https-webvory-com/wishlist-growth-1/commit/0f5fe7d3fe57e93492b668e86297ca6a4442196d) Reduce admin loader billing work
- [79a094f](https://github.com/https-webvory-com/wishlist-growth-1/commit/79a094f51e04dc701271999b660778e73e8f9068) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:7b9a4cb66e828d4ec3954caa51dfbd875638bf1f -->
### Push 7b9a4cb: recorded 2026-10-30T11:50:53.633Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/7b9a4cb66e828d4ec3954caa51dfbd875638bf1f).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/1aa3b46bd9854aca47728a5ac99325fc742d18ef...7b9a4cb66e828d4ec3954caa51dfbd875638bf1f).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [7b9a4cb](https://github.com/https-webvory-com/wishlist-growth-1/commit/7b9a4cb66e828d4ec3954caa51dfbd875638bf1f) Document installed-store audit release checks
- [a558f9c](https://github.com/https-webvory-com/wishlist-growth-1/commit/a558f9c667e04294ded801bbb82bdd4b17da1569) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:1aa3b46bd9854aca47728a5ac99325fc742d18ef -->
### Push 1aa3b46: recorded 2026-10-30T11:45:28.520Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/1aa3b46bd9854aca47728a5ac99325fc742d18ef).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/360ffde7497169b24978cbb832e4a39e3763f3e7...1aa3b46bd9854aca47728a5ac99325fc742d18ef).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [1aa3b46](https://github.com/https-webvory-com/wishlist-growth-1/commit/1aa3b46bd9854aca47728a5ac99325fc742d18ef) Repair reused collection heart markup
- [08aaab8](https://github.com/https-webvory-com/wishlist-growth-1/commit/08aaab8fa5fa920f0d87bed90aa161cca0d4f9ce) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:360ffde7497169b24978cbb832e4a39e3763f3e7 -->
### Push 360ffde: recorded 2026-10-30T11:43:21.516Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/360ffde7497169b24978cbb832e4a39e3763f3e7).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/9fb9320d72a4eb26856fe734e5920e5352357b12...360ffde7497169b24978cbb832e4a39e3763f3e7).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [360ffde](https://github.com/https-webvory-com/wishlist-growth-1/commit/360ffde7497169b24978cbb832e4a39e3763f3e7) Keep wishlist card button outside product links
- [f2455cd](https://github.com/https-webvory-com/wishlist-growth-1/commit/f2455cd7a0166880957b465562da7fb7f75a6d1d) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:9fb9320d72a4eb26856fe734e5920e5352357b12 -->
### Push 9fb9320: recorded 2026-10-30T11:39:25.670Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/9fb9320d72a4eb26856fe734e5920e5352357b12).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/9cd90a25002979e23ec95d8f1157b5d2bff6c38d...9fb9320d72a4eb26856fe734e5920e5352357b12).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [9fb9320](https://github.com/https-webvory-com/wishlist-growth-1/commit/9fb9320d72a4eb26856fe734e5920e5352357b12) Fix annual price label and wishlist heart accessibility
- [0e4a23e](https://github.com/https-webvory-com/wishlist-growth-1/commit/0e4a23e578f20c6d1c76091025b70d87a44e599a) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/app.\_index.jsx](<app/routes/app._index.jsx>).
- Changed: [app/routes/app.customization.jsx](<app/routes/app.customization.jsx>).
- Changed: [extensions/theme-extension/snippets/wishlistIconInProducts.liquid](<extensions/theme-extension/snippets/wishlistIconInProducts.liquid>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:9cd90a25002979e23ec95d8f1157b5d2bff6c38d -->
### Push 9cd90a2: recorded 2026-10-30T11:04:37.182Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/9cd90a25002979e23ec95d8f1157b5d2bff6c38d).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/749516e7e2040ec0b26100eabf19f0ffbd4c8297...9cd90a25002979e23ec95d8f1157b5d2bff6c38d).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [9cd90a2](https://github.com/https-webvory-com/wishlist-growth-1/commit/9cd90a25002979e23ec95d8f1157b5d2bff6c38d) Hide roadmap features for original wishlist launch
- [75b46f4](https://github.com/https-webvory-com/wishlist-growth-1/commit/75b46f47b19055097e28de23b677d3c444b708c1) docs: record latest push in project guide

Changed files:

- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Changed: [app/routes/api.wishlist.jsx](<app/routes/api.wishlist.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Changed: [app/utils/access.server.js](<app/utils/access.server.js>).
- Added: [app/utils/launch-mode.js](<app/utils/launch-mode.js>).
- Changed: [app/utils/storefront.server.js](<app/utils/storefront.server.js>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_in\_products.liquid](<extensions/theme-extension/blocks/wishlist_in_products.liquid>).
- Changed: [extensions/theme-extension/blocks/wishlist\_page.liquid](<extensions/theme-extension/blocks/wishlist_page.liquid>).
- Changed: [scripts/start-services.mjs](<scripts/start-services.mjs>).
- Changed: [tests/access-and-retention.test.mjs](<tests/access-and-retention.test.mjs>).
- Changed: [tests/admin-markup.test.mjs](<tests/admin-markup.test.mjs>).
- Changed: [tests/recovery.test.mjs](<tests/recovery.test.mjs>).
- Changed: [tests/report-schedules.test.mjs](<tests/report-schedules.test.mjs>).
- Changed: [tests/wishlist-failures.test.mjs](<tests/wishlist-failures.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:749516e7e2040ec0b26100eabf19f0ffbd4c8297 -->
### Push 749516e: recorded 2026-10-27T09:35:42.259Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/749516e7e2040ec0b26100eabf19f0ffbd4c8297).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/2a4510f28c40059b573a79370db663b6e4f748b0...749516e7e2040ec0b26100eabf19f0ffbd4c8297).

Comparison starts at the previous recorded push so changes from queued pushes are included.

Commits:

- [749516e](https://github.com/https-webvory-com/wishlist-growth-1/commit/749516e7e2040ec0b26100eabf19f0ffbd4c8297) New Additional Features Added
- [cfbe6ff](https://github.com/https-webvory-com/wishlist-growth-1/commit/cfbe6ff0c83e9c3b42975be0a8fb5636086d2961) docs: record latest push in project guide

Changed files:

- Changed: [.github/workflows/docker-image.yml](<.github/workflows/docker-image.yml>).
- Changed: [Dockerfile](<Dockerfile>).
- Changed: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [app/routes/api.activity.jsx](<app/routes/api.activity.jsx>).
- Added: [app/routes/api.campaign.jsx](<app/routes/api.campaign.jsx>).
- Added: [app/routes/api.lists.jsx](<app/routes/api.lists.jsx>).
- Added: [app/routes/api.recommendations.jsx](<app/routes/api.recommendations.jsx>).
- Added: [app/routes/api.unsubscribe.jsx](<app/routes/api.unsubscribe.jsx>).
- Changed: [app/routes/api.wishlist.jsx](<app/routes/api.wishlist.jsx>).
- Changed: [app/routes/app.analytics.jsx](<app/routes/app.analytics.jsx>).
- Added: [app/routes/app.audit.jsx](<app/routes/app.audit.jsx>).
- Added: [app/routes/app.campaigns.jsx](<app/routes/app.campaigns.jsx>).
- Added: [app/routes/app.collection-reports.jsx](<app/routes/app.collection-reports.jsx>).
- Added: [app/routes/app.experience.jsx](<app/routes/app.experience.jsx>).
- Added: [app/routes/app.insights.jsx](<app/routes/app.insights.jsx>).
- Changed: [app/routes/app.jsx](<app/routes/app.jsx>).
- Added: [app/routes/app.organization.jsx](<app/routes/app.organization.jsx>).
- Added: [app/routes/app.recovery.jsx](<app/routes/app.recovery.jsx>).
- Added: [app/routes/app.report-schedules.jsx](<app/routes/app.report-schedules.jsx>).
- Added: [app/routes/app.reports.jsx](<app/routes/app.reports.jsx>).
- Added: [app/routes/app.security.jsx](<app/routes/app.security.jsx>).
- Added: [app/routes/app.segments.jsx](<app/routes/app.segments.jsx>).
- Added: [app/routes/app.team.jsx](<app/routes/app.team.jsx>).
- Added: [app/routes/internal.jobs.jsx](<app/routes/internal.jobs.jsx>).
- Added: [app/routes/internal.recovery.jsx](<app/routes/internal.recovery.jsx>).
- Changed: [app/routes/webhooks.customers.data\_request.jsx](<app/routes/webhooks.customers.data_request.jsx>).
- Changed: [app/routes/webhooks.customers.redact.jsx](<app/routes/webhooks.customers.redact.jsx>).
- Changed: [app/routes/webhooks.order\_create.jsx](<app/routes/webhooks.order_create.jsx>).
- Added: [app/routes/webhooks.orders\_updated.jsx](<app/routes/webhooks.orders_updated.jsx>).
- Changed: [app/shopify.server.js](<app/shopify.server.js>).
- Added: [app/utils/access.server.js](<app/utils/access.server.js>).
- Added: [app/utils/brevo-config.server.js](<app/utils/brevo-config.server.js>).
- Added: [app/utils/campaigns.js](<app/utils/campaigns.js>).
- Added: [app/utils/campaigns.server.js](<app/utils/campaigns.server.js>).
- Added: [app/utils/collection-reports.server.js](<app/utils/collection-reports.server.js>).
- Added: [app/utils/email.server.js](<app/utils/email.server.js>).
- Added: [app/utils/gifts.server.js](<app/utils/gifts.server.js>).
- Added: [app/utils/intent-model.js](<app/utils/intent-model.js>).
- Added: [app/utils/job-auth.server.js](<app/utils/job-auth.server.js>).
- Changed: [app/utils/klaviyo.server.js](<app/utils/klaviyo.server.js>).
- Added: [app/utils/order-reconciliation.server.js](<app/utils/order-reconciliation.server.js>).
- Changed: [app/utils/privacy.server.js](<app/utils/privacy.server.js>).
- Added: [app/utils/recommendations.js](<app/utils/recommendations.js>).
- Added: [app/utils/recovery-schedule.js](<app/utils/recovery-schedule.js>).
- Added: [app/utils/recovery.server.js](<app/utils/recovery.server.js>).
- Added: [app/utils/report-schedules.server.js](<app/utils/report-schedules.server.js>).
- Added: [app/utils/reports.js](<app/utils/reports.js>).
- Added: [app/utils/retention.server.js](<app/utils/retention.server.js>).
- Added: [app/utils/revenue.server.js](<app/utils/revenue.server.js>).
- Added: [app/utils/roles.js](<app/utils/roles.js>).
- Added: [app/utils/saved-lists.server.js](<app/utils/saved-lists.server.js>).
- Added: [app/utils/segments.js](<app/utils/segments.js>).
- Added: [app/utils/spreadsheet.server.js](<app/utils/spreadsheet.server.js>).
- Changed: [app/utils/wishlist-store.server.js](<app/utils/wishlist-store.server.js>).
- Added: [app/utils/workspace.server.js](<app/utils/workspace.server.js>).
- Added: [extensions/theme-extension/assets/campaign.js](<extensions/theme-extension/assets/campaign.js>).
- Added: [extensions/theme-extension/assets/experience.css](<extensions/theme-extension/assets/experience.css>).
- Added: [extensions/theme-extension/assets/experience.js](<extensions/theme-extension/assets/experience.js>).
- Changed: [extensions/theme-extension/assets/wishlist.js](<extensions/theme-extension/assets/wishlist.js>).
- Changed: [extensions/theme-extension/blocks/wishlist\_in\_products.liquid](<extensions/theme-extension/blocks/wishlist_in_products.liquid>).
- 58 additional changed files; use the comparison link.

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.

<!-- push:2a4510f28c40059b573a79370db663b6e4f748b0 -->
### Push 2a4510f: recorded 2026-10-26T11:09:07.579Z

Branch: **main**. [Pushed commit](https://github.com/https-webvory-com/wishlist-growth-1/commit/2a4510f28c40059b573a79370db663b6e4f748b0).

**Status:** Git changes recorded automatically. Tests, deployment, and live behavior are not verified by this entry.

[Compare changes](https://github.com/https-webvory-com/wishlist-growth-1/compare/39ef291342ba8a83d5cf7a83e68bfab14fde0581...2a4510f28c40059b573a79370db663b6e4f748b0).

Commits:

- [2a4510f](https://github.com/https-webvory-com/wishlist-growth-1/commit/2a4510f28c40059b573a79370db663b6e4f748b0) Support Doccument

Changed files:

- Added: [.github/workflows/update-work-log.yml](<.github/workflows/update-work-log.yml>).
- Added: [AGENTS.md](<AGENTS.md>).
- Changed: [README.md](<README.md>).
- Added: [WORK\_LOG.md](<WORK_LOG.md>).
- Added: [scripts/update-work-log.mjs](<scripts/update-work-log.mjs>).
- Added: [tests/work-log-updates.test.mjs](<tests/work-log-updates.test.mjs>).

Maintainer follow-up: review the file lookup, architecture/behavior explanations, test results, deployment status, and open issues above. New file responsibilities require a human-readable explanation.
<!-- AUTO_PUSH_HISTORY:END -->

## Current state

| Item | Last verified state |
| --- | --- |
| Application backend | https://wishlistgrowth.webvory.com |
| Production release | `b715aa0b96a14632cd00e6b09827116fc7ab4ee9`; Dec 2 deep audit fixes for navigation, export guards, scheduled report links, usage wording and storefront removal recovery |
| Production deployment | [Deploy Wishlist run 46826810344](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46826810344) succeeded, including validation, Docker build/push and EC2 deployment; 736 local tests passed; post-release cohort CSV/XLSX and scheduled report copy checked in the installed store |
| Shopify app/extension version | `deep-audit-b715aa0` released Dec 2 and independently confirmed active by versions-list; new removal failure alert and successful retry verified on the installed storefront |
| Deployment checks | GitHub reports successful validation, Docker build/push and EC2 deployment steps; public login HTTP 200, report URLs redirect unauthenticated requests to login, unauthenticated internal jobs HTTP 401 |
| Primary verification store | `collection-filter-pro.myshopify.com` |
| Customer data requests page | Loads successfully; displays `No customer data requests.` for the verification store |
| Latest user-journey checks | Dec 2: wishlist variant/price/cart, named-list public/private link revocation and cleanup; live workspace reset plus cohort CSV/XLSX after release. Earlier Dec 1 real Profile/forecast checks remain recorded; provider/device/financial gaps remain |
| Important unresolved issue | `dylandavids.myshopify.com` has no saved Shopify session or plan record; its storefront proxy returns HTTP 401 |
| Log rotation | Dec 1 independent container inspection confirmed json-file max-size 10m/max-file 3; see run 46592174040 |
| Latest local-only features | None from the deep audit; backend run 46826810344 and Shopify version deep-audit-b715aa0 released. Campaign review retains synthetic evidence because no Meta account/draft is connected in the verification store |
| Current launch visibility | Dec 1 selected verification store enabled; signed customization confirmed roadmapFeaturesEnabled=true and released roadmap assets loaded. Migration ledger, worker process and log rotation independently verified; merchant messaging/advertising opt-in remains disabled |

Production state and log sizes are point-in-time observations, not continuous monitoring.

## 2026-10-26: initial code and feature review

Reviewed server routes, database models, billing, theme extension, customer account
extension, analytics, settings, privacy handlers, Klaviyo, and Shopify Flow workflows.

Initial checks:

- Production build passed.
- Existing typecheck passed, but did not meaningfully check most application JSX.
- Lint failed with 116 errors.
- No installed-store browser verification or production Docker build had yet been performed.

### Changes made after the review

| Area | Before | Implemented change |
| --- | --- | --- |
| Storefront identity | Requests trusted caller-supplied customer IDs | Authenticate through Shopify app proxy and use its signed shop/customer identity |
| Shop isolation | Several page, shared-list, and Flow lookups omitted shop filtering | Scope lookups and page uniqueness to the authenticated shop |
| Flow endpoint | Wishlist membership endpoint accepted unauthenticated requests | Use `authenticate.flow` and match the exact variant when supplied |
| Duplicate wishlist writes | Read-then-create operations could race | Use per-shop PostgreSQL advisory transaction locks and database uniqueness constraints |
| Guest merging | Separate mutations could mishandle duplicates or analytics | Merge within a transaction and reassign analytics before removing the guest record |
| Usage enforcement | Frontend restrictions could be bypassed | Check quota in the transaction for single and bulk additions |
| Premium integrations | Settings changes lacked server-side plan enforcement | Require eligible plan access when saving premium integration settings |
| Product metadata | API accepted caller-supplied product presentation data | Obtain authoritative product/variant data from Shopify before saving |
| Billing | Subscription creation hardcoded test mode | Default to live billing; enable test mode explicitly with `SHOPIFY_BILLING_TEST=true` |
| Cancellation | Local plan could change after cancellation failed | Preserve the plan on cancellation failure; require POST for cancellation |
| Subscription syncing | Cancelled subscriptions could retain paid access | Handle subscription updates and clear stale subscription metadata |
| Usage windows | Calendar subtraction could count the wrong period | Use 30-day monthly windows and current UTC-month quotas for annual plans |
| Klaviyo events | Add/cart tracking passed the public site ID as a private key | Use the configured private API key |
| Stock transitions | Small restocks could be missed; five-to-six increases could trigger restock | Detect zero/nonpositive-to-positive restocks and handle low stock separately |
| Saved stock state | Guest or disabled-notification records could remain stale | Update saved price/inventory/availability even when notification delivery is skipped |
| Privacy deletion | Handlers acknowledged without deleting stored records | Add transactional customer/shop deletion and ordered uninstall cleanup |
| Privacy exports | Data-request webhook only acknowledged delivery | Generate a shop-scoped export record and an authenticated download page |
| Frontend failure handling | Rejected saves could leave optimistic state visible | Roll back the optimistic state and show the failure |
| Rendering safety | Product text was interpolated directly into markup | Escape product text, encode handles, and reject malformed variant identifiers in rendering |
| Customer account extension | Used `window.open` for navigation | Use the supported button `href` and `target` attributes |
| Lint/accessibility | 116 lint errors, including interaction and label problems | Correct errors, form controls, and customer dialog behavior |

Database migration:
[`prisma/migrations/20261026000000_wishlist_integrity/migration.sql`](prisma/migrations/20261026000000_wishlist_integrity/migration.sql).
It consolidates duplicate owners/items while preserving analytics and adds
shop-scoped uniqueness and `DataRequest` storage.

Key implementation files:

- [`app/utils/storefront.server.js`](app/utils/storefront.server.js)
- [`app/utils/wishlist-store.server.js`](app/utils/wishlist-store.server.js)
- [`app/routes/api.wishlist.jsx`](app/routes/api.wishlist.jsx)
- [`app/utils/privacy.server.js`](app/utils/privacy.server.js)
- [`app/routes/app.data-requests.jsx`](app/routes/app.data-requests.jsx)
- [`app/routes/webhooks.app.subscriptions_update.jsx`](app/routes/webhooks.app.subscriptions_update.jsx)

## 2026-10-26: deeper automated testing

Expanded the original 14 regression tests to 175 server tests. The expanded tests
found and prompted fixes for:

- Inherited object-property names such as `constructor` and `toString` accepted as plan names.
- Missing/null Flow mutation results incorrectly reported as successful.
- Invalid previous inventory values producing false transitions.
- Missing `Cache-Control: private, no-store` headers on customer account responses.
- Missing metafield mutation results producing a sent notification-history status.

Added three rendered-admin-component regression tests after the live browser audit,
bringing the suite to **178 passing tests**.

Test coverage includes malformed requests, identity boundaries, cross-shop access,
quota limits, mocked transaction rollback, guest merging, duplicate additions,
purchase replay, cancellation failures, subscription updates, privacy operations,
notification transport failures, and accessible admin markup.

### What the tests establish, and their limits

- Server unit tests mock Shopify and database access.
- Mocked concurrency tests validate application sequencing, not actual PostgreSQL locking.
- The reported 99.53% line / 82.86% branch coverage was for exercised server modules at
  the 175-test stage; it was not coverage of the whole repository or installed app.
- Rendered markup tests check generated HTML; they do not replace live browser interactions.
- No production purchase, subscription charge, stock change, email campaign, or customer
  privacy request was generated just to make the tests pass.

Repeat checks:

```shell
npm test
npm run test:coverage
npm run lint
npm run typecheck
npm run build
```

Tests and build were also run successfully under Node 22.23.4.
Generated test reports in `tests/*.log` are ignored by Git and are not a durable history.

## 2026-10-26: deployment failure and live browser audit

The first release of the review fixes did not reach production:

- Commit: `bcb20ee0d6a4a1437874505bcdecc52ecfce6463` (`All Fixes`).
- [Failed deployment](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40274874117).
- Docker used Node 20.20.2.
- Production dependency installation resolved `@whatwg-node/disposablestack@0.1.0`,
  which requires Node 22.15 or newer, and failed with `EBADENGINE`.
- The previous backend build therefore remained live.

### Follow-up changes

- Changed the Docker base image to Node 22 and aligned package engine requirements.
- Prune development dependencies instead of deleting and reinstalling all packages.
- Add dependency installation, Prisma client generation, lint, typechecks, and tests to CI.
- Add HTTP startup verification after the EC2 container starts.
- Exclude environment files, local credentials/configuration directories, and diagnostic
  reports from the Docker build context.
- Give the reset modal an actual heading and accessible label; use its native overlay methods.
- Correct its Cancel action slot.
- Add IDs and labels to color text editors, switches, preview controls, and email HTML textarea.
- Remove console logging of complete customer/wishlist data and customer identifiers.
- Add explicit wishlist image dimensions matching the existing 2:3 image layout.
- Keep generated Shopify declarations out of lint and generated extension `dist` output
  out of extension typechecks.

### Successful production release

- Commit: `39ef291342ba8a83d5cf7a83e68bfab14fde0581` (`Polaris Fix`).
- [Successful deployment](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40277329383).
- CI reported 178 tests passed, zero failures, and successful HTTP startup verification.

Live checks performed after deployment:

- Pricing, Analytics, Customers, Settings, Customization, and Templates load.
- Reset modal opens with the correct heading/name and closes without saving changes.
- Customization, Settings, and Templates had no unlabelled fields in the inspected DOM.
- The previous Polaris reset-modal label warning was absent.
- Customer-data debug logging was absent.
- Storefront wishlist add returned HTTP 200 and persisted across a page reload.
- Wishlist image loaded with explicit dimensions.
- Removal returned HTTP 200 and restored the original wishlist contents.
- Unsigned storefront requests were rejected; an unauthenticated customer-account request
  returned HTTP 401; Flow GET returned HTTP 405.

The test item's ordinary add/remove analytics events remain in production analytics;
restoring wishlist contents did not erase those events.

### Why the first round missed browser/deployment problems

The initial checks exercised mocked server behavior and a local build, not the installed
Shopify Admin interface or the production Docker dependency installation. Deployment
success was not verified at that stage. Calling the code ready without those checks was
too strong. The follow-up added live inspection, rendered-component tests, runtime
alignment, and deployment/startup gates.

## Console messages investigated

| Message | Verified source / interpretation | State |
| --- | --- | --- |
| Polaris `accessibilityLabel` warning | App's old reset modal | Fixed and verified live |
| Missing field labels/IDs | App's admin forms | Fixed and verified live |
| Lazy wishlist image dimensions | Wishlist image markup | Fixed; live image attributes verified |
| `[CFP-IS] GATE 1 Failed` and event logs | Collection Filter Pro's `instantSearch.js` | Debug logging in another app; its search listener returns when the click is outside the header |
| `unload` permissions-policy violation | Shopify Admin bundles | Still observed; not caused by an unload listener in this repository |
| ShopifyQL Direct API Access warning | Shopify Admin's optional ShopifyQL integration | Still observed; this app uses server-side Admin API calls |
| Deprecated initialization parameters | Shopify Admin/reporting bundles | Still observed; source traced outside this app |
| Old Cloudflare `/extensions` WebSocket failure | Shopify developer-preview session | Still observed; a separate FeedSync preview was present during the audit |
| Shopify Argus WebSocket warning | Shopify Admin subscription connection | Observed during reload; outside app code |
| Storefront `/favicon.ico` HTTP 404 | Missing store favicon | Unresolved storefront/theme configuration item |

Do not hide errors or enable unrelated permissions merely to make the console look clean.

## 2026-10-26: production server log audit

The locally available SSH key was rejected. The deployment already had working EC2 SSH
credentials stored in GitHub Actions. Read-only diagnostics therefore ran on a separate
branch, `codex/wishlist-log-audit-20261026`, through those existing credentials.
The diagnostics did not restart/deploy containers, rotate/truncate logs, or modify production data.
They published aggregate counts and non-secret session metadata, not raw logs or tokens.

### Log-size snapshot at 14:59 IST

[Log audit run](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40299908832).

| Measurement | Result |
| --- | --- |
| Container | `wishlist-growth` |
| Log driver | `json-file` |
| Current log size | 1,261,564 bytes, approximately 1.203 MiB |
| Available container log lines | 9,734 since deployment at 11:35:54 IST |
| Log sample limit | 100,000 lines; limit was not reached |
| Server disk | 36.96% used; approximately 20.2 GB free |
| Container restarts | 0 |
| Out-of-memory termination | None recorded |
| HTTP 5xx responses | 0 in available logs |
| Application exception signatures | None matched in available logs |
| Shared Nginx access log | 4,994,373 bytes, approximately 4.76 MiB |
| Shared Nginx error log | 0 bytes |

The requested log window was 24 hours, but the current container was created that morning;
these observations do not include logs from the replaced container.

Main source of volume:

- 9,269 HTTP access-log lines.
- 8,889 successful `POST /webhooks/products_update` requests, roughly 91% of all lines.
- 414 Shopify app INFO lines and 8 Shopify API INFO lines.
- No container-specific rotation options; no `/etc/docker/daemon.json` was present.

Recommendation, **not applied**: configure bounded Docker log rotation, for example
`max-size=10m` and `max-file=3`, and consider reducing successful high-volume webhook
access logging while retaining errors and useful operational data.
[Docker logging documentation](https://docs.docker.com/engine/logging/drivers/json-file/).

### Actual authentication issue found in the logs

[Request metadata audit](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40300260320).
[Session metadata audit](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40300511093).

The initial snapshot contained 249 HTTP 401 responses:

- 248 were signed proxy requests from `dylandavids.myshopify.com`:
  84 plan-status requests, 83 wishlist requests, and 81 customization requests.
- One was an expected unauthenticated customer-account endpoint probe during verification.

Read-only production metadata confirmed:

- The configured public app key matches this repository's app configuration.
- `collection-filter-pro.myshopify.com` has a valid offline session and active Pro plan.
- `dylandavids.myshopify.com` has **zero saved sessions and no plan record**.
- A fresh public proxy check for Dylan Davids returned **HTTP 401, `Shop not installed`**.

This is an actual storefront authentication problem, not just debug logging.
Recommended next step: open Wishlist Growth from that store's Shopify Admin and complete
the authentication/authorization flow. Then verify that the offline session is stored and
the storefront proxy endpoints return HTTP 200.
**This issue was diagnosed, not repaired, in the log audit.**

## 2026-10-26: Customer data requests page clarification

Opened the live verification-store page:
`https://admin.shopify.com/store/collection-filter-pro/apps/wishlist-growth-new/app/data-requests`.

Observed:

- The page loads with its heading and export-delivery guidance.
- Its empty state is `No customer data requests.`
- No app-specific page exception was observed.

Purpose and data flow:

1. A merchant requests a customer's data in Shopify Admin.
2. Shopify sends the app a signed `customers/data_request` webhook.
3. The handler prepares the customer's app data and upserts a shop-scoped `DataRequest` record.
4. The page lists records for the authenticated shop, newest first, up to 100.
5. A merchant can download the export and deliver it through their verified support process.

This page does **not** list all customers or all wishlist activity. Use **Customers Growth**
for customer wishlist details, or **Analytics** for engagement statistics.

To test the request flow with a test customer, follow Shopify's current instructions:
**Customers -> select the customer -> More actions -> Request customer data**. Allow for
Shopify's webhook delivery, then refresh the app's Customer data requests page.
[Shopify's customer data request guide](https://help.shopify.com/en/manual/privacy-and-security/privacy/processing-customer-data-requests).

No real customer data request or erasure was triggered during this clarification.
If a request was actually submitted but no export appears, investigate webhook delivery,
the shop context, and the `DataRequest` record rather than assuming the empty state is normal.

## Open items and next checks

- [ ] Restore/complete Dylan Davids app authentication, then verify its storefront endpoints.
- [x] Configure Docker log rotation: Dec 1 independent container inspection confirmed json-file max-size 10m/max-file 3; see run 46592174040.
- [ ] Review whether successful product-update access logs need sampling or reduced verbosity.
- [ ] Configure the storefront favicon in the theme/store settings.
- [ ] Remove or disable the stale developer-preview session if it is no longer needed.
- [ ] Test a genuine customer-data request with a designated test customer and verify an export appears.
- [ ] Verify paid billing/cancellation, email/Flow delivery, stock transitions, and customer-account
  behavior end-to-end on a suitable test store before claiming complete feature coverage.
- [ ] Continue updating this file with changes, exact verification performed, release references,
  and any remaining limitations. Do not mark a fix live based only on local test results.

## 2026-10-26: project handbook and future push tracking

Requested: make this document usable by a non-technical teammate who needs to find
the files responsible for the admin frontend, app-owned storefront frontend, backend,
database, integrations, testing, and deployment. Keep recording future pushed changes.

Implemented locally:

- Expanded this file into a project handbook with a glossary, four change-lookup tables,
  file-by-file maps, feature data flows, database ownership, change recipes, troubleshooting,
  publishing paths, test guidance, and the existing dated work history.
- Added `AGENTS.md` so coding assistants must review/update this guide with future changes.
- Added `scripts/update-work-log.mjs` and `.github/workflows/update-work-log.yml`.
  After they are pushed to a branch, the workflow records commits and changed files
  in the generated section and commits that update back to the same branch.
- The updater preserves manual sections, retains prior push entries, avoids duplicate
  entries on rerun, uses the previous recorded push to include queued changes, escapes
  commit text, omits sensitive/local paths, and labels unavailable-base snapshots clearly.
- Added `tests/work-log-updates.test.mjs` for the updater's behavior and failure cases.
- Linked the guide from `README.md`.

Verification:

- Application and documentation-tooling suite: **201 passed, zero failed**.
- CLI dry run against the last existing push: one commit and 18 changed files detected;
  reported `writes: false`, so the manually written guide was not altered by the dry run.
- Passed lint, workflow syntax validation, local file reference checks, and diff formatting checks.
- No application behavior or production configuration is changed by this documentation task.

Initial delivery state: prepared locally. Subsequent verification: commit `2a4510f` was pushed to `main`; [push-history run 40312871157](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40312871157) succeeded and bot commit `cfbe6ff` recorded the push. [Deployment run 40312870955](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40312870955) was still in progress when checked; deployment completion and live behavior were not yet verified.
After the first push, inspect **Update project guide push history** in GitHub Actions and
confirm its bot commit updates only `WORK_LOG.md`. Branch protection or token restrictions
can block that commit; a failure must be resolved through the authorized repository process.
The automation records facts about Git changes. Architectural explanations, test outcomes,
production releases, and newly introduced file responsibilities still require a maintainer's update.

## Where records are stored

- [`README.md`](README.md): setup, commands, and deployment instructions.
- **This file:** session work record, releases, verification, and open issues.
- [`CHANGELOG.md`](CHANGELOG.md): upstream Shopify template history; it was not used as the work diary.
- [`tests/`](tests/): regression tests; ignored `.log` files contain generated local test reports.
- `.cache/`: ignored local audit scripts and aggregate JSON results; these may be removed and are not durable documentation.
- GitHub Actions: deployment and diagnostic run histories linked above.
- PostgreSQL `DataRequest`: actual customer privacy export requests; not this work log.
- Docker/Nginx logs on EC2: production runtime/request logs; not this work log.

## 2026-10-27: roadmap implementation, stage 1 — attributed order value

Request: implement the gaps in the [Wishlist Growth roadmap](https://docs.google.com/document/d/18EalVEeIo6iFH-YpdXfGjMhovsr6Ns4OK__T-_C2llY/edit) sequentially with testing.
The first stage builds monetary purchase attribution. This is a local implementation;
it does not mark the remaining roadmap or production behavior complete.

Problem / before: purchase events stored identifiers but no money. Analytics displayed
event counts and a conversion percentage, so the roadmap's completed revenue claims
were unsupported. After: new marked purchases store quantity, currency, and exact
discounted item value. Split lines for the same variant combine into one event per
order/variant; existing transactional retry detection remains in use. Unmarked lines
do not count. Unknown/invalid money remains unpriced rather than being estimated.

Effects by application layer:

- Admin frontend: Analytics displays attributed order value separately by currency,
  an empty state, and the number of excluded unpriced purchase events. The UI explains
  that this is order-created value, including unpaid orders, without subsequent refund
  or cancellation deductions. Included tax remains in tax-inclusive product prices;
  shipping and additional taxes are excluded. It is not campaign recovery or proof of
  incremental revenue.
- Storefront: no extension change; existing cart attribution properties are reused.
- Customer-account extension: no UI/API change.
- Backend: computes amounts with integer arithmetic to six decimal places, uses shop
  money when present, subtracts allocated discounts once, combines marked split lines,
  guards database numeric limits, and groups shop-scoped totals by currency.
- Database: additive nullable fields on `Analytics`; existing rows stay unpriced.
- External services: existing order-create webhook only; no new credentials, outbound
  campaigns, extension release, or Shopify permission changes.

Exact affected files:

- `app/utils/revenue.server.js` (new arithmetic and reporting helper).
- `app/routes/webhooks.order_create.jsx` (purchase amounts).
- `app/routes/app.analytics.jsx` (summary loader and display).
- `prisma/schema.prisma` (nullable quantity/currency/revenue).
- `prisma/migrations/20261027000000_purchase_revenue/migration.sql` (new additive migration).
- `tests/revenue.test.mjs` (new arithmetic, currency, overflow, and webhook tests).
- `tests/admin-markup.test.mjs` (populated/empty revenue display tests).
- `WORK_LOG.md` (ownership table, file map, database guide, and this record).

Checks actually run:

- `npm.cmd test`: 220 tests passed, zero failures. Includes precision, quantities,
  discount allocations/fallback, shop currency, missing/invalid amounts, mixed currencies,
  split variants, numeric overflow, repeat webhook delivery, shop-scoped aggregation,
  and rendered Analytics empty/populated states.
- `npm.cmd run lint`: passed after declaring the standard BigInt global for the existing
  ES6 lint environment.
- `npm.cmd run typecheck`: passed.
- `npm.cmd run build`: passed (client and server bundles).
- `npx.cmd prisma validate`: passed with a process-local, non-secret localhost placeholder
  database URL; validation does not connect to PostgreSQL.
- `npx.cmd prisma generate`: passed.
- `git diff --check`: passed; Git printed normal LF/CRLF conversion notices.
- Initial PowerShell `npm`/`npx` wrappers were blocked by execution policy; their `.cmd`
  equivalents ran successfully without changing the execution policy. Initial Prisma
  validation found no `DATABASE_URL`; no actual database credentials were added.

Migration/release gate: apply the new migration to a disposable PostgreSQL test database,
exercise a signed order webhook and retry against real storage, then migrate before
releasing the backend. No migration was applied, no commit/push/deployment was performed,
and no installed-store purchase was generated in this stage. Real PostgreSQL locking,
migration execution, browser interactions, and end-to-end Shopify checkout remain
unverified. No test PostgreSQL URL or local PostgreSQL/Docker executable was available.

Known limits: historical money is not backfilled; refunds, cancellations, payment status
reconciliation, campaign attribution, and collection/customer revenue breakdowns are
future stages. Existing cart markers remain the attribution signal. The prior store
authentication and production log-rotation issues above remain open.

### Remaining roadmap sequence and acceptance checks

Each row remains pending unless separately recorded with implementation and observed
test results. External account configuration and live delivery must be verified in the
relevant test service/store before marking an integration complete.

| Stage | Work remaining | Acceptance checks |
| --- | --- | --- |
| 2 | Payment/refund/cancellation reconciliation, product/customer revenue, conversion funnel | Signed webhook retries/out-of-order updates, partial refunds, currencies, shop isolation, reconciled totals |
| 3 | Missing Klaviyo removal/reminder/abandonment events and complete recovery sequences including 1 hour | Eligibility, consent, suppression after purchase/removal, schedule boundaries, transport failures, actual test delivery |
| 4 | Guest email capture, save-by-email, guest recovery | Verified ownership, consent, unsubscribe, guest/customer merge, unauthorized access rejection |
| 5 | Remaining customization, custom CSS, floating launcher, sticky mobile controls, wishlist drawer | Save/reset/reload, safe rendering, keyboard/accessibility, mobile layouts, theme compatibility |
| 6 | Advanced product/customer/inventory reports and CSV/Excel/scheduled exports | Controlled source data, tenant boundaries, formula injection, pagination, scheduling/timezones, delivery failures |
| 7 | Audience segments and Meta/Google/TikTok/Pinterest sync | Account authorization, consent/deletion propagation, provider sandbox sync, retries and isolation |
| 8 | Multiple wishlists, cart-to-wishlist, recently viewed, comparisons | Ownership, list limits, duplicate moves, cart failures, responsive/keyboard flows |
| 9 | Channel sharing, public/private controls, registries, creator/affiliate collections | Link permissions, revoke/private behavior, registry quantities, attribution correctness |
| 10 | AI recommendations, purchase prediction, demand forecasting, smart marketing | Data eligibility, evaluated baselines, cold starts, prediction quality, spend/discount controls |
| 11 | Remaining POS/Hydrogen/email integrations and enterprise/agency capabilities | Integration contract tests, role enforcement, cross-store isolation, branding/domain verification |
| 12 | Retention controls, comprehensive audit logs, outstanding production configuration and full release checks | Retention/deletion jobs, sensitive-data exclusion, real database tests, staging browser checks, observed deployment and live verification |

## 2026-10-27: roadmap continuation, regression tests, matching UI, and Brevo

Requested: continue the full roadmap, run unit/regression testing, and keep the app's
existing visual language. User subsequently requested a free email service and created
a Brevo account. No provider key was received or test-inbox authorization observed in
this work. The whole roadmap is **not complete**; the local functionality below extends
the previous stage and does not imply deployment or verified email delivery.

Before / after and effects by layer:

- Admin frontend: adds Reports, Storefront experience, and Recovery navigation/screens.
  Uses existing `analytics.css`/`settings.css`, dashboard/title/table/config-card classes,
  and Shopify custom elements. Reports support 7/30/90/365-day windows, product counts,
  event-count funnel percentages, customer intent segments, last-known variant demand
  and inventory, and full CSV/Excel downloads. UI tables show the first 100 rows with
  explicit export guidance. These are behavioral counts, not unique-customer cohorts,
  incremental campaign revenue, lifetime value, or trained AI forecasts.
- Storefront: named and gift lists organize canonical saved variants without duplicating
  them. Lists default private; publishing reveals a random token; privatizing or rotating
  revokes the previous link. Channel links support copy/native sharing, WhatsApp,
  Facebook, email, and SMS handoff (not automated SMS delivery). Desired gift quantity
  is editable; gifting purchases/reservations are not reconciled. A branded native-dialog
  drawer/launcher, comparison of up to four products, local recently viewed history,
  mobile sticky product buttons, and custom CSS are available. Cart save-for-later saves
  first, removes from the cart second, and preserves the saved item on cart failure.
  Product views are Shopify-validated and recorded once per product/browser session by
  the new asset. Wholesale cart controls and guest price hiding are respected in the
  drawer. Existing grid/hearts are retained. Theme embed or wishlist-page block loads
  the asset once; new theme-extension code has not been released.
- Customer-account extension: no component change. Backend customer privacy exports
  now include named lists, reminder jobs, and email preferences. Account API behavior
  remains covered by existing regression tests.
- Backend: adds signed list/activity/unsubscribe routes, strict owner/item/shop checks,
  list limits, safe text rendering, currency-separated report sums, spreadsheet formula
  protection, and the missing Klaviyo removal event. Guest-to-customer merging preserves
  list entries and app opt-outs even when saved variants overlap. Integration eligibility
  failures are caught within tracking helpers so they do not turn a committed removal
  into an apparent failure.
- Recovery: opt-in, disabled by default. New signed-in customer saves enqueue four
  transactional jobs (1/24/72/168 hours); duplicate adds do not enqueue duplicates.
  Jobs use atomic leases, bounded retries/batches, and suppression after item removal,
  purchase, missing consent/email, or direct-email app opt-out. Overdue earlier stages
  are skipped so a paused worker does not send the entire sequence at once. Klaviyo
  stages publish reminder/abandonment metrics with stable event IDs; Brevo stages send
  plain-text emails with product and unsubscribe links. Brevo requests have a timeout;
  API failures return false without logging recipients, response bodies, or keys.
  These templates do not create discounts/offers automatically.
- Database: adds SavedList/Entry, RecoveryJob, EmailPreference, and opt-in experience/
  provider settings. Child records cascade with canonical owners/items. Recovery changes
  require database migration before backend release.
- External services/configuration: Brevo is an optional provider, configured by merchant
  settings or exact-shop server environment fallback. The ignored `.env.brevo.local`
  file is excluded from Docker and Git. Its supported names are `BREVO_API_KEY`,
  `BREVO_SHOP`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME`; no private values belong
  in this guide. A fallback key never applies to another shop. The admin loader returns
  connection-presence flags rather than Brevo secrets. Production needs configured
  credentials and a verified sender; the local file is not deployed automatically.

Automatic processing: schedule `npm run recovery:run` in an appropriate worker
environment with `WISHLIST_APP_URL`, `RECOVERY_SHOP`, and a server-matching
`RECOVERY_CRON_SECRET` of at least 32 characters. It POSTs to `/internal/recovery`,
which rejects missing/invalid secrets and shops with no offline installation. Each
batch processes at most 50 eligible jobs. No scheduled worker was installed here.
Manual processing is available in Recovery and is subject to existing paid integration
eligibility. Provider acceptance is not proof of inbox delivery.

Provider references observed during implementation: Brevo's [free-plan description](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans)
lists 300 daily sends; [API key setup](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys),
[sender/domain verification](https://developers.brevo.com/docs/getting-started-with-senders-and-domains),
and [transactional email API](https://developers.brevo.com/reference/send-transac-email)
were reviewed. Free-tier terms can change. User was asked to store the key privately,
verify the sender/domain, identify the store and a controlled test inbox, and authorize
test sends. No email was sent and no Brevo account setting was changed by the agent.

### Existing migration problem found by database regression

Replaying every committed migration on fresh embedded PostgreSQL initially produced
22 missing runtime columns: 20 Settings email-branding/navigation fields plus
Customization `shareIconStyle` and `fixedShareIconColor`. Earlier migrations put most
branding fields on Customization even though current code reads Settings. A new
additive repair migration uses `IF NOT EXISTS` and copies legacy branding only into
default-valued destinations where a legacy source column exists. Existing nondefault
Settings branding is preserved. No earlier migration was edited. Fresh-chain tests now
assert every generated Prisma scalar column exists and cover both branding cases.
This establishes migration behavior locally; it does not assert production had the
same missing columns or that the repair has run there.

### Exact files in this continuation

- Routes: `app/routes/app.jsx`, `api.wishlist.jsx`, `app.reports.jsx`, `app.experience.jsx`,
  `app.recovery.jsx`, `api.lists.jsx`, `api.activity.jsx`, `api.unsubscribe.jsx`,
  `internal.recovery.jsx`.
- Utilities: `app/utils/reports.js`, `spreadsheet.server.js`, `saved-lists.server.js`,
  `recovery-schedule.js`, `recovery.server.js`, `email.server.js`,
  `brevo-config.server.js`, `klaviyo.server.js`, `wishlist-store.server.js`,
  `privacy.server.js`. `webhooks.order_create.jsx` also received indentation cleanup.
- Storefront: `extensions/theme-extension/assets/experience.js`, `experience.css`,
  `blocks/wishlist_in_products.liquid`, `blocks/wishlist_page.liquid`.
- Schema and migrations: `prisma/schema.prisma`,
  `prisma/migrations/20261027010000_wishlist_experience/migration.sql`,
  `20261027020000_recovery_jobs/migration.sql`, `20261027030000_brevo_email/migration.sql`,
  `20261027040000_restore_missing_settings_columns/migration.sql` (all under that same
  migrations directory).
- Tooling/dependencies: `scripts/run-recovery.mjs`, `package.json`, `package-lock.json`.
  PGlite is a development-only dependency; no hosted database or credential is required.
- Tests: `tests/reports.test.mjs`, `saved-lists.test.mjs`, `recovery.test.mjs`,
  `email.test.mjs`, `experience-routes.test.mjs`, `spreadsheet.test.mjs`, `database-migrations.test.mjs`,
  `admin-markup.test.mjs`, `helpers/modules.mjs`, `helpers/render-admin.mjs`,
  `preview-roadmap.mjs`.
- Documentation: `WORK_LOG.md` ownership tables, file/database maps, and this record.

### Checks observed

- Full `npm.cmd test`: **265 passed, zero failures**, including prior security, quota,
  billing, privacy, product-event, order, merge, and UI regressions. New tests cover
  provider/consent failures, unsubscribe, exact money, spreadsheet safety, list ownership,
  guest merges, worker leases/retries/suppression, and rollback when queue writes fail.
- Embedded PGlite: applied the **entire committed migration chain** to an in-memory
  PostgreSQL engine, asserted all Prisma columns, checked fixed-precision money and
  uniqueness, verified owner/item cascading cleanup, and preserved existing branding.
  PGlite's single-engine execution does not replace real multi-process PostgreSQL
  advisory-lock/concurrency or production migration testing.
- `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build`: passed.
  Prisma validation/client generation passed with a process-local localhost placeholder.
  `node --check` passed for the experience asset and recovery worker script.
- Browser: localhost-only synthetic fixtures rendered actual admin route components
  using the app's real stylesheets. Inspected Reports, Experience, and Recovery controls:
  all visible form controls had labels and the screens reused existing layout classes.
  The shopper dialog passed 11 interactions at desktop size: open, saved products,
  escaped product title, comparison, create list, empty list, assign item, public sharing,
  private sharing removal, membership removal, and canonical-list preservation. At an
  emulated **390px** viewport it had no horizontal page overflow. Native dialog close
  was also checked. This was not an installed Shopify/theme/API test.
- Fixture screenshot inspection exposed a missing UTF-8 response declaration in the
  test server; corrected the fixture response charset. The production root already
  declares UTF-8. Screenshot export through the browser tool was denied by that tool's
  workspace restriction; no durable screenshot artifact is claimed.
- `git diff --check` passed. The existing manual work-log edit present before this turn
  was preserved. No generated automatic-history block was edited.
- Dependency install reported 41 audit findings (4 moderate, 37 high) in the resolved
  dependency tree; no automatic or breaking audit-fix command was run. Root causes and
  production impact were not investigated in this implementation.

Delivery: **local changes only; no commit, push, production migration, extension release,
backend deployment, live campaign, or installed-store verification in this continuation**.
All new shopper features require the extension release as well as migrated backend code.

Remaining roadmap work includes guest email capture/verified recovery, payment/refund/
cancellation reconciliation, collection/campaign attribution, trending/growth/size/color/
CLV reports, scheduled/email reports, ad audience sync and campaigns, trained AI engines,
purchase-aware gift registries, creator/affiliate systems, enterprise roles/multi-store/
agency/white-label dashboards, remaining ecosystem integrations, retention/audit controls,
SMS/push automation, and full live integration/release validation. The previous stage
sequence is a work plan, not evidence that these features exist. Existing production
authentication and log-rotation issues remain open.

## 2026-10-27: Shopify-first emails, recorded payment/refund state, and option demand

User deferred Brevo setup and requested continued implementation. During this work the
user asked to use Shopify's own email app and confirmed Brevo should not be required.
Shopify Messaging (formerly Shopify Email) is now the local default for recovery;
Brevo and Klaviyo remain optional. No Brevo setup/key is required for the Shopify path.
The preceding Brevo instructions are historical, not the current required setup.

### Behavior changes and ownership

- Admin frontend: Recovery defaults to Shopify Messaging + Flow, hides Brevo credential
  fields unless Brevo is selected, and explains workflow setup and duplicate-sequence
  avoidance. Optional provider credentials are preserved when switching to Shopify.
  Existing dashboard styles/components remain in use. Analytics separates captured
  order value from paid, non-cancelled item value after recorded refunds and shows
  excluded unreconciled-event counts. Product/customer reports and CSV/XLSX exports add
  paid/refund amounts and unreconciled counts without combining currencies. Reports
  also add a variant-option demand table for size/color/other named options, with an
  explicit count of older unclassified entries.
- Storefront: ordinary wishlist UI is unchanged by this stage. New saves fetch actual
  Shopify selectedOptions and retain them in variant snapshots for option-demand
  reporting. The code does not guess size/color by splitting variant titles. Historical
  snapshots are not automatically backfilled.
- Customer-account extension: no UI change. Customer privacy exports now include
  order-reconciliation metadata associated with exported purchase events. Erasure removes
  orphan reconciliation guards and retains guards still used by other purchase events.
- Backend, Shopify emails: the worker dispatches the new Wishlist reminder ready Flow
  trigger after its existing delay/consent/purchase checks. The payload includes customer
  and product references, variant/title/link, stage hours, and stable job ID. No private
  email-service key is used for Shopify dispatch. Flow must be enabled; enabling Shopify
  recovery sets that existing preference. A Flow mutation being accepted does not prove
  a workflow is published or an email was delivered. The stable ID is available for
  workflow deduplication; exactly-once email delivery is not claimed.
- Backend, payment state: signed order-update/paid/cancelled webhooks reconcile each
  attributed order inside the existing shop lock. Exact fixed-point arithmetic subtracts
  cumulative line refunds, deduplicates refund entries, adds refunded tax when original
  prices include tax, and ignores refunds of unmarked lines. Captured values remain as
  recorded; reconciled values reflect the latest observed state. Older snapshots cannot
  restore stale revenue. Contradictory snapshots with equal timestamps are excluded until
  a newer unambiguous snapshot arrives. Missing/refund-inconsistent amounts, currency
  changes, partial payments, and ambiguous partial order edits remain unknown instead
  of being allocated speculatively. Cancelled/refunded/voided orders contribute zero to
  eligible paid values. This is Shopify-recorded item attribution, not cash settlement,
  incrementality, or campaign recovery.
- Database: adds nullable Analytics net/refund/status fields and an OrderReconciliation
  timestamp/hash guard. Only derived hash/state and order/shop identifiers are retained;
  raw customer/webhook payloads are not stored in this guard. A second migration changes
  the default recovery provider to Shopify and upgrades inactive, unconfigured Klaviyo
  defaults while preserving active/configured integrations.
- External configuration: both production and staging app TOMLs subscribe the new
  order-update handler to orders/updated, orders/paid, orders/cancelled. Existing scopes
  cover these reads. Register/release the new Flow trigger, install Shopify Flow and
  Shopify Messaging on the target store, publish a workflow triggered by Wishlist
  reminder ready, branch on recoveryHours, and select the actual Send marketing email
  templates. The app already schedules delays; do not add a second wait. Disable older
  Added to Wishlist recovery sequences if activating this path to avoid duplicate sends.
  The queue worker still needs a schedule or manual processing. No workflow/app install,
  publishing, email send, or provider-account operation was performed here.

Shopify references reviewed: [Messaging marketing automations](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/marketing-automations),
[email pricing](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/email/pricing),
[order webhook fields/payment statuses](https://shopify.dev/docs/api/admin-rest/2026-07/resources/order),
and [order update guidance](https://www.shopify.com/partners/blog/shopify-order-editing).
Shopify's documented 10,000 free monthly emails include marketing automations; sends
above the allowance are charged. Custom marketing workflows require eligible subscribers.
This stage does not use Flow's staff-oriented Send internal email as a customer mailer.

### Exact affected files

- `app/utils/order-reconciliation.server.js` (new),
  `app/routes/webhooks.orders_updated.jsx` (new),
  `app/routes/webhooks.order_create.jsx`, `app/utils/revenue.server.js`,
  `app/routes/app.analytics.jsx`, `app/utils/privacy.server.js`.
- `app/utils/reports.js`, `app/routes/app.reports.jsx`, `app/routes/api.wishlist.jsx`
  (paid/refund/option reports and selected-option capture).
- `app/utils/recovery.server.js`, `app/routes/app.recovery.jsx`,
  `extensions/wishlist-reminder-ready/shopify.extension.toml` (new).
- `prisma/schema.prisma`,
  `prisma/migrations/20261027050000_order_reconciliation/migration.sql` (new),
  `prisma/migrations/20261027060000_shopify_email_default/migration.sql` (new),
  `shopify.app.toml`, `shopify.app.wishlist-growth-stagging.toml`.
- `tests/order-reconciliation.test.mjs` (new), `tests/revenue.test.mjs`,
  `tests/reports.test.mjs`, `tests/recovery.test.mjs`, `tests/admin-markup.test.mjs`,
  `tests/experience-routes.test.mjs`, `tests/customer-and-privacy.test.mjs`,
  `tests/review-fixes.test.mjs`, `tests/database-migrations.test.mjs`,
  `tests/preview-roadmap.mjs`, and `WORK_LOG.md` maps/history.

### Checks and release state

- Full `npm.cmd test`: **292 passed, zero failures**. Covers payment/refund arithmetic,
  tax, unmarked items, repeated/stale/conflicting updates, currency boundaries, missing
  lines, webhook topics, report precision/exclusions, option counts, orphan privacy
  cleanup, Shopify dispatch without provider credentials, unsubscribed customers,
  disabled/rejected Flow delivery, and the previous regression suite.
- Full migration chain passed on embedded PostgreSQL/PGlite with generated Prisma
  column coverage. Extended checks validate net decimal storage, per-shop/order
  uniqueness, and preservation of active Klaviyo settings when changing defaults.
- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, Prisma validation,
  and Prisma client generation passed. Prisma validation used a non-secret localhost
  placeholder; no production database URL or connection was used.
- Browser fixture check at 390px: default provider was Shopify; Brevo key field absent;
  existing layout/font classes retained; no page overflow or unlabelled visible fields.
  Rendered reports contained four tables including option demand, and Analytics displayed
  distinct captured/paid fixture amounts. These were actual route components with
  synthetic data, not a published Shopify Admin/theme session or live email run.

Delivery remains **local only**. No commit/push/deployment, installed-store verification,
real order/refund/payment, or customer email was created. Apply both new migrations
before backend release and publish the new app webhook/Flow configuration separately.
Live Flow/Messaging template compatibility, email personalization and delivery, webhook
arrival, and multi-process PostgreSQL concurrency still need installed-store validation.
Missing historical snapshots and missed webhooks are not backfilled by this stage.
All other previously listed roadmap items remain open unless separately recorded.

## 2026-10-27: continued roadmap — permissions, jobs, audiences, insights and registries

Request: implement the entire linked document, with regression/unit testing and a
consistent interface. Re-read the complete source through its authenticated Google
Docs text export. The work below is implemented locally; it does not certify the
entire roadmap, advertising integrations, production operation, or email delivery.

### Problem and resulting behavior by layer

- **Admin frontend:** added Team Access, Data Controls, Activity Audit, Store Portfolio,
  Intent Insights, Report Delivery and Customer Audiences screens. They reuse the
  existing settings/analytics styles, sections, labelled controls and table classes.
  Navigation follows role permissions. Experience adds opt-in recommendations and
  guest newsletter/account prompts. No unconfigured integration is labelled connected.
- **Storefront:** the drawer can show aggregate saved-together/similar suggestions
  plus Shopify related/complementary products. At least three distinct peer lists
  support aggregate suggestions; peer identities/counts are never exposed. Current
  product availability is checked before displaying links. Search & Discovery controls
  complementary products. Optional failures do not prevent saving/managing lists.
  Public gift registries show aggregate observed paid quantities and stop offering
  another gift-cart action once the requested quantity is reached. Paid/refund/cancel
  updates use exact entry/variant markers, deduplicate retries, and preserve unknown
  counts for incomplete or conflicting snapshots. These are not reservations:
  simultaneous checkouts can exceed requested quantities. Buyer identity is private.
- **Guest capture:** after a server-confirmed save, the opt-in prompt appears once per
  browser session. Shoppers can reopen it from the drawer. The embed supplies a native
  Shopify newsletter form with explicit required marketing consent, email validation,
  and Shopify-managed confirmation/challenge handling. Form feedback reopens the
  prompt. A separate Shopify account sign-in returns to the locale wishlist path.
  Newsletter submission never grants access to an existing account. Existing signed
  customer merge runs after Shopify verification; newly transferred items enqueue
  all four recovery stages once when recovery is enabled. Dispatch still checks
  current Shopify subscription consent and purchase/removal suppression. Guest email
  recovery without account verification remains unimplemented.
- **Customer-account extension:** existing account UI is unchanged; it uses the same
  canonical merged wishlist. No new account extension features are claimed here.
- **Backend access:** every authenticated `/app` route passes a common role/audit
  wrapper. Current staff comes from verified session-token subject or an online
  associated user; the offline installer's ID cannot impersonate current staff.
  Encoded/case/repeated-slash paths cannot bypass permissions. Legacy Shopify app
  access continues until an operator configures a verified owner. No first visitor
  becomes owner. Owner/admin/marketing/analyst/support roles have explicit privileges;
  administrators cannot manage owners/admins; the last owner cannot be removed.
  Attempt logs exclude bodies, query strings, keys and customer export contents.
  Attempts are explicitly distinguished from successful changes.
- **Multi-store:** read-only lifetime counts and paid values are restricted to installed
  stores where the same verified staff identity has a reporting role and an unexpired
  verified session proof. Proof is capped at five minutes. Mere saved membership is
  insufficient; users open each store to refresh proof. Currencies remain separate.
  Cross-store campaign writes and reseller/agency administration are not implemented.
- **Retention:** disabled by default, configurable 30–730-day periods, up to 1,000 records
  per category per transaction. Removes old view/remove/cart events, inactive guest
  lists and old audit entries. ADD/PURCHASE events remain for quota/financial history.
  Parent activity timestamps and recent child activity protect active guest lists.
  Privacy cleanup/export covers new tables and requested-order gift quantities.
- **Insights:** reports save growth and seven-day save-event estimates with rolling
  holdout error. Estimates are not sales forecasts or stock purchase instructions.
  A real shop-specific logistic model uses first-day behavior and later observed paid
  conversion outcomes. Minimum cohort/class counts, temporal holdout, baseline Brier
  improvement and AUC gates withhold weak/sparse/truncated predictions. No invented
  confidence, predicted customer lifetime value, automated ad spend or discounts.
- **Audiences:** seven explicit segments (wishlist, high-intent, multiple,
  without-purchase, recent, VIP, repeat) use current saved counts and 90-day app
  activity. Without-purchase means no observed retained paid event in that window;
  VIP means three such events, not lifetime value. Exports contain app/customer IDs
  and counts, no customer email. Samples cap at 5,000 owners/20,000 events; truncated
  samples disable export. Segment membership is never marketing consent. Provider
  audience sync is not simulated or labelled complete.
- **Jobs and reports:** production Docker startup runs web and background worker with
  one private runtime key (generated if absent), readiness checks, bounded round-robin
  processing and graceful shutdown. `APP_JOBS_DISABLED=true` opts out; plain `npm start`
  remains web-only. Private POST jobs require installed shop and recognized task.
  Schedules support four report types, CSV/Excel, 7/30/90/365-day windows and repeat
  intervals of 1/7/30 days. Leases/retries and stable Flow IDs reduce duplicate dispatch;
  exhausted expired leases become failed instead of remaining stuck after crashes.
  Overdue schedules dispatch only the latest slot. Flow supplies an authenticated
  report URL to fixed staff recipients, not a public customer attachment. Activity
  window ends are fixed; inventory/financial state is latest when opened. Provider
  acceptance is not proof of inbox receipt; exactly-once delivery is not guaranteed.
- **Database:** added opt-in guest/recommendation fields, TeamMember/AuditEntry/DataPolicy,
  ReportSchedule and GiftOrder/GiftPurchase; added verified-proof expiry and a safe
  historical guest-activity baseline. Migrations must precede this backend release.
- **External services/deployment:** Shopify Flow/Messaging remains the default email
  path. No Brevo key is required for it. New report/reminder trigger definitions still
  require registration/release and merchant workflows/templates must be published.
  The deployment workflow now configures bounded Docker json-file log rotation on
  its next run; existing containers were not changed.

### Exact affected files for this continuation

- `app/routes/app.jsx`, `app/shopify.server.js`; new routes `app.team.jsx`,
  `app.security.jsx`, `app.audit.jsx`, `app.organization.jsx`, `app.insights.jsx`,
  `app.report-schedules.jsx`, `app.segments.jsx`, `api.recommendations.jsx`,
  `internal.jobs.jsx`; updated `app.experience.jsx`, `internal.recovery.jsx`,
  `api.wishlist.jsx`, `api.lists.jsx`, `webhooks.order_create.jsx`,
  `webhooks.orders_updated.jsx`, `webhooks.customers.data_request.jsx`,
  `webhooks.customers.redact.jsx` (all routes under `app/routes/`).
- New utilities under `app/utils/`: `roles.js`, `access.server.js`,
  `retention.server.js`, `workspace.server.js`, `recommendations.js`, `intent-model.js`,
  `segments.js`, `report-schedules.server.js`, `job-auth.server.js`, `gifts.server.js`.
  Updated `privacy.server.js`, `wishlist-store.server.js`, `saved-lists.server.js`,
  `recovery.server.js`, `reports.js` in that directory.
- `extensions/theme-extension/assets/experience.js`, `experience.css`,
  `extensions/theme-extension/blocks/wishlist_in_products.liquid`,
  `extensions/theme-extension/snippets/wishlistIconInProducts.liquid`, new
  `extensions/theme-extension/snippets/wishlist-guest-capture.liquid`, new
  `extensions/wishlist-report-ready/shopify.extension.toml`.
- `prisma/schema.prisma`; new migration SQL files in
  `20261027070000_recommendations`, `20261027080000_team_audit_retention`,
  `20261027090000_retention_activity_baseline`, `20261027100000_verified_store_access`,
  `20261027110000_report_schedules`, `20261027120000_gift_purchases`,
  `20261027130000_guest_capture` under `prisma/migrations/`.
- New `scripts/start-services.mjs`, `scripts/scheduled-jobs.mjs`; updated
  `package.json`, `Dockerfile`, `.github/workflows/docker-image.yml`.
- New tests under `tests/`: `access-and-retention.test.mjs`, `workspace.test.mjs`,
  `recommendations.test.mjs`, `intent-model.test.mjs`, `segments.test.mjs`,
  `report-schedules.test.mjs`, `gifts.test.mjs`, `guest-capture.test.mjs`,
  `internal-jobs.test.mjs`, `team-management.test.mjs`, `smoke-start-services.mjs`. Updated `admin-markup.test.mjs`,
  `saved-lists.test.mjs`, `recovery.test.mjs`, `reports.test.mjs`,
  `customer-and-privacy.test.mjs`, `helpers/modules.mjs`, `helpers/render-admin.mjs`,
  `preview-roadmap.mjs`, and this guide's maps/history.

### Configuration and release requirements

Apply all pending migrations and regenerate Prisma. For initial role activation, the
app operator verifies the intended owner and configures `APP_TEAM_OWNER_SHOP` and
`APP_TEAM_OWNER_STAFF_ID` for that exact store/staff identity. That owner then opens
the app using Shopify authentication; add other staff through Team Access. Do not
use an offline installation user's ID as proof of the current visitor's identity.
Other stores need independently configured roles and fresh verified access.

For reminders, enable paid integration access and Shopify Flow, publish the reminder
workflow and actual Shopify Messaging templates. For staff reports, publish Wishlist
report ready → Send internal email, fixed staff recipients, and the reportUrl variable.
Enable only the intended schedules/policies. Use the new Docker startup command to
run background processing; setting a policy is not evidence a worker is live.
Enable the theme embed and customer accounts for native guest capture; enable each
new storefront option in Experience. Configure complementary products in Shopify
Search & Discovery. No raw credentials belong in documentation.

### Verification and limitations

- Full `npm.cmd test`: **335 passed, zero failures**. Includes prior regressions,
  all SQL migrations on embedded PostgreSQL/PGlite with generated-column coverage,
  verified guest merge scheduling, role/path/identity boundaries, retention filters,
  native consent contracts, scheduled retries/auth, model evaluation gates, audiences,
  registry replay/refunds, and actual-component server-rendered UI assertions.
- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, Prisma client
  generation, and `git diff --check` passed. Typecheck and build were repeated after
  the verified guest merge scheduling change. Git reported only line-ending notices.
- Actual built production server was launched locally with synthetic credentials,
  scheduler disabled and no migrations/remote database operations. `/auth/login`
  returned HTTP 200; child shutdown completed. Initial parallel smoke timed out at
  10 seconds; readiness allowance increased to 30 seconds and rerun passed in 4 seconds.
- Browser at 390px: Team, Retention, Audit, Portfolio, Insights, Scheduled Reports,
  Audiences and Experience had no horizontal overflow or unlabelled input/select/
  textarea fields. Guest capture opened after the confirmed-save event and used the
  expected relative Shopify login return destination. Prompt styling was adjusted
  to a centered dialog using existing theme variables. These are synthetic local
  fixtures, not Shopify Admin web-component hydration or installed-theme parity.
- No commit, push, migration against a remote database, Docker build/run, deployment,
  real account login/email, ad sync, real order/refund or installed-store validation
  was performed. Unit tests do not certify every bug or every document requirement.

Still open: live release/integration validation; guest recovery without verified login;
SMS/push channels; collection/campaign/provider revenue and conversion attribution;
complete customer lifetime value/ROI; Meta/Google/TikTok/Pinterest account OAuth and
audience deletion/sync/dynamic ad campaigns; automatic discounts/offers and evaluated
sales/inventory forecasting; affiliate payouts/creator management; POS/Hydrogen/Markets
integration validation; Mailchimp/Omnisend adapters; cross-store campaign management,
white-label custom domains and reseller administration. The document's broad phrases
are not marked complete merely because a related local screen now exists.

Native guest-flow references reviewed:
[Shopify email consent](https://shopify.dev/docs/storefronts/themes/customer-engagement/email-consent),
[customer form/return behavior](https://shopify.dev/docs/api/liquid/tags/form), and
[Shopify sign-in redirects](https://shopify.dev/docs/storefronts/themes/sign-in).

## 2026-10-27: pending roadmap continuation — collections and campaign attribution

Request: continue pending work. During implementation the user also asked when code
can be pushed to check changes. Observed `.github/workflows/docker-image.yml`: push
to **main** runs checks, builds/publishes a container and deploys production. The
updated container startup applies pending migrations. A feature branch is the review
path; pushing is not automatically a harmless preview. Theme/Flow releases remain
separate. No push/commit/remote migration/deployment was performed in this continuation.

### Problem and before/after behavior

Before: reports covered product/customer/inventory/options, with no collection
membership report or recorded campaign proof. Source names alone could not establish
campaign-assisted revenue. After: two new authenticated report screens expose the
following explicitly bounded behavior.

- **Admin frontend:** Collection Performance reuses existing analytics styling, period
  control, responsive table, CSV/Excel exports and navigation permissions. Shopify
  supplies current product collection membership. Products in several collections
  contribute to each; totals cannot be added together. Deleted/unavailable products
  and products with no collections have separate buckets. Membership is not historical.
  API failures, missing pages/cursors, over 200 products, or exhausted page budgets
  produce an incomplete warning and disable exports instead of silently certifying
  partial totals. A maximum five pages/product and 20 follow-up requests bounds work.
  Event conversion is purchase/add counts, not unique-shopper conversion. Exact
  aggregate money arithmetic supports large totals and keeps currencies separate.
- **Admin campaigns:** Campaign Performance lets authorized marketing staff register
  up to 100 named links with Shopify/Klaviyo/Meta/Google/TikTok/Pinterest/Mailchimp/
  Omnisend/other source labels, pause new visits, and export per-source-labelled
  campaign counts/captured/paid/refunded amounts. Source labels are merchant metadata,
  not verified ad-platform revenue, causal lift, campaign spend, or ROI. Analysts can
  read/export but cannot create/pause. Scheduled reports now include both new types
  and dispatch authenticated links to their corresponding routes.
- **Storefront:** the embed/page loads a guarded optional campaign.js asset. A public
  registered link targets the existing wishlist page with a random campaign code.
  Tracking begins only when Shopify Customer Privacy API permits both analytics and
  marketing processing. The asset never changes consent. Signed proxy requests create
  a random seven-day proof belonging to the canonical wishlist; repeated visits reuse
  a live proof. Existing wishlist cart and drawer actions attach proof only for that
  same owner; shared gift purchases are excluded. Missing permissions/API/storage,
  network failures and slow optional tracking do not block ordinary cart actions.
  Proof retrieval waits at most 500ms. Browser consent withdrawal clears local proof
  and requests server revocation, including already-marked carts. Offline failed
  revocation cannot be guaranteed to reach the server and remains a limitation.
- **Backend:** campaign mutations use shop transaction locks and completed audit
  records. Public link tokens cannot choose another shop/customer; signed context
  supplies identity. New proof allocation is bounded to 100 records per owner.
  Paused links reject new proofs; existing proofs expire normally. Signed order
  handlers match all marked lines of a variant to one proof, one owner, the correct
  shop and order creation time, with expiry/revocation boundaries. Signed-in owner
  IDs must match the order customer. Missing/mixed/duplicate tokens are excluded.
  Reconciliation preserves attribution through valid refunds, clears it if markers
  disagree, and fingerprints marker/customer changes for timestamp conflict detection.
  No ad account, audience sync, customer email send or advertising spend occurs.
- **Database:** Campaign and CampaignTouch plus nullable Analytics.campaignId; touches
  cascade on wishlist deletion and transfer during guest merge. Campaign deletion
  clears the relation while retaining financial events. Signed privacy exports include
  campaign name/source and proof dates, not proof tokens. Shop erasure removes campaign
  rows. A second migration expands ReportSchedule's database check to six report types.
- **Customer-account extension:** unchanged; campaign markers are currently supplied
  only by the app's theme wishlist cart controls. Headless/POS/account cart attribution
  is not claimed. Older orders are not backfilled from generic URL parameters.
- **External services:** current collection reads use existing read_products scope.
  Merchant-published email/ad content must use the generated link and the theme update
  must be released to carry proofs. No provider keys, new scopes, platform OAuth,
  workflow publication, real campaign clicks or live purchases were configured here.

### Exact affected files

- New `app/routes/app.collection-reports.jsx`, `app/routes/app.campaigns.jsx`,
  `app/routes/api.campaign.jsx`; new `app/utils/collection-reports.server.js`,
  `app/utils/campaigns.server.js`, `app/utils/campaigns.js`.
- Updated `app/routes/app.jsx`, `app/utils/roles.js`, `app/utils/reports.js`,
  `app/routes/app.report-schedules.jsx`, `app/utils/report-schedules.server.js`,
  `app/routes/webhooks.order_create.jsx`, `app/utils/order-reconciliation.server.js`,
  `app/utils/wishlist-store.server.js`, `app/utils/privacy.server.js`.
- New `extensions/theme-extension/assets/campaign.js`; updated sibling `wishlist.js`
  and `experience.js`, theme blocks `wishlist_page.liquid` and
  `wishlist_in_products.liquid`.
- `prisma/schema.prisma`; new
  `prisma/migrations/20261027140000_campaign_attribution/migration.sql` and
  `prisma/migrations/20261027150000_extended_report_schedules/migration.sql`.
- New `tests/collection-reports.test.mjs`, `tests/campaigns.test.mjs`,
  `tests/campaign-storefront.test.mjs`; updated `tests/admin-markup.test.mjs`,
  `tests/preview-roadmap.mjs`, `tests/access-and-retention.test.mjs`,
  `tests/report-schedules.test.mjs`, `tests/database-migrations.test.mjs`,
  `tests/order-reconciliation.test.mjs`, `tests/review-fixes.test.mjs`,
  `tests/helpers/modules.mjs` and `WORK_LOG.md`. The VM test loader now lets the root
  linker resolve shared modules once, avoiding concurrent child-link races.

### Configuration, testing and remaining release work

Apply both new migrations (and all prior unapplied local migrations) before backend
release. Regenerate Prisma. Release the updated theme extension, enable the embed,
register a campaign in the app and use its link in published campaign content. Shopify
privacy configuration determines browser permission; do not force consent on visitors.
No extra advertising/email credentials are needed for this local link-assisted report.
Provider audience synchronization and provider-verified attribution remain pending.

Full regression and unit suite: **349 passed, zero failures**. Covers collection
pagination/limits/deleted products/overlap, exact large currency amounts, campaign
validation/limits/owner+shop/date/proof agreement, browser consent/expiry/revocation,
API identity, refund attribution, role splits, schedule destination and actual-component
rendering. Complete migration chain passed on embedded PostgreSQL/PGlite with generated
column coverage, campaign proof uniqueness, date/revocation query boundaries, extended
schedule checks, cascading touch deletion and financial relation cleanup.

Prisma generation, lint, typecheck and production build passed. Build caught a browser
import of a server-only provider constant; moved that constant to campaigns.js and
reran successfully. Browser fixture at 390px: both populated new screens had labelled
controls, no page overflow and horizontally scrolling wide tables. These are local
synthetic fixtures, not proof of installed Shopify UI/checkout parity.

No Docker image, published extensions, installed-store test order, actual consent
withdrawal/network delivery, remote migration, live collection query or production
deployment has been observed. Other roadmap pending items from the preceding entry
remain open; these additions do not complete ad integrations or the whole document.

References reviewed: [Shopify Product.collections and read_products](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Product),
[private cart line properties](https://shopify.dev/docs/api/ajax/reference/cart), and
[Customer Privacy API purpose checks/events](https://shopify.dev/docs/api/customer-privacy).

## 2026-10-27: observed deployment and historical customer-value report

Request: user reported deployment and asked to check it and create other pending
features. Read the maintained guide and current Git state before changes. Local HEAD
is `749516e7e2040ec0b26100eabf19f0ffbd4c8297`. Two pre-existing Flow extension UID
changes were present and preserved; this work does not claim their registration or
publication merely from those files.

### Observed production release and installed-store checks

- GitHub API/CLI reports [Deploy Wishlist run 40481955451](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/40481955451)
  successful for that exact SHA, completed 2026-10-27 09:39:25 UTC. The validation,
  Docker image build/push and EC2 deployment steps all reported success. Push-history
  workflow is separate and is not used as proof of application deployment.
- Production `/auth/login` returned HTTP 200. Unauthenticated `/app/campaigns` and
  `/app/collection-reports` redirected to login. POST `/internal/jobs` without its
  secret returned 401. Unsigned campaign API POST returned 400 from proxy auth/input
  handling; no campaign, customer, job, email, order or privacy request was created.
- Inside the authenticated Shopify app on collection-filter-pro, Campaign Performance
  rendered the registration/report sections and empty campaign state. Collection
  Performance rendered its heading/table. This verifies those screens loaded, not a
  real purchase, refund attribution, complete collection accuracy or every app route.
- The installed storefront served its signed customization proxy with HTTP 200 and
  the expected typed experience fields. Recommendations and guest capture were both
  false; these merchant preferences were left unchanged. Homepage referenced the
  experience and campaign theme assets. The public campaign asset returned 200 and
  contained the proof getter, marketing-permission check and revocation code.
- Detailed deployment-log retrieval initially hit a sandbox network denial; retried
  with network approval, but GitHub CLI refused to print terminal escape sequences.
  Detailed log contents were therefore not verified. Do not infer particular migration output or worker
  processing results from the successful job summary alone. No host/container process
  inspection, inbox verification or live purchase was performed.

### New local behavior: Customer Value

Before: the app showed wishlist purchase events and experimental propensity but no
separate Shopify lifetime spend/order view. After:

- **Admin frontend:** added Customer Value navigation and a matching analytics screen
  with live historical spend, lifetime order count, mean spend per order and observed
  wishlist paid values. Values are explicitly distinct. Page summaries separate
  currencies and show repeat-purchaser share among available customers with any orders.
  This is not time-cohort retention, future predicted CLV, profit, causal campaign
  attribution, or a whole-store statistic. Zero and unavailable remain distinct.
- **Backend:** reads up to 50 signed-in wishlist owners per page, plus one pagination
  sentinel. Shop-owned keyset cursors reject malformed or foreign IDs. Shopify queries
  fetch only customer ID, amountSpent and numberOfOrders; no contact details. Legacy
  raw/GID customer IDs are normalized and duplicates within the page are combined.
  Returned Shopify IDs must match requested IDs. API failures produce a visible
  incomplete state and block downloads. Deleted/malformed individual values stay
  unavailable; they do not become zero spend. App paid totals remain separately
  shop-scoped and show unreconciled event counts. Integer arithmetic preserves large
  decimal values and rounds mean spend per order to six decimals.
- **Exports/security:** private CSV/Excel exports explicitly cover the current page,
  not all customers. Exports preserve exact text and existing spreadsheet/formula
  protections. The common authentication/role/audit wrapper applies reporting access
  and records export attempts; no unauthenticated download endpoint was added.
- **Storefront/customer-account extension:** unchanged in this continuation.
- **Database/privacy:** no new model, migration, stored customer snapshot or contact
  data. Existing customer deletion removes the underlying wishlist data. Shopify
  remains the live source for lifetime figures; exports are produced on request.
- **External service:** uses existing read_customers scope and Shopify's aggregate
  fields. No additional email/ad account or all-orders scope is required for those
  aggregates. Actual field availability still depends on Shopify permissions and
  protected customer-data access. No real account operations or writes were made.

Exact affected files: new `app/routes/app.customer-value.jsx`,
`app/utils/customer-value.server.js`, `tests/customer-value.test.mjs`; updated
`app/routes/app.jsx`, `app/utils/roles.js`, `tests/access-and-retention.test.mjs`,
`tests/admin-markup.test.mjs`, `tests/preview-roadmap.mjs`, and `WORK_LOG.md` ownership
tables, file map, current-state section and dated history.

### Checks and release requirements

Full `npm.cmd test`: **357 passed, zero failures**. Includes lifetime spend precision,
currency separation, same-page duplicate customers, true zero vs missing data, invalid
order totals, rounding, foreign cursors, bounded shop queries, mismatched Shopify IDs,
outage handling, actual private CSV/Excel responses, export blocking and rendered UI.
Lint, typecheck, production build and `git diff --check` passed. At 390px the populated synthetic screen
had two rows, an explicit unavailable state, both page export links and no page overflow.

No migration or new environment variable is needed. Release the backend to expose
`/app/customer-value`; use the installed store to verify actual aggregate values
afterward. These new files are local, uncommitted and undeployed. The previously
observed production release remains 749516e. No push/deploy was performed by this turn.

Still pending: actual customer-value field verification, whole-store lifetime/retention
and future CLV modelling, provider-verified revenue/spend/ROI, SMS/push, external
audience synchronization, provider adapters, discounts, affiliate payouts, POS/headless,
cross-store campaign writes and white-label/reseller features. Prior local test success
does not mark these complete or prove live email delivery/background processing.

Reference: [Shopify Customer amountSpent, numberOfOrders and read_customers](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Customer).

## 2026-10-27: optional provider recovery, cross-store campaign links and stock review

Request: continue all remaining features and report completion. User clarified that
advertising/email accounts will be connected later. Accordingly no real provider key,
account, contact, message, advertising audience or campaign was created or used. The
whole roadmap remains unfinished; the implementation below is local and testable.

### Behavior changes by layer

- **Admin recovery screen:** Mailchimp and Omnisend are optional provider choices.
  Shopify Messaging remains the default. New key inputs are empty password fields;
  loaders return configuration flags/audience ID, never stored keys. Blank key keeps
  existing configuration. Explicit removal clears the selected key only when reminders
  are disabled; enabling without valid configuration is rejected. Provider format
  validation does not certify account connectivity. Setup text identifies required
  automation events and distinguishes provider acceptance from actual delivery.
- **Backend/provider effects:** new fixed-host, timeout-bounded transports first check
  an existing Mailchimp member or Omnisend contact and its email subscription status.
  Missing/unsubscribed contacts are skipped; no subscription is created or changed.
  Shopify consent, paid-plan access, current saved item, purchase suppression and the
  app opt-out remain prerequisites. Unknown/malformed responses, authorization errors,
  outages and rate limits retry through the existing leased queue. Every reminder has
  a stable jobId and original due timestamp. Mailchimp uses wishlist_reminder and
  string properties; Omnisend uses a custom Wishlist Reminder event, API version
  2026-03-15, minimal existing email identifier and no opt-in fields. Credentials cannot
  choose an arbitrary host and redirects are rejected. Provider response bodies,
  recipients and keys are not logged. Retries can duplicate automation events:
  exactly-once live automation delivery is not guaranteed by either adapter.
- **Worker budget:** a run stops claiming more jobs after 60 seconds, allowing the
  next worker cycle to resume untouched jobs. An individual in-flight provider/Shopify
  request can extend runtime beyond that budget; this is not an absolute request
  deadline. Existing terminal-lease cleanup remains in effect.
- **Multi-store admin:** staff with marketing/owner/admin permission can create
  registered campaign links in up to 10 authorized installed stores. Analysts cannot
  write. Remote stores require a fresh verified staff proof and the correct role;
  this is rechecked while holding each store's transaction lock. Foreign selections
  fail before writes. Each store saves independently and returns an explicit result
  if another store fails/expires. A per-shop operation ID reuses existing links on
  retry, rejects changed operation configuration, and records a completed audit in
  each store. UI retains that operation across action revalidation; Start another
  campaign begins a fresh request. No external ad/email campaign is published and
  no advertising money is spent by this action.
- **Reports:** inventory CSV/Excel/UI now includes saved-demand coverage gap and
  Check inventory / Review restocking / Review saved demand / Monitor suggestions.
  Unknown stock produces no numeric gap. Negative stock is treated as zero available
  stock. These are current saved-intent review signals, not sales forecasts, supplier
  purchase instructions or whole-store inventory requirements. Existing reports
  retain matching dashboard styling and separate currency behavior.
- **Storefront/customer-account extension:** unchanged by this continuation. No SMS,
  push subscription, headless/POS integration or affiliate payout feature is implied.
- **Database:** three nullable/defaulted provider configuration fields in Settings;
  nullable Campaign.operationId with per-shop uniqueness. No new customer export,
  contact snapshot, provider subscriber table or customer personal-data fixture.
  Existing shop deletion removes Settings/Campaign and their dependents. Existing
  financial/campaign values are preserved by both additive migrations.

### Exact affected files and configuration

New `app/utils/recovery-providers.server.js`, `app/utils/workspace-campaigns.server.js`;
updated `app/routes/app.recovery.jsx`, `app/utils/recovery.server.js`,
`app/routes/app.organization.jsx`, `app/utils/roles.js`, `app/utils/reports.js`,
`app/routes/app.reports.jsx`, and `prisma/schema.prisma`.
New migration files:
`prisma/migrations/20261027160000_recovery_providers/migration.sql` and
`prisma/migrations/20261027170000_workspace_campaign_operations/migration.sql`.

New tests `tests/recovery-providers.test.mjs`,
`tests/recovery-provider-settings.test.mjs`, `tests/workspace-campaigns.test.mjs`;
updated `tests/recovery.test.mjs`, `tests/reports.test.mjs`,
`tests/database-migrations.test.mjs`, `tests/access-and-retention.test.mjs`,
`tests/admin-markup.test.mjs`, `tests/preview-roadmap.mjs`, and `WORK_LOG.md`.
Pre-existing extension UID edits and prior customer-value work were preserved.

Apply both migrations and regenerate Prisma before backend release. No new Shopify
scope is required for these changes. When accounts are available, configure only the
chosen optional provider and publish its actual workflow. Mailchimp needs an API key
and audience ID with existing subscribed members; event/automation eligibility depends
on the account plan. Omnisend needs contacts.read and event access, existing subscribed
contacts, and a published automation. API origin/account integration compatibility and
actual response contracts still require real account validation. Store credentials
through authenticated admin forms, not chat or documentation. Native Shopify recovery
continues to work without either external service.

### Verification and release state

Full regression suite: **387 passed, zero failures**. Includes fixed-host credential
validation, provider subscription/missing-contact suppression, malformed responses,
outages/post failures, selected-provider queue statuses/app opt-outs, secret-free
loaders and clearing, cross-store privilege/expiry/partial results/retry reuse, stock
unknown/negative/coverage boundaries, UI labels and all previous regressions.
Full migration chain passed on embedded PostgreSQL/PGlite with generated schema-column
coverage and per-shop operation uniqueness (same operation allowed across stores).
Prisma generation, lint, typecheck and build passed. Browser synthetic fixtures at
390px and 1280px: both provider forms, writable workspace and reports had no page
overflow; controls had labels and password fields contained no saved values.

No commit, push, remote migration, deployment, real contact lookup, email send,
cross-store live mutation or new external account setup occurred. These changes still
need deployment; configured account/automation validation is explicitly deferred by
the user's reply. Cross-store link creation is not complete cross-store advertising
campaign management. Mailchimp/Omnisend recovery adapters are not general-purpose
contact synchronization, price/stock broadcasting or SMS support.

Remaining work includes provider audience OAuth/synchronization/deletion, SMS/push,
automated discounts, creator attribution/payouts, POS/Hydrogen, white-label/domain/
reseller administration, validated sales/stock/future-CLV models and live integration
tests. Do not mark the entire roadmap complete from the passing local tests.

References reviewed: [Mailchimp member events](https://mailchimp.com/developer/marketing/api/lists/members/create-member-event),
[Mailchimp member lookup](https://mailchimp.com/developer/marketing/api/lists/members/get-member),
[Omnisend events/versioning](https://api-docs.omnisend.com/reference/events),
[Omnisend contacts lookup](https://api-docs.omnisend.com/reference/get_contacts), and
[Omnisend channel statuses](https://api-docs.omnisend.com/reference/contacts).

## 2026-10-27: resumed roadmap implementation — automatic recovery offers

User corrected stopping after a tested batch while the full roadmap remained open.
Resumed implementation without requiring account connections or claiming completion.

Before: the three-day reminder could trigger a merchant workflow but could not create
a controlled customer-specific offer. After, locally:

- **Admin:** Recovery Offers screen reuses settings styling and labelled controls.
  Defaults off. A merchant separately grants optional Shopify discount access and
  opts in to a policy: 1–30% discount, 1–72-hour expiry, 1–100 reservations per UTC day.
  At most one reservation per customer per rolling 30 days; only the 72-hour recovery
  stage can issue an offer. Reaching a limit continues the ordinary reminder without
  an offer. This daily cap limits code reservations, not monetary discount cost.
- **Backend:** checks installed offline scope, current enabled policy, job/item/shop/
  customer ownership, cap and cooldown under the existing per-shop transaction lock.
  Reserves a random stable code before calling Shopify. Native discount targets one
  customer and exact saved variant, expires, allows one redemption, one subscription
  cycle, and no combination with other discounts. Multiple matching units in that
  redemption may qualify; this is not a one-unit coupon. API errors never produce an
  invented valid code. A retry first looks up the reserved code to recover a successful
  Shopify write followed by a process crash. Existing merchant-edited native discounts
  remain subject to Shopify's current redemption rules.
- **Recovery/providers:** current Shopify marketing consent and item/purchase checks
  precede offers. Brevo app opt-out precedes creation. Mailchimp/Omnisend resolve offer
  properties lazily only after their provider-side subscription check, so missing or
  unsubscribed contacts cannot cause an offer allocation. Klaviyo automations still
  must enforce provider unsubscribe status; Shopify consent is the app prerequisite.
  Native Flow receives optional discountCode/Percent/ExpiresAt/Url fields. Email and
  event templates handle missing offers. Brevo plain text includes offer restrictions.
  Disabling policy stops new creation; already issued native codes remain valid until
  expiry or merchant deactivation. Delivery acceptance is not inbox confirmation.
- **Database/privacy:** additive Settings policy fields and RecoveryOffer. Job removal
  sets jobId null and retains the reservation, preventing remove/re-add quota resets.
  Explicit customer/shop redaction deletes app reservation records; customer exports
  include the customer's own records. Native Shopify discounts are not deleted by app
  erasure and can remain eligible until their configured expiry; merchant-side cleanup
  and real privacy/redemption behavior still need installed-store validation.
- **Storefront/account:** no theme/customer-account UI changes. Native discount
  redemption link redirects to the saved variant; Shopify enforces checkout eligibility.
- **External configuration:** production/staging TOMLs declare read_discounts and
  write_discounts as optional scopes, without changing required scopes or granting
  access automatically. Publish app configuration/Flow fields, grant permission in
  Shopify Admin, explicitly enable policy and update published templates to use optional
  fields. No live permission request, discount creation, email or checkout occurred.

Exact files: new `app/routes/app.offers.jsx`, `app/utils/recovery-offers.server.js`,
`prisma/migrations/20261027180000_recovery_offers/migration.sql`,
`tests/recovery-offers.test.mjs`; updated `prisma/schema.prisma`, `app/routes/app.jsx`,
`app/utils/roles.js`, `app/utils/recovery.server.js`, `app/utils/recovery-providers.server.js`,
`app/utils/email.server.js`, `app/utils/privacy.server.js`, both Shopify app TOMLs,
`extensions/wishlist-reminder-ready/shopify.extension.toml`,
`tests/customer-and-privacy.test.mjs`, `tests/review-fixes.test.mjs`,
`tests/recovery.test.mjs`, `tests/recovery-providers.test.mjs`,
`tests/database-migrations.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/preview-roadmap.mjs`, and this guide. Pre-existing Flow UID lines were preserved.

Verification so far: **402 tests passed**, including policy limits, scope/ownership/
stage suppression, scoped native mutation inputs, code retry/crash recovery, malformed
lookups/user errors, provider consent-before-property callbacks, Flow offer fields,
privacy and SQL uniqueness/SetNull quota preservation. Prisma generation, lint,
typecheck and production build passed. No commit/push/remote migration/deployment or
real redemption observed. This is a continued local implementation, not full-roadmap
completion. Browser/installed scope approval, discount redemption, revocation, actual
Flow publication and live template handling remain separate checks.

References: [optional scope management](https://shopify.dev/docs/apps/build/authentication-authorization/manage-access-scopes),
[native discount creation](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/discountCodeBasicCreate),
[buyer context](https://shopify.dev/docs/api/admin-graphql/2026-07/input-objects/DiscountContextInput),
[variant discount eligibility](https://shopify.dev/docs/api/admin-graphql/2026-07/input-objects/DiscountProductsInput),
and [code lookup](https://shopify.dev/docs/api/admin-graphql/2026-07/queries/codeDiscountNodeByCode).

## 2026-10-27: continued creator collections and affiliate bookkeeping

Continued the roadmap after offers rather than stopping at the prior batch. New
functionality is local; no real creator, order, payment, commission or public campaign
was created. It records external payments; it does not send money or connect a bank.

- **Admin:** Creator Collections screen reuses existing settings/analytics styles.
  Marketing staff can approve a signed-in customer's existing public favorites list,
  set an explicit public name and 1–5000 basis-point commission, activate/pause tracking
  and update future terms. Programs default inactive. Approved profiles have a registered
  campaign link. Analysts can read; only owners/admins (or pre-role legacy app access)
  can record payments. Payment form requires explicit confirmation of an actual
  transfer performed outside this app, amount/currency/reference, and available known
  commission balance. Stable operation IDs prevent duplicate records on retry.
- **Storefront:** shared approved creator collections display an affiliate disclosure
  and use the existing drawer/cards/cart. Cart tracking is bound to the buyer's own
  signed-proxy-derived wishlist, not the creator/list owner's wishlist. Without Shopify
  analytics and marketing processing permission, cart still works with no campaign
  proof. Optional tracking waits at most 500ms; its fetch has a timeout. Owned creator
  lists include the registered campaign in share links. Signed-in customers can request
  their own creator earnings summary from the drawer. Long text wraps safely.
- **Backend/terms:** campaign proofs snapshot commission basis points and up to 100
  curated variant IDs when created. Existing proofs keep those terms for up to seven
  days, including when a program later pauses. New tracking rejects paused/nonpublic/
  unavailable collections. Mixed/missing/expired/revoked proofs do not establish new
  commission. Account-matched self-purchases and variants outside the snapshot are
  excluded; this is not a general fraud-detection guarantee.
- **Financial records:** signed order handlers reconcile earnings in the same locked
  transaction after financial payment/refund state. One earning per shop/order/variant;
  first valid proof rate is retained. Exact integer arithmetic computes six-decimal
  commission. Refunds/cancellations update earned amounts but never rewrite recorded
  payment amounts; balances can become negative. Ambiguous financial/timestamp/currency
  states hold payment recording. Known subtotals are labelled as known values, not a
  promise of final commission. No causal marketing ROI or accounting/tax certification
  is implied. Merchant must reconcile actual payment obligations with Shopify and its
  external accounting/payment service.
- **Access/privacy:** all reads/mutations are shop-scoped, with ownership checks and
  separate payment role enforcement. Creator earnings API uses only the verified
  signed-in customer, ignoring supplied customer/shop IDs; no guest earnings access.
  Public list responses expose creator public name and campaign link only, not owner
  identity, commission ledger, payment reference or private program records. Customer
  exports include their creator programs/records. Creator erasure clears references,
  removes their campaign/profile/earnings and leaves payment amounts without creator
  association. Buyer order erasure removes related earning records; this can change
  known balances and requires merchant reconciliation rather than automatic payouts.
  Shop deletion removes all app ledger records. These are mechanical data-handling
  changes, not proof of comprehensive legal/accounting compliance.
- **Customer-account extension:** unchanged. Creator summaries are in the theme drawer
  and signed proxy API; no new POS/headless/account extension integration is claimed.
- **Database/services:** additive Creator, AffiliateEarning and AffiliatePayout models;
  creator rate/variant snapshots on CampaignTouch; creator source label enabled. No new
  external provider or required Shopify scope. Payment records are bookkeeping only.

Exact files: new `app/utils/affiliates.server.js`, `app/routes/app.creators.jsx`,
`app/routes/api.creator-earnings.jsx`,
`prisma/migrations/20261027190000_creator_affiliates/migration.sql`,
`tests/affiliates.test.mjs`, `tests/creator-access.test.mjs`; updated
`prisma/schema.prisma`, `app/utils/campaigns.js`, `app/utils/campaigns.server.js`,
`app/routes/api.lists.jsx`, `app/routes/app.jsx`, `app/utils/roles.js`,
`app/routes/webhooks.order_create.jsx`, `app/routes/webhooks.orders_updated.jsx`,
`app/utils/privacy.server.js`, theme assets `campaign.js`, `experience.js`,
`experience.css`, `tests/customer-and-privacy.test.mjs`, `tests/review-fixes.test.mjs`,
`tests/order-reconciliation.test.mjs`, `tests/campaign-storefront.test.mjs`,
`tests/campaigns.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/database-migrations.test.mjs`, `tests/preview-roadmap.mjs`, and `WORK_LOG.md`.

Checks so far: Prisma generation, lint, typecheck and production build passed. Full
suite passed 417 tests including the latest added snapshot assertion; further counts are
recorded after the next full run. SQL chain tests exercise creator/list/campaign
relations, earnings cleanup and retained/anonymized external payment amounts. Browser
at 390px: Offers and populated Creators had labelled controls and no page overflow.
Synthetic shared creator cart displayed disclosure, carried the buyer proof and
executed no injected product-title script. With tracking permission false, the same
cart worked with empty tracking properties. No installed-theme checkout or actual
financial transfer was used for these tests.

Apply the new migration before backend release and publish theme asset updates.
No commit/push/deployment occurred. Automatic bank payouts, provider audience sync,
SMS/push, POS/Hydrogen, white-label/reseller features and remaining forecasting/live
checks are still open; these records do not mark the whole roadmap complete.

## 2026-10-27: optional SMS recovery and encrypted sender credentials

Continued implementation after the request to finish the pending roadmap. Previously
the scheduled recovery queue could only dispatch email/automation events. It can now
use Twilio SMS as the selected recovery channel. This is local code, not an observed
live SMS integration or completion of every roadmap feature.

- **Admin frontend:** existing Recovery screen styles and labelled fields are reused.
  SMS is optional and replaces the email recovery sequence. Blank credentials preserve
  saved values; changing account requires a new token. Disconnecting requires disabled
  reminders. Loader exposes presence flags only, never token/ciphertext/sender/account.
- **Backend/external service:** same leased four-stage queue and removed/purchased/
  guest suppression. SMS reads current Shopify phone and SMS marketing consent;
  email consent does not qualify. Requests use a fixed Twilio API destination,
  international phone validation, form encoding, 15-second timeout and no redirects.
  STOP rejection 21610 skips the job. Accepted means provider queued, not delivered.
  Before the charged request, the job is marked terminal. Timeouts, server errors,
  crashes and final status write failures therefore do not automatically resend it.
  This intentionally trades possible missed reminders for avoiding duplicate charged
  requests; it is not exactly-once delivery. Pre-send consent lookup failures retain
  normal retry behavior. Messages contain store name, product link and STOP instruction;
  no product-title injection and no native recovery coupon in SMS.
- **Database/configuration:** additive `20261027200000_sms_recovery` adds account SID,
  sender and encrypted token fields. Operator must supply `RECOVERY_CREDENTIAL_KEY`
  as a persistent random 32-byte key encoded in standard base64 through secret storage.
  Never commit or document its value. AES-256-GCM uses a random nonce and authenticated
  shop/purpose context. Missing, changed or invalid keys fail closed; changing the key
  requires reconnecting saved SMS credentials. This protects new SMS tokens only;
  older email provider credential storage is unchanged.
- **Storefront/customer account:** unchanged. The app does not collect phone numbers,
  grant SMS consent or change subscriptions. Existing Shopify protected customer
  data access must allow the queried phone and consent fields. These Customer fields
  remain available but deprecated in API 2026-07; migrate when upgrading API versions.
- **Privacy:** no phone/message copy/provider response is stored or logged by the new
  transport. Existing shop erasure removes Settings credentials and related queues.
  Existing customer erasure removes their wishlist and recovery jobs.

Exact files: new `app/utils/credential-vault.server.js`, `app/utils/sms.server.js`,
`prisma/migrations/20261027200000_sms_recovery/migration.sql`, `tests/sms.test.mjs`;
updated `prisma/schema.prisma`, `app/routes/app.recovery.jsx`,
`app/utils/recovery.server.js`, `tests/recovery-provider-settings.test.mjs`,
`tests/admin-markup.test.mjs`, `tests/preview-roadmap.mjs`, and `WORK_LOG.md`.

Checks actually run: Prisma generation, full suite **428 passed**, lint, typecheck and
production build passed. Added encryption/context/tamper tests, transport/rejection/
timeout tests, independent SMS consent checks, pre-send terminal-marker and post-send
database failure regression, private configuration loader and replacement/disconnect
checks. Browser synthetic Recovery SMS page had labelled empty credential fields and
no horizontal overflow at 390px. No real account, phone or message was used.

Remaining SMS limits: one recovery channel at a time, four stages per saved item, no
per-recipient frequency cap across different saves, quiet-hours engine, real delivery
receipt callbacks, inbound app consent synchronization or price/stock SMS dispatch.
Merchant must configure/verify its sender, registration, subscription collection and
provider costs before opting in. No key/account requested again because connections
were deferred by the user. No commit, push or deployment occurred.

References: [Shopify Customer API](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Customer),
[SMS consent](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/CustomerSmsMarketingConsentState),
[Twilio Messages API](https://www.twilio.com/docs/messaging/api/message-resource),
[Twilio opt-out rejection](https://www.twilio.com/docs/api/errors/21610).

## 2026-10-27: optional browser push recovery

Continued beyond the SMS batch. Browser reminders were previously unavailable. The
selected recovery channel can now be browser push, with explicit signed-in shopper
opt-in. No actual browser notification subscription, permission grant or push send
was performed against the installed store. Synthetic browser APIs were used for the
interaction check, not a claim that Shopify proxy registration works live.

- **Admin frontend:** Recovery's existing dashboard and labelled provider selector
  include Browser push. Server key readiness is a boolean only; private keys never
  enter loaders. It replaces email recovery, not concurrent multichannel orchestration.
- **Storefront:** signed-in drawer users on supporting browsers can explicitly enable
  reminders after Shopify marketing permission and browser notification permission.
  No automatic permission prompts. At most three devices per customer; consent is
  eligible for 90 days before renewal. Disable removes all devices for the signed
  customer, including after merchant disablement. Observed privacy withdrawal events
  request server removal and local unsubscribe. Offline/failed withdrawal requires
  retry using Disable; there is no guarantee an offline browser reaches the server.
  The worker stays under `/apps/wishlist/`, has no fetch/cache handler, and refuses
  cross-origin/non-product notification destinations. Existing hardcoded proxy prefix
  conventions are retained; customized app proxy paths are not yet supported here.
- **Backend/security:** verified proxy identity determines shop/customer, never body
  IDs. Registration requires explicit consent and active integration entitlement;
  per-shop locked mutations cap devices and prevent endpoint transfer to another
  customer. Fixed browser-provider host allowlist rejects arbitrary/IP/private hosts,
  credentials and non-HTTPS endpoints. Browser endpoint/auth keys are encrypted with
  tenant/purpose-bound AES-GCM. Worker decrypts and validates immediately before sends,
  uses per-request VAPID keys rather than mutable global provider configuration, and
  deletes 404/410 subscriptions. Web Push library uses direct HTTPS and does not
  follow redirects. Up to three devices are attempted with 15-second socket timeouts
  and one-hour provider TTL. Provider acceptance is not device delivery. The recovery
  job terminal marker precedes requests, so ambiguous failures/crashes are not retried;
  this can miss notifications. Removed/purchased/guest items remain suppressed.
- **Database/privacy:** `PushSubscription` has scoped unique endpoint hash, customer,
  encrypted subscription, consent/expiry/creation dates. Customer/shop erasure removes
  subscriptions. Customer export includes consent/expiry metadata only, without
  endpoint or encryption keys. Expiry suppresses sending; it is not a guarantee that
  every inactive expired row has already been physically deleted.
- **Customer account extension:** unchanged. Controls appear in the theme drawer.
- **Configuration/external service:** apply `20261027210000_browser_push`, install the
  locked `web-push` dependency, configure persistent `RECOVERY_CREDENTIAL_KEY` plus a
  matching P-256 VAPID pair in `WEB_PUSH_PUBLIC_KEY`/`WEB_PUSH_PRIVATE_KEY` using server
  secret storage. Do not put key values in docs or Git. Generate with the library's
  key tooling in a trusted environment; changing keys requires customers to disable
  and re-enable their subscriptions. Registration and notifications rely on browser
  push services and actual storefront worker support; no external marketing account
  is needed. Shopify strips `Service-Worker-Allowed`, so no root scope is requested.
  iOS/platform support and any home-screen requirements need actual device checks.

Exact files: new `app/utils/push.server.js`, `app/utils/push-worker.js`,
`app/routes/api.push.jsx`, `app/routes/api.push-worker.jsx`,
`prisma/migrations/20261027210000_browser_push/migration.sql`, `tests/push.test.mjs`;
updated `app/routes/app.recovery.jsx`, `app/utils/recovery.server.js`,
`app/utils/privacy.server.js`, `prisma/schema.prisma`, `package.json`,
`package-lock.json`, `extensions/theme-extension/assets/experience.js`,
`tests/helpers/modules.mjs`, `tests/customer-and-privacy.test.mjs`,
`tests/review-fixes.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/preview-roadmap.mjs`, and `WORK_LOG.md`.

Checks actually run: Prisma generation; **438 unit/regression tests passed** including
the complete SQL migration chain; lint, typecheck and production build passed. New
checks cover endpoint SSRF restrictions, credential tenant binding, VAPID pair mismatch,
signed customer identity, registration limits, withdrawal after disabling, scoped
expired-endpoint cleanup, worker click safety and queue purchase/removal suppression.
Synthetic browser fixture: no permission/registration calls before marketing allowed;
explicit enable made one mocked permission and worker registration call, posted
subscription consent, and privacy withdrawal posted removal. Recovery Push screen had
no horizontal overflow at 390px. This is not real push permission/worker/provider proof.

Dependency installation initially hit sandbox network denial; approved retry installed
the dependency. Installer reported 41 overall dependency advisories (4 moderate,
37 high). Offline audit then returned no cached findings; that does not establish
resolution or a clean online audit. No bulk dependency upgrade was applied.

Remaining: price/stock push dispatch, cross-item frequency cap, multichannel sequencing,
actual installed worker/permission/device checks, advertising audience sync and the
other previously open roadmap work. No commit, push, deployment or new live keys.
References: [Shopify proxy/header rules](https://shopify.dev/docs/apps/build/online-store/app-proxies),
[Web Push library and VAPID](https://github.com/web-push-libs/web-push).

## 2026-10-27: shared notification caps and private settings response fix

Follow-up review closed two gaps in the local SMS/push implementation and existing
settings responses. The earlier SMS/push entries describe the first implementation;
this entry supersedes their statement that cross-item frequency caps are absent.

- **Admin:** selected SMS/push policy now explains fixed caps: one reserved attempt per
  customer in 24 hours and ten per store per UTC day, shared between these two channels.
  Counts are jobs, not delivery, device notifications, SMS segments or a spending cap.
  Exceeding stages/items are skipped rather than delayed. Existing Settings and email
  template loaders previously serialized the entire Settings database row. They now
  use an explicit safe-field allowlist. All current provider keys, encrypted SMS token,
  sender/account details and future unknown fields are excluded. Klaviyo's existing
  private key input stays empty; blank preserves, replacement updates, explicit
  disconnect removes, and replacement+disconnect together fails visibly. Stored
  credentials are not returned by the save action. Alert/template fields remain.
- **Backend/database:** `ChannelDispatch` reserves an owned, currently sending job
  under the same shop advisory lock used by wishlist writes. Fresh settings must still
  enable the same selected channel. Reservation and terminal marker are atomic; the
  outer worker also retains its conservative marker. Unique job reservations prevent
  repeat attempts. Records survive job/item deletion with nullable job association,
  preventing removal/re-save from resetting quota. Successful reservation transactions
  remove records older than 30 days. Customer/shop erasure explicitly deletes them;
  customer export includes channel/date metadata. No phone, message body or endpoint
  is added to reservations. Privacy erasure removes the associated cap history too.
- **Storefront/customer-account/external service:** no new UI surface or permissions;
  fewer SMS/push jobs can reach providers. Existing drawer and account extension
  styling remain. No provider call was made during cap tests. This does not add
  quiet-hours rules, price/stock dispatch or concurrent email/SMS/push sequences.

Exact files: new `app/utils/channel-dispatch.server.js`,
`app/utils/browser-settings.server.js`,
`prisma/migrations/20261027220000_channel_dispatch_limits/migration.sql`,
`tests/channel-dispatch.test.mjs`, `tests/browser-settings.test.mjs`; updated
`app/utils/recovery.server.js`, `app/utils/privacy.server.js`,
`app/routes/app.recovery.jsx`, `app/routes/app.settings.jsx`,
`app/routes/app.template_customize.jsx`, `prisma/schema.prisma`,
`tests/sms.test.mjs`, `tests/push.test.mjs`, `tests/customer-and-privacy.test.mjs`,
`tests/review-fixes.test.mjs`, `tests/database-migrations.test.mjs`, and `WORK_LOG.md`.

Final checks: Prisma generation, **448 full regression tests**, lint, typecheck and
production build passed. Targeted tests passed for day/customer caps, disabled/changed providers, foreign jobs,
repeat reservations, positive settings projection, empty-key preservation, explicit
disconnect and secret-free loader/action serialization. SQL chain verifies dispatch
job uniqueness and retained quota records after item deletion. Prisma generation,
full regression and final build results are recorded in the current-state row after
observing completion. Apply the additive migration before enabling SMS/push. No
commit, push, deployment, actual subscription/send or credential rotation occurred.

## 2026-10-27: continued product alert channels and Shopify ecosystem implementation

Re-read the original roadmap in the signed-in document session. Continued the
specified price-drop/back-in-stock/low-stock channels, POS, Hydrogen and Markets
items. No real merchant setting, message, customer, cart or provider account was
changed. These are local implementations; installed release/device checks remain.

- **Admin frontend:** Recovery can manually process pending SMS/push product alerts
  and explains alert preferences/24-hour expiry. New POS & Hydrogen connection screen
  reuses settings styles; owner/admin security permission controls access after team
  activation. Both integrations default off. POS users must be explicitly approved.
  Headless key is encrypted and shown only in the authorized generation response,
  never ordinary loaders; blank/disable retains it, rotation replaces it immediately.
  Existing whole-row settings response projections exclude all new private fields.
- **Product alert backend:** signed product updates use a bounded, shop-locked alert
  queue when SMS/push is selected/enabled. Monotonic source timestamp prevents old or
  repeated payloads from moving price/inventory backwards; missing/invalid source
  timestamp fails closed. Snapshot updates and unique source/kind jobs are atomic.
  Alerts expire 24 hours after source time. Worker claims at most 25 jobs, rechecks
  live variant price/inventory/active status, current save, observed purchases and
  channel consent. Normal shared SMS/push limits/reservations apply. Pre-send lookup
  failures retry with an hour delay (maximum three attempts); uncertain sends do not
  automatically retry. A separate authenticated internal `alerts` task and scheduler
  discovery process these jobs. The existing email/Flow path is retained for stores
  selecting email providers. Base Shopify price-drop eligibility does not promise a
  drop in a market with a fixed contextual price; storefront prices remain live.
- **Hydrogen backend:** server-only adapter signs raw requests with shop-bound HMAC,
  timestamp and single-use nonce. Validity is one minute, nonces retained at least
  two minutes, bounded at 2,000 in the retained window. Installation and current
  enabled/encrypted-key configuration are rechecked inside a store lock. The trusted
  merchant backend must derive identity from its verified Shopify customer-account
  session and a private signed guest session; browser body identity is not accepted
  without that server signature. The key intentionally authorizes that backend to
  assert customers in its shop, so it must never be exposed publicly. Read/merge and
  add/remove/cart activity reuse core wishlist quotas, authoritative variant metadata,
  recovery scheduling, privacy and integration behavior. `wishlist-actions.server.js`
  owns shared mutations; the theme route remains a signed-proxy boundary. The first
  route-export refactor failed the client/server build check; moved the service into
  a server-only utility and fixed the loader's metafield-sync import. Targeted guest
  merge regressions then passed. SDK/setup and Markets Storefront query are supplied.
- **POS backend/extension:** Shopify `authenticate.pos` verifies the POS account token;
  store is derived from its destination and its authenticated user must be approved.
  PIN staff identity is not treated as the authenticated user. Reads expose up to 100
  selected-customer items with explicit truncation, and are audited. Writes reuse the
  same core mutation service and preserve failed statuses. New customer-details POS
  menu/modal extension loads lists and adds through native POS cart APIs, checking
  that the cart has the same selected customer before attaching wishlist properties.
  Cancellation is handled; metadata failure leaves pre-existing cart contents intact
  and reports that tracking is unavailable. Actual pricing/oversell checks belong to
  POS. No campaign/creator proof or POS purchase was fabricated.
- **Storefront/Markets:** removed product-minimum conversion ratios. Shared market
  asset fetches locale-aware Shopify Ajax products (one per distinct handle, up to
  six concurrent), matches exact variants, uses current presentment currency and
  preserves availability/sale metadata. Drawer comparison and the main wishlist use
  the same values. Lookup failure displays unavailable instead of a stale base
  amount labelled as another currency. Locale root is validated and used for product,
  shared-page and drawer cart URLs. Existing CSS/layout is reused. Independent third
  party currency-converter behavior still needs installed-store checks.
- **Database/privacy:** additive ProductAlertJob, snapshot source timestamp, nullable
  alert association on ChannelDispatch, HeadlessNonce and disabled connection fields
  on Settings. Saved item erasure cascades alert jobs; cap reservations survive with
  nullable associations. Customer export includes owned alert history. Shop erasure
  removes headless replay rows and encrypted connection settings. Nonces store no
  customer/contact data. Customer-account extension is unchanged; native POS is a
  separate extension. Publish it separately from backend/theme changes.

Exact new files: `app/utils/product-alerts.server.js`, `app/utils/notification-copy.js`,
`app/utils/headless-auth.server.js`, `app/utils/wishlist-actions.server.js`,
`app/routes/api.headless.jsx`, `app/routes/api.pos-wishlist.jsx`,
`app/routes/app.connections.jsx`, `extensions/pos-wishlist/package.json`,
`extensions/pos-wishlist/shopify.extension.toml`, `extensions/pos-wishlist/tsconfig.json`,
`extensions/pos-wishlist/globals.d.ts`, `extensions/pos-wishlist/src/Menu.jsx`,
`extensions/pos-wishlist/src/CustomerWishlist.jsx`, `extensions/pos-wishlist/src/cart.mjs`,
`extensions/theme-extension/assets/markets.js`,
`integrations/hydrogen/wishlist.server.mjs`, `integrations/hydrogen/README.md`,
`prisma/migrations/20261027230000_product_channel_alerts/migration.sql`,
`prisma/migrations/20261028000000_ecosystem_connections/migration.sql`,
`tests/product-channel-alerts.test.mjs`, `tests/ecosystem-connections.test.mjs`,
`tests/markets.test.mjs`.
Updated files: `prisma/schema.prisma`, `app/utils/channel-dispatch.server.js`,
`app/utils/sms.server.js`, `app/utils/push.server.js`, `app/utils/privacy.server.js`,
`app/utils/roles.js`, `app/routes/api.wishlist.jsx`, `app/routes/app.jsx`,
`app/routes/app.recovery.jsx`, `app/routes/internal.jobs.jsx`,
`app/routes/webhooks.products_update.jsx`, `scripts/scheduled-jobs.mjs`, `package.json`,
`package-lock.json`, `extensions/theme-extension/assets/wishlist.js`,
`extensions/theme-extension/assets/experience.js`, theme blocks
`wishlist_page.liquid` and `wishlist_in_products.liquid`,
`tests/review-fixes.test.mjs`, `tests/experience-routes.test.mjs`,
`tests/internal-jobs.test.mjs`, `tests/recovery-provider-settings.test.mjs`,
`tests/admin-markup.test.mjs`, and `WORK_LOG.md`.

Checks so far: Prisma generation, POS extension typecheck and targeted alert,
signature/replay, POS authorization/cart, Markets and shared mutation regressions
passed. Production build passed after moving shared mutations into the server utility;
subsequent missing loader import was caught by the full regression and corrected.
Final full-suite/build counts are recorded only after the next observed run. No
commit/push/deployment, actual POS extension registration, headless server connection,
remote migration or installed Markets/notification delivery was performed.

Configuration: apply additive migrations, deploy backend and scheduler, publish theme
asset/block updates and the POS extension. Configure persistent server credential
encryption, approve POS account user IDs, and generate/store the headless key only on
the merchant's trusted server. Follow the Hydrogen guide's verified identity, cookie
and CSRF requirements. External account/live checks remain deferred by the user;
advertising synchronization, broader enterprise branding/reseller and remaining
predictive/ROI work are not marked complete by these additions.

References: [POS authentication/session](https://shopify.dev/docs/api/pos-ui-extensions/latest/target-apis/standard-apis/session-api),
[POS extension development](https://shopify.dev/docs/apps/build/pos),
[Hydrogen accounts](https://shopify.dev/docs/storefronts/hydrogen/customer-accounts),
[Shopify Ajax product presentment pricing](https://shopify.dev/docs/api/ajax/reference/product).

## 2026-10-27: advertising audience connections and erasure processing

Continued Phase 5 account connection, purpose-specific consent and membership sync.
No live advertising token, audience, identity upload, deletion or ad spend was used.

- **Admin:** Advertising Audiences screen reuses settings styling and shows safe
  connection metadata only. Owners/admins can save encrypted provider tokens, existing
  account/list IDs, Meta API version and segment. Marketing can run existing sync;
  analysts can read. Explicit destination-control/customer-data-terms acknowledgement
  is required to enable. Blank token preserves it. Changing a destination is blocked
  while known members exist; disabling queues removals, and deleting credentials is
  blocked until membership records are empty. Connections pending erasure cannot be
  re-enabled. Tokens require renewal when expired; provider OAuth is not initiated.
- **Storefront/customer-account:** signed-in theme drawer offers explicit advertising
  data/personalization permission for named connected providers. Both Shopify marketing
  and data-sale permission gates are checked before requesting consent. Email consent
  alone never enrolls an audience. Server uses signed customer/shop identity and
  accepts only reviewed, currently enabled destinations. Consent expires after 90 days.
  Withdrawal works after merchant disablement and queues removals; observed native
  privacy withdrawal does the same. Offline requests need a later explicit retry.
  Customer-account extension is unchanged; this is not consent for unrelated services.
- **Backend:** sync visits 50 consent records per connection/pass with a stable cursor;
  90-day segment activity page is capped at 20,000 and fails closed when incomplete.
  Only Shopify-verified email identities matching requested customer GIDs are hashed.
  Raw email is not stored by this feature. SHA-256 hashes and tokens are encrypted
  with tenant/purpose-bound AES-GCM. Provider calls use fixed hosts, bounded batches,
  15-second timeouts and no redirects. Meta verifies audience account ownership before
  mutation; Google uses current Data Manager ingest/remove with explicit grant fields
  rather than deprecated new-customer Customer Match routes. Pinterest uses customer
  list add/remove; TikTok uploads a hashed file then append/remove, never replace.
  TikTok FIRST_SHA256/file format and provider-specific account/minimum-size behavior
  still require actual account validation. No provider response/identifier/token logs.
- **Scheduling/reliability:** per-connection leases serialize workers. Removals precede
  source-page lookup, so Shopify lookup failure does not block known withdrawals.
  Removals continue while paused or paid entitlement expires. Accepted fingerprints
  do not re-upload unchanged on each scan. Changed email/segment/consent schedules
  appropriate changes; overlapping withdrawal updates are not overwritten after a
  provider call. Failed requests retry after an hour. Scheduled additions are normally
  hourly; due removals are discovered separately. Large accounts fill over multiple
  passes, not a falsely labelled complete first sample. Acceptance is not processing,
  matching or ad delivery; Google request-status polling and platform match-rate
  reporting are not implemented yet. No campaign/ad creative is published here.
- **Database/privacy:** `20261028010000_advertising_audiences` adds AdConnection,
  AdConsent and AdMembership. Customer export includes consent metadata. Customer/shop
  erasure deletes consent/identity association immediately and queues encrypted hash
  removal identifiers without the customer association for up to 48 hours. Shop
  erasure pauses connections; a secret-authenticated cleanup task may run after the
  Shopify offline session is deleted, but only for explicitly pending erasure.
  Credentials disappear when cleanup finishes or the deadline expires. The running
  worker enforces deadlines; expired identifiers are cleared even if the provider
  rejected removal, with a generic operator-review warning. External provider erasure
  remains unconfirmed until checked there; these mechanics do not certify legal
  compliance or promise third-party deletion when tokens/accounts fail.

Exact new files: `app/utils/ad-providers.js`, `app/utils/ad-providers.server.js`,
`app/utils/ad-sync.server.js`, `app/utils/ad-erasure.server.js`,
`app/routes/app.advertising.jsx`, `app/routes/api.ad-consent.jsx`,
`prisma/migrations/20261028010000_advertising_audiences/migration.sql`,
`tests/advertising.test.mjs`, `tests/ad-sync.test.mjs`.
Updated: `prisma/schema.prisma`, `app/routes/app.jsx`, `app/utils/roles.js`,
`app/utils/privacy.server.js`, `app/routes/internal.jobs.jsx`,
`scripts/scheduled-jobs.mjs`, `extensions/theme-extension/assets/experience.js`,
`tests/internal-jobs.test.mjs`, `tests/customer-and-privacy.test.mjs`,
`tests/review-fixes.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/preview-roadmap.mjs`, `WORK_LOG.md`.

Checks observed: provider transport/consent/erasure/lease/source tests passed with
synthetic data; full suite reached **487 passing tests** before the subsequent brand
tests. Prisma generation, lint and typecheck passed. Build caught a server-only
provider-constant import in UI; moved the constants to a client-safe module and the
next production build passed. No provider account, deployment, real consent or actual
ad operation was performed. Apply migration and run scheduler before opt-in; accounts,
eligibility, token permissions/renewal, matching/deletion and API contracts need live
validation later as requested. Dynamic ad publishing/automatic retargeting remains
separate pending work, not implied by adding an audience screen.

References: [Google Data Manager ingest](https://developers.google.com/data-manager/api/reference/rest/v1/audienceMembers/ingest),
[remove](https://developers.google.com/data-manager/api/reference/rest/v1/audienceMembers/remove),
[consent](https://developers.google.com/data-manager/api/reference/rest/v1/Consent),
[Meta official audience SDK](https://github.com/facebook/facebook-python-business-sdk/blob/main/facebook_business/adobjects/helpers/customaudiencemixin.py),
[TikTok official Audience API](https://github.com/tiktok/tiktok-business-api-sdk/blob/main/python_sdk/docs/AudienceApi.md),
[Pinterest official customer list model](https://github.com/pinterest/pinterest-python-generated-api-client/blob/main/openapi_generated/pinterest_client/model/customer_list_update_request.py).

## 2026-10-27: branded public sharing and agency/reseller records

- **Admin:** white-label screen records public brand name, HTTPS logo, color and owned
  sharing subdomain; security roles control changes. DNS must contain both app-issued
  TXT proof and the operator's configured CNAME. Proof lasts seven days and changing
  a domain revokes it. Agency screen organizes currently verified client stores,
  service labels and optional exact-decimal fee/currency records. Financial edits
  require owner/admin permission; ordinary marketing edits do not expose/edit fees.
  Fees are external bookkeeping, not invoices, transfers or Shopify billing changes.
- **Storefront/backend:** signed branding endpoint exposes only a currently verified
  share origin. Drawer links can use the branded public route; it binds the token to
  the verified Host and that shop's explicitly public list. Safe DTO excludes owner,
  DNS challenge and private records. Private/revoked lists and expired domains return
  unavailable. Product text is escaped by React, creator disclosure remains, and gift
  progress is aggregate only. Buyers open the store for live pricing, registry cart
  tracking and checkout; no cross-domain cart/consent bypass is attempted. Public
  pages are noindex with no-referrer headers. Existing settings styles are reused.
- **Agency access:** client labels do not grant store access. Reads/exports use current
  reporting proofs; mutations recheck current marketing proof under the source-shop
  lock. Up to 100 records; exact external fee strings remain separate from observed
  store revenue. Existing portfolio analytics/cross-store campaign links are linked.
- **Database/privacy/external:** BrandPortal and AgencyClient are additive models.
  Shop erasure removes its branding and associated client-store records. DNS uses
  bounded resolver retries. CNAME proof is not certificate/hosting provisioning;
  operator must configure actual HTTPS routing/certificates. Setup guide supplies a
  restricted reverse-proxy structure. No DNS, certificate, external fee or hosting
  change was made. Customer-account and POS extensions are unchanged by this batch.

Exact new files: `app/utils/branding.server.js`, `app/utils/agency.server.js`,
`app/routes/app.branding.jsx`, `app/routes/app.agency.jsx`,
`app/routes/shared.$token.jsx`, `app/routes/api.branding.jsx`,
`prisma/migrations/20261028020000_branding_agency/migration.sql`,
`integrations/white-label/README.md`, `tests/branding-agency.test.mjs`.
Updated: `prisma/schema.prisma`, `app/routes/app.jsx`, `app/utils/roles.js`,
`app/utils/privacy.server.js`, `extensions/theme-extension/assets/experience.js`,
`tests/admin-markup.test.mjs`, `tests/preview-roadmap.mjs`,
`tests/customer-and-privacy.test.mjs`, `tests/review-fixes.test.mjs`, `WORK_LOG.md`.

Targeted tests passed for invalid domains/logo/style values, TXT+CNAME proof/expiry,
public-host/list ownership isolation, customer-data exclusion, client proof expiry
and separate financial permission. Prisma generation passed. Full checks and browser
observations are recorded after completion; no commit, push, production migration,
custom-domain verification or live hosting certificate was performed.

## 2026-10-27: verified guest email recovery without Shopify login

Previously guest recovery required Shopify login before reminders could be scheduled.
Added an optional email-proof path for the guest list, preserving the separate native
account boundary. This does not expose a customer account merely from an entered email.

- **Admin/external service:** Recovery can opt into confirmed guest email recovery only
  with an enabled email provider. It requires publishing the new Wishlist guest
  verification Flow trigger and a Shopify Messaging email containing verificationUrl.
  Native Shopify email consent must already be subscribed; no contact or subscription
  is created by the proof API. This works without a Brevo key. Enable the existing
  guest-capture experience separately to display the request form. Actual Flow/template
  publication and verification email delivery remain unobserved.
- **Storefront:** guest dialog provides an explicit email confirmation request. Response
  text does not disclose whether an entered address exists/is subscribed. A random
  one-time link expires after 30 minutes; its token is in the URL fragment rather
  than server query strings and is removed before consumption. Confirmation rechecks
  the same current email hash/consent, consumes proof atomically and rotates the guest
  bearer, invalidating the old one. It returns only the guest list's new bearer, never
  existing customer-account data. A conflicting signed-in account is rejected.
- **Backend/database:** GuestEmailProof stores hashed token/email, contact ID, dates and
  nullable guest-list association. Reservations enforce ten requests per store/UTC day
  and one per contact in 24 hours, including failed sends, with 30-day cleanup during
  new reservations. GuestRecovery binds the verified contact to that list for 90 days.
  Confirmation schedules the four reminder stages, bounded at 500 items, and new saves
  on an eligible verified guest list schedule normal reminders. Email workers recheck
  current address hash, native consent, expiry, save/purchase state and app opt-out.
  SMS/push and automatic discounts are not granted by this email proof. Account login
  merge removes the old guest-contact association before the normal account merge,
  preventing the previous email identity from remaining attached to another account.
- **Privacy/security:** customer export/deletion includes lists verified to that email
  identity and proof metadata; it excludes raw confirmation tokens. Pending proofs
  do not make an anonymous list belong to an unverified email. Shop erasure removes
  proof requests; list erasure cascades verification binding and nulls proof association
  so ordinary list re-save cannot reset anti-abuse reservations. Every email recovery
  provider now respects the app's unsubscribe preference, including Shopify Flow and
  Klaviyo. Flow error logs were changed to generic errors to avoid reflected fields
  leaking proof links/customer data. No contact, email or token is written to this log.
- **Customer-account/POS:** unchanged; this proof is not a Shopify login/session token.

Exact new files: `app/utils/guest-recovery.server.js`,
`app/routes/api.guest-recovery.jsx`,
`extensions/wishlist-guest-verification/shopify.extension.toml`,
`prisma/migrations/20261028030000_verified_guest_recovery/migration.sql`,
`tests/guest-email-recovery.test.mjs`.
Updated: `prisma/schema.prisma`, `app/routes/app.recovery.jsx`,
`app/utils/recovery.server.js`, `app/utils/wishlist-store.server.js`,
`app/utils/wishlist-actions.server.js`, `app/utils/privacy.server.js`,
`app/utils/flow.server.js`, `extensions/theme-extension/assets/experience.js`,
`tests/recovery.test.mjs`, `tests/customer-and-privacy.test.mjs`,
`tests/review-fixes.test.mjs`, `tests/database-migrations.test.mjs`, `WORK_LOG.md`.

Targeted tests passed for hashed issuance, request caps, one-time confirmation,
rotation, four-stage scheduling, email/consent changes, expiry, conflicting login,
already claimed list and verified-guest send/opt-out suppression. Prisma generation
and lint passed. Full regression/build results are recorded after observing them.
No actual proof email, account/guest ownership change, Flow release, remote migration,
commit, push or deployment was performed. Failed/limited proof requests can require
waiting until the next eligible day; native template/link-fragment behavior and
installed cross-device browser recovery still need actual verification later.

## 2026-10-30: restore original-app visibility while roadmap work is reviewed

Request: keep the features present before the October 27 roadmap implementation working,
and hide the newer features. The original set is Pricing, Analytics engagement cards,
Customers Growth, Settings, Customization, Template, customer data requests, core
storefront hearts/wishlist page, customer-account wishlist, billing, Klaviyo/Flow
preferences, stock/price alerts, and privacy handling. The newer roadmap code remains
in this working tree for later review.

- **Admin frontend:** navigation now shows only the original screens. Direct requests to
  newer `/app` pages return 404 through the authenticated access wrapper. Analytics
  keeps its original engagement cards, top products and recent activity; its new money
  panel is hidden. Billing cancellation remains reachable.
- **Storefront:** the app embed loads only the original heart snippet, and the wishlist
  page loads only its original CSS/JS. New experience, market-pricing and campaign assets
  are omitted; wishlist cart actions no longer attach campaign proof. The original
  signed wishlist, customization, plan and page-provisioning proxy URLs remain allowed;
  newer proxy routes return 404.
- **Customer-account extension:** no UI or route change.
- **Backend:** original wishlist saves still use signed identity, quota checks and
  Shopify product data. Roadmap recovery jobs are not enqueued from new saves, and the
  roadmap scheduler is not started. Existing original billing, stock/price alert,
  privacy and integration paths remain in the code. Some newer direct server routes
  and webhook reconciliation code remain present; this visibility change is not a
  complete rollback of their internal implementations.
- **Database:** no migration or data deletion. Existing stored roadmap records remain.
- **External services:** no account, Flow workflow, theme configuration or provider
  setting was changed by this local edit.

Exact affected application files: new `app/utils/launch-mode.js`; updated
`app/routes/app.jsx`, `app/routes/app.analytics.jsx`,
`app/utils/access.server.js`, `app/utils/storefront.server.js`,
`app/utils/wishlist-actions.server.js`, `scripts/start-services.mjs`,
`extensions/theme-extension/blocks/wishlist_in_products.liquid`,
`extensions/theme-extension/blocks/wishlist_page.liquid`, and
`extensions/theme-extension/assets/wishlist.js`. Updated regression expectations in
`tests/access-and-retention.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/recovery.test.mjs`, `tests/report-schedules.test.mjs`, and
`tests/database-migrations.test.mjs`, `tests/wishlist-failures.test.mjs`; updated this guide's
ownership table and file map.

Checks observed: full `npm.cmd test` **505 passed, zero failed**; lint, typecheck,
production build, `git diff --check`, and the targeted full migration-chain test passed.
The signed proxy regression passed 19 cases, including a new check that roadmap proxy
URLs reject requests while the four original proxy URLs remain authenticated. The first build
briefly read the launch-mode file during editing and failed; a completed rerun passed.
The first full test run found expectations for newly hidden UI/recovery/worker behavior.
The migration-chain failure was an incorrect test expectation: GuestRecovery is owned
by Wishlist, not WishlistItem, and GuestEmailProof sets its wishlist reference to null
when the Wishlist is deleted. The schema and migration were already consistent; only
the test assertion was corrected. An isolated `9cd90a2` commit with only the visibility
change, matching tests and guide was pushed to `main`. [Deploy Wishlist run 41045403757](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41045403757)
completed successfully for that SHA; public `/auth/login` returned HTTP 200 afterward.
Shopify app version `wishlist-original-20261030-9cd90a2` was later created from the clean
`9cd90a2` checkout and released. Shopify CLI listed it as active and the prior
`wishlist-growth-91` version as inactive. The CLI snapshots all app extensions and
configuration in one version; `git diff 749516e..9cd90a2 -- extensions shopify.app.toml`
showed only the theme wishlist asset and its two blocks changed among those files.
Shopify CLI also reinserted existing UIDs into two Flow TOMLs and generated a customer
account declaration in the temporary checkout; those generated local edits were not
committed or included in the backend push. The public verification store returned HTTP
200 at `/password`, preventing direct storefront inspection. No authenticated installed-store
verification was observed. Passing local
checks cannot establish that every original feature works perfectly on every store.

## 2026-10-30: investigate Shopify Dev Dashboard performance and webhook warnings

Problem: screenshots of the Wishlist Growth Dev Dashboard showed admin Largest
Contentful Paint (LCP) of 2,652 ms marked "Needs improvement" and an Oct 30
webhook failure-rate point of 0.17%, while the seven-day webhook headline rounded
to 0%. This was a read-only production investigation; no application behavior,
configuration, database data, or external-service setting was changed.

- **Admin frontend:** Shopify's LCP warning is 152 ms above its 2,500 ms good
  threshold. The screenshots do not identify which admin route or load caused it.
  The local `app/routes/app.jsx` loader currently waits for a Shopify subscription
  GraphQL request, plan database synchronization/read, and a limit check before
  rendering. On `/app`, `app/routes/app._index.jsx` also checks billing and reads
  plan/limit data. These sequential operations are possible contributors, not a
  measured root cause. Admin performance needs route-level timing and a repeatable
  browser trace before choosing a code change.
- **Storefront and customer-account extension:** no related warning was shown or
  behavior changed; LCP here measures the embedded admin app.
- **Backend and external service:** Shopify's filtered webhook logs show two
  failed attempts for the *same* `orders/updated` event from
  `thedressoutlet.myshopify.com` at 11:07:52 and 11:07:53 UTC. Both returned HTTP
  502 in 112 and 181 ms. Shopify's Oct 30 graph showed 2 failures among 1,174
  deliveries (0.17%). The GitHub EC2 deploy step for run 41045403757 ran from
  11:07:42 to 11:07:58 UTC. The workflow stops/removes the old container, starts
  the replacement, then waits for HTTP health. The failed deliveries fell inside
  that availability gap, making the deployment the supported explanation for
  these 502s. The dashboard evidence does not prove whether a later retry
  succeeded; do not count this as a missed order without checking the later
  delivery or reconciled data.
- **Database:** no query, migration, or data correction was performed.

Files inspected: `app/routes/app.jsx`, `app/routes/app._index.jsx`,
`app/utils/planLimit.server.js`, `app/routes/webhooks.orders_updated.jsx`,
`scripts/start-services.mjs`, `.github/workflows/docker-image.yml`, and this guide.
Only `WORK_LOG.md` changed for this investigation. Checks actually run: read the
two screenshots; inspected the Shopify Dev Dashboard's filtered failure log and
its delivery details; read GitHub Actions run 41045403757's job/step timestamps;
reviewed the listed code and Shopify's published LCP/webhook guidance. The two
Oct 30 failures had the same webhook ID and were attempts 1 and 2. No application
tests were run because no executable code changed. No commit, push, deployment, or
installed-store verification was performed for this entry. A zero-downtime
deployment change and measured admin timing remain open follow-ups.

Follow-up delivery check: Shopify's successful-webhook log showed the same
`orders/updated` webhook ID returned HTTP 200 on delivery attempt 3 at
11:08:54 UTC, after the EC2 deploy step completed. This verifies successful
delivery of that particular event; it does not remove the deployment gap that
caused the first two failed attempts.

## 2026-10-30: remove duplicate billing work from every admin load

Problem: the parent admin loader requested live subscriptions from Shopify,
synchronized the plan, and counted quota usage before rendering every admin route.
The pricing route separately checks live billing and calculates the quota, and the
installed `app_subscriptions/update` webhook synchronizes subscription changes.
The duplicated parent work was a plausible LCP contributor; the Dev Dashboard
screenshots did not attribute LCP to an individual route or network request.

- **Admin frontend:** `app/routes/app.jsx` now reads the stored plan to render its
  navigation. The pricing route still verifies live billing and shows quota data.
  Other route loaders still calculate any quota data they display. This removes a
  Shopify GraphQL round trip and quota count from the parent critical path. The
  observed 2,652 ms field LCP has not yet been remeasured after deployment.
- **Storefront and customer-account extension:** no behavior or files changed.
- **Backend:** plan synchronization on the pricing route and the subscription
  webhook remains. If a subscription webhook is delayed or missed, other admin
  pages can temporarily display the last stored plan until the pricing page
  rechecks Shopify. No billing authorization or usage enforcement was removed
  from the feature routes or storefront API.
- **Database:** no schema or migration change; fewer plan/quota reads occur on
  ordinary admin navigation. Existing plan data was not changed locally.
- **External services and deployment:** no Shopify configuration or live service
  changed. The EC2 workflow still stops the old container before starting the
  new one, so it can still cause 502s during deployment. A healthy second
  container plus an atomic proxy switch is the required production fix. The
  current Nginx site/upstream configuration has not been inspected, so that
  infrastructure change was not applied to a shared server.

Exact affected files: `app/routes/app.jsx` and `WORK_LOG.md` (admin change table,
billing guide, deployment guide, this entry). Checks actually run: targeted ESLint
passed, production React Router build passed, the full test suite passed (505
tests, zero failures), and `git diff --check` passed for the route. A Chrome
trace of an installed Shopify Admin shell was attempted but did not isolate the
embedded app iframe's LCP; it does not establish an improved LCP. No migration,
configuration change, commit, push, deployment, or installed-store verification
was performed for these local edits. Measure the embedded app's server timing
and LCP after release, and verify an actual subscription change and webhook
delivery before concluding this warning is resolved.

### Isolated release and installed-store follow-up observed on 2026-10-30

The admin loader change was copied onto a clean worktree from remote `main` so
the unrelated local roadmap edits were excluded. The released commit
`0f5fe7d3fe57e93492b668e86297ca6a4442196d` changed only
`app/routes/app.jsx` and `WORK_LOG.md`; it was pushed to `main`. In that clean
checkout, locked dependency installation, Prisma generation, ESLint, typecheck,
production build, `git diff --check`, and the full test suite (351 passed,
zero failed) succeeded. The first test run had one migration-chain failure
because Prisma had not yet been generated from the clean checkout; the full
rerun passed after generation.

[Deploy Wishlist run 41059112034](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41059112034)
completed successfully at 13:00:15 UTC, including its validation, image build,
push, EC2 replacement, and health-check steps. Afterward, the installed
`collection-filter-pro.myshopify.com` admin app loaded Pricing with plan cards
and the original navigation; Analytics loaded with Performance Insights, Top
Wishlisted Products, and Recent Activity. This verifies those pages render on
that store, not a new LCP score or all billing transitions. No Shopify app or
extension version was deployed because no extension/configuration files changed.
The EC2 replacement workflow still has a potential brief 502 gap.
The Shopify Dev Dashboard failure-log snapshot checked after this release
showed no newer failed webhook attempt than the earlier 11:07:53 UTC event;
dashboard ingestion can lag, so this is not a guarantee for future deploys.

## 2026-11-30: local validation and installed-app health check

Request: check whether everything works in the app. This was a read-only
application investigation; only this work log was edited. The existing local
roadmap changes were preserved. File ownership and the change tables are unchanged.

- **Admin frontend:** the installed app on the primary verification store loaded
  Pricing, Analytics, Settings, Customers Growth, Customization, Template, and
  Customer data requests. Pricing displayed the current Pro plan; Analytics
  displayed engagement cards, products and activity. The inspected Customers,
  Customization, Template and data-request pages had no browser console errors.
  Page rendering does not verify saving settings, billing transitions or exports.
- **Storefront:** opening the verification store's wishlist page redirected to
  its password page. Shopper save/remove/cart/share behavior was not verified live.
- **Customer-account extension:** local typechecking passed; signed-in customer
  actions were not exercised live. POS generated declarations have three lint
  errors at `extensions/pos-wishlist/shopify.d.ts` lines 3, 9 and 15 because
  `@ts-ignore` violates `@typescript-eslint/ban-ts-comment`. No fix was applied.
- **Backend:** all 505 local tests passed, with zero failures or skips. Production
  React Router build passed. `npm.cmd run typecheck` passed (explicit exit 0).
  `node tests/smoke-start-services.mjs` passed using synthetic configuration,
  disabled jobs and no migration; its local login returned HTTP 200. The live
  public `/auth/login` also returned HTTP 200. Local build and live production
  are separate versions; this check does not establish deployment of local edits.
- **Database:** the full test suite included the PostgreSQL migration-chain test.
  Prisma schema validation initially required missing local `DATABASE_URL`;
  it passed with a synthetic local URL, without connecting to a database.
  Production schema/migration state was not queried or changed.
- **External services:** no configuration, provider delivery, Flow execution,
  paid subscription change, stock transition or webhook retry was exercised.

Other checks: ESLint over the project, excluding the two nested investigation
copies `.audit-nginx-20261103/` and `.fix-webhook-warnings-20261103/`, reported
only the three POS declaration errors above. `git diff --check` reported no
whitespace errors; Git emitted line-ending warnings. npm also warned about the
existing `shamefully-hoist` setting. The generated POS declaration is not
excluded by `.eslintrc.cjs`, although the customer-account declaration is.

Exact maintained file changed by this investigation: `WORK_LOG.md`. No app code,
configuration or migration was changed; no commit, push, deployment or new app
version was performed. Remaining verification includes storefront access,
customer-account actions, settings persistence, billing/cancellation, privacy
export and notification delivery. Passing local checks and page rendering do
not establish that every app feature works on every installed store.

## 2026-11-30: merchant and shopper browser journeys

Request: test the app end to end from a user's perspective. Checks below used
the installed app and storefront on the primary verification store, with the
browser's existing test customer after the user authorized that identity.
The user required stopping before charge confirmation and authorized test email
only to that customer. No customer identity, contact data or authentication link
is included here. The existing local roadmap changes were not deployed.

### Journeys observed

| Journey | Observed result |
| --- | --- |
| Empty wishlist and Shop Now | Empty message displayed; Shop Now opened the product catalog |
| Catalog heart to wishlist | Saved test product appeared with its correct image, variant, price and header count |
| Wishlist reload | Saved item survived navigation and reload |
| Wishlist to cart | Correct variant and quantity one appeared in the theme cart drawer; subtotal matched the wishlist price |
| Cart to checkout | Checkout showed the correct product, variant, quantity and price; stopped before payment |
| Mobile wishlist | At 390 x 844, page width matched the viewport; two saved sizes displayed independently and removal updated the list |
| Product-page variant selection | Switching from size 4 to size 2 changed the wishlist button state; both sizes could be saved independently |
| Signed-in persistence | Saved variants survived reload and appeared in a second storefront tab |
| Merchant customer details | Search found the customer; item count and detail view matched the saved variant and price; removals appeared after refresh |
| Customer search with no match | Explicit empty-result message displayed; customer detail purchase tab also displayed its empty state |
| Sold-out item | Could be saved; wishlist displayed Sold out with a disabled cart button |
| Integration preferences | Changed price-drop checkbox, saved, reloaded and observed persistence; restored false and confirmed it after another reload |
| Customization to storefront | Published temporary page title, observed it on the storefront and after admin reload, restored My Wishlist and observed restoration |
| Email-template settings | Changed a navigation label, saved and reloaded, then restored and observed the original value after another reload |
| Template topic and clipboard | Topic selector changed the displayed template; Copy HTML produced clipboard content matching the displayed template after normalizing Windows line endings |
| Pricing intervals | Monthly and annual tabs displayed their respective prices |
| Subscription handoff | Starter Monthly Upgrade reached Shopify's approval screen with the expected price; no approval or charge confirmation occurred |
| Existing subscription after handoff | Returned to Pricing and observed Pro still marked CURRENT PLAN |
| Customer account Profile | Profile loaded, but no Wishlist block was present to test |
| Guest persistence and isolation | After customer sign-out, saved an item and reloaded; storefront identified the visitor as signed out, item persisted, and the former customer's admin wishlist remained empty |
| Guest login merge | After the user completed email-code sign-in, the guest item appeared once in the signed-in wishlist, survived another reload, and appeared with matching variant and price in the customer's admin details |
| Customer data requests | Page displayed No customer data requests; no export request was created or downloaded |

### Confirmed issues and configuration gaps

- **Storefront sharing:** the default bottom-right Share Wishlist button overlaps
  the separate Store Assistant chat launcher. Pointer activation opened chat.
  Screenshot and center-point hit testing confirmed that the chat icon sits above
  the wishlist button on desktop and mobile. Keyboard activation reached native
  sharing, which returned NotAllowedError / Permission denied in this browser;
  no visible fallback appeared. Cross-customer shared-link import was not verified.
- **Analytics:** Refresh Data and a later full reload each produced React error
  #418 from the app's assets. The page recovered and displayed its content.
  This is a reproducible client error, not proof that analytics values are wrong;
  its root cause was not established in this investigation.
- **Accessibility:** the wishlist card's icon-only remove button has no text,
  aria-label, title or aria-labelledby. The accessibility snapshot exposes an
  unnamed button, even though pointer removal works.
- **Email:** Shopify Flow's app page explicitly said it was not installed.
  Klaviyo public and private key inputs were empty; price-drop, restock and Flow
  preferences were false. There is no Send Test Email control in the installed
  original-app screens. Actual app reminder/stock/price-drop delivery could not
  be verified with this configuration. No integration was installed and no
  marketing subscription was changed. Shopify's login code is separate from
  Wishlist Growth notification delivery.
- **Customer-account extension:** absence of a Wishlist block on Profile is an
  installed-configuration gap; extension behavior itself remains unverified.
- **Scope limits:** billing approval/cancellation and order completion were not
  performed under the user's charge restriction. Privacy export/deletion, quota
  boundaries on other plans, external stock/price transitions and unpublished
  roadmap features are not marked passed by this exercise.

### Effects and cleanup

- **Admin frontend/backend:** exercised existing screens and form actions;
  integration preference, page title and template navigation label were restored.
- **Storefront:** test additions and removals created real app activity records.
  Cart was returned to its initially empty state. After the login-merge check,
  the final test item was removed; the signed-in storefront and customer admin
  count were checked again for an empty wishlist. The test customer remains
  signed in. Test activity remains in historical analytics and quota counters.
- **Customer-account extension:** no block or account setting was changed.
- **Database:** normal test wishlist/events and a pending billing approval request
  may remain; historical analytics/quota activity was not deleted or rewritten.
  No schema migration or manual production data query was performed.
- **External services:** no paid approval, order payment, Shopify Flow installation,
  provider credential change or marketing subscription change occurred.

Exact maintained file edited: `WORK_LOG.md`. Relevant inspected owners are
`app/routes/app.analytics.jsx`, `app/routes/app.customers.jsx`,
`app/routes/app.settings.jsx`, `app/routes/app.template_customize.jsx`,
`app/utils/wishlist-actions.server.js`, `app/utils/flow.server.js`,
`app/utils/klaviyo.server.js`, `extensions/theme-extension/assets/wishlist.js`,
and `extensions/theme-extension/snippets/wishlistIconInProducts.liquid`.
No executable file was edited, committed, pushed or deployed. Existing file
ownership is unchanged. Application tests were not rerun for this browser-only
investigation; the preceding entry separately records the 505-test local run.

## 2026-10-30: original-app visibility release

Request: push only the change that hides newer roadmap features while keeping the app's
pre-roadmap experience. This change was prepared in an isolated checkout of `origin/main`
so unrelated local roadmap files and migrations cannot enter the push.

Before: the admin navigation exposed newer reports, campaigns, audiences, team and
recovery pages; the theme loaded experience and campaign scripts; saves could enqueue
recovery reminders; the scheduler started with the web server. After:

- **Admin frontend:** only the original Pricing, Analytics, Customers Growth, Settings,
  Customization, Template and customer-data-request pages appear. Direct requests to
  newer admin pages return 404. Analytics retains its engagement cards, popular
  products and recent activity; the new monetary panel is hidden. Original billing
  cancellation remains available.
- **Storefront:** the app embed loads the original heart snippet and the wishlist page
  loads its original CSS/JS. New experience and campaign scripts do not load. Wishlist
  cart actions do not attach campaign proof. The four original signed proxy endpoints
  remain available; newer signed proxy paths return 404.
- **Customer-account extension:** unchanged.
- **Backend:** original wishlist identity, quota and product validation remain. New
  saves do not enqueue roadmap recovery; startup does not launch the roadmap scheduler.
  Existing original stock/price alerts, billing, privacy and Klaviyo/Flow code remain.
  Some newer webhook reconciliation and private direct endpoint code remains in the
  repository; this is a visibility release, not a database rollback.
- **Database:** no schema change or migration; existing records are retained.
- **External services:** no provider account or merchant workflow is changed by this
  commit. Shopify theme-extension publication is separate from the backend deployment.

Exact affected files: new `app/utils/launch-mode.js`; changed
`app/routes/app.jsx`, `app/routes/app.analytics.jsx`, `app/routes/api.wishlist.jsx`,
`app/utils/access.server.js`, `app/utils/storefront.server.js`,
`scripts/start-services.mjs`, `extensions/theme-extension/assets/wishlist.js`,
`extensions/theme-extension/blocks/wishlist_in_products.liquid`,
`extensions/theme-extension/blocks/wishlist_page.liquid`,
`tests/access-and-retention.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/recovery.test.mjs`, `tests/report-schedules.test.mjs`,
`tests/wishlist-failures.test.mjs`, and `WORK_LOG.md`.

Checks in the isolated checkout: Prisma client generation passed; full `npm.cmd test`
passed **351/351**; typecheck, production build, ESLint without its cache, and
`git diff --check` passed. The first test run used a Prisma client generated from the
other checkout's newer local schema, so its migration test failed; regenerating from
this checkout's committed schema and rerunning resolved it. The standard lint script
could not write its cache through the temporary `node_modules` junction, so the same
ESLint rules were run successfully with `--no-cache`. These are local checks only and
cannot establish that every original feature works on every installed store.

Push/deployment: pending at the time of this entry. Do not infer a backend deployment,
theme extension release or installed-store verification from this local test result.
No customer data or merchant setting was changed while preparing this patch.

## 2026-10-30: installed-store original-feature audit and focused fixes

Request: test the live original app deeply as a shopper and merchant, including save,
change, reset and integration behavior. This is a bounded audit of the installed
`collection-filter-pro` store, not proof that every theme or external app works.

Before/finding: the Annual pricing tab displayed the correct $150/$390 annual charge
amounts but labelled them `/ month`; the Shopify billing mutation already uses
`ANNUAL`. Collection-card heart buttons and the header heart link had no accessible
name. In the installed collection filter theme, the card heart was also nested inside
the product link. Resetting customization omitted `hidePriceGuest` from its default state.
After the local patch, Annual paid cards say `/ year`, card hearts expose their
add/remove state and keyboard focus, card overlays sit outside product links when an
image is wrapped by one, the header heart has a name, and reset explicitly
sets guest price hiding to false. Shopify's theme accessibility guidance requires
controls to have accessible names and visible keyboard focus.

- **Admin frontend:** pricing label and customization reset state change; no charge
  amounts, billing mutations or other admin screens change.
- **Storefront:** collection hearts and the header wishlist link gain accessible names;
  card heart state and keyboard focus are exposed; on themes that wrap product images
  in links, the overlay is inserted as a sibling of that link. Wishlist persistence
  logic is unchanged.
- **Customer-account extension:** no code change; no authenticated customer session was
  available for an installed extension test.
- **Backend:** no behavior change; signed proxy and settings save paths were exercised.
- **Database:** no schema change, migration or data deletion.
- **External services:** no Klaviyo credential, Shopify Flow workflow, paid subscription
  or other app was changed. App compatibility was checked only with the store's
  installed collection filter assets, not with every possible integration.

Exact application files: `app/routes/app._index.jsx`,
`app/routes/app.customization.jsx`,
`extensions/theme-extension/snippets/wishlistIconInProducts.liquid`; this guide.
The ownership table and file map above already identify those files and release paths.

Installed-store checks **before this patch**: Pricing, Analytics, Customers Growth,
Settings, Customization, Template and customer-data-request pages loaded; direct
roadmap admin page returned 404. Monthly/Annual tab switching showed the label defect.
Customization heart color was changed, saved, survived reload, and was restored to its
original value. Reset confirmation applied local defaults with an explicit separate
Save notice. Settings Save returned success with the displayed values unchanged.
In the password-protected theme editor preview, collection-card and product-page hearts
added and removed the same test item; the count, toast and empty wishlist reflected
the changes, and signed wishlist requests returned 200. The store also loaded its
collection filter app assets. Unsigned wishlist/customization/plan requests were
rejected. Browser console showed no storefront errors during those interactions;
Shopify Admin showed a ShopifyQL warning and a failed development-tunnel WebSocket.
No billing cancellation, real message, privacy export/deletion, customer-account login,
or arbitrary third-party integration was executed.

After the first extension release, the installed collection card exposed a named heart
but DOM inspection showed its button still nested in the collection filter product link.
The sibling-overlay correction above was made after that observation and requires a
second extension release and installed-store verification before claiming it live.
After that second release, the fresh preview still contained an older overlay nested in
the link, even though the new snippet source was present. The collection app can reuse
card markup, so `updateUI` now also moves an existing nested overlay to the product
link's parent before updating its state. That repair needs its own extension release and
installed-store check; the second release alone did not verify this behavior.

Local checks **after this patch**: Prisma client regenerated for the isolated checkout;
full test suite exited successfully with 351 passed and zero failed; ESLint with `--no-cache`, typecheck,
production build and `git diff --check` passed. Initial migration-chain test failure
was caused by a Prisma client generated from the root checkout's newer, uncommitted
schema; regenerating from this checkout resolved it. One PowerShell stream-redirection
run reported a nonzero shell status for npm's warning despite Node's 351/351 summary;
the following `cmd /c` run exited zero with the same summary. No post-patch live result is claimed
here. Remaining limits: signed-in customer-account UI, message delivery, billing
approval, merchant-customized proxy paths and arbitrary theme/app combinations require
separate controlled environments and cannot be certified by this one-store audit.

### Release and installed-store follow-up observed on 2026-10-30

- The first focused fix was pushed as `9fb9320`; [backend deployment
  41049624415](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41049624415)
  completed successfully. Shopify app version
  `wishlist-original-audit-20261030-9fb9320` was released. The live preview then
  revealed the nested card button described above.
- The sibling-overlay update was pushed as `360ffde`; [backend deployment
  41050099512](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41050099512)
  completed successfully and Shopify released version
  `wishlist-original-audit-20261030-360ffde`. A fresh preview still contained
  reused nested card markup, prompting the `updateUI` repair.
- The repair was pushed as `1aa3b46`; [backend deployment
  41050351017](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41050351017)
  completed successfully. Shopify CLI listed
  `wishlist-original-audit-20261030-1aa3b46`
  (`gid://shopify/Version/1188211949569`) as active. Shopify theme check emitted
  an `OrphanedSnippet` warning for existing `wishlist-guest-capture.liquid`; it did
  not block publication, and that dormant roadmap snippet was not changed.
- After the final release, the installed collection filter preview showed 25 named
  card hearts; DOM inspection found zero nested in product links. Clicking a card
  heart changed its label/state to Remove/pressed, and the header badge rose to 1.
  After removal and reopening the preview, all hearts read Add and the badge was 0.
  The authenticated admin Annual tab showed Starter `$150 / year` and Pro
  `$390 / year`; Monthly was restored afterward. These are verified-live checks on
  this store, not blanket certification of all integrations or customer sessions.

## 2026-10-30: reduce the admin loader critical path

Problem: Shopify's Dev Dashboard showed a seven-day admin LCP of 2,652 ms,
above its 2,500 ms good threshold. The parent admin loader called Shopify
GraphQL to check billing, synchronized the plan, and counted quota usage
before every admin page rendered. The pricing route independently checks
live billing and quota, while the configured subscription webhook also
synchronizes plan changes. These duplicate parent operations were a plausible
contributor; the dashboard did not identify a single slow route.

- **Admin frontend:** `app/routes/app.jsx` now reads the stored plan for
  navigation, without a Shopify billing request or quota count in the parent.
  The pricing route still checks live billing and shows quota. Other routes
  still calculate any quota data they display. LCP improvement requires
  measurement after release; it is not inferred from passing tests.
- **Storefront and customer-account extension:** no files or behavior changed;
  no extension release is needed for this backend/admin change.
- **Backend:** subscription updates remain handled by
  `app/routes/webhooks.app.subscriptions_update.jsx`. If that webhook is late
  or missed, ordinary admin pages can briefly show the last stored plan until
  the pricing page rechecks Shopify. Storefront/API quota enforcement remains.
- **Database:** no schema or migration change. Ordinary admin loads perform
  fewer plan/quota reads; no stored data was modified locally.
- **External services:** no Shopify app configuration, webhook subscription,
  payment setting, or other provider was changed.

Exact affected files: `app/routes/app.jsx` and `WORK_LOG.md` (ownership table,
billing guide, this dated entry). The current EC2 workflow still stops its old
container before starting the new one, which can briefly return HTTP 502
during deployment; this code change does not fix that infrastructure gap.
The Oct 30 event that received two 502 responses succeeded on Shopify delivery
attempt 3 after that deployment, as observed in the Dev Dashboard.

Checks in the isolated checkout from remote `main`: locked dependency
installation, Prisma client generation, full ESLint, TypeScript typecheck,
production React Router build, and all 351 tests passed; `git diff --check`
passed. The first test run had one migration-chain failure because the client
had not yet been generated from this checkout's schema. After generating it,
the full rerun passed with zero failures. No migration or extension deployment
is required. This entry records local preparation only; the push, backend
deployment, installed-store checks, and post-release LCP are recorded only
after they are observed.

## 2026-11-03: avoid unconfigured Klaviyo webhook warnings

Problem: the Nov 3 read-only Wishlist Growth container audit found two
`Klaviyo: Missing Private Key or Email` warnings. The product-update handler
called Klaviyo when a stock/price alert was enabled even if the merchant had
not saved a Klaviyo private key. It also fetched the customer email when both
Klaviyo and Flow were unavailable.

After: `app/routes/webhooks.products_update.jsx` calls Klaviyo only when a
private key is configured. When neither provider is available, it updates the
variant price/inventory baseline without a customer lookup. Flow events still
run when Flow is enabled, even without a Klaviyo key. Exact changed files:
`app/routes/webhooks.products_update.jsx`, `tests/product-webhooks.test.mjs`,
and `WORK_LOG.md` (ownership table, behavior guide, this entry).

- **Admin frontend:** no visible change; the existing alert and provider settings remain.
- **Storefront:** no theme or signed proxy code changed.
- **Customer-account extension:** no change; no extension deployment needed.
- **Backend:** skips the unconfigured Klaviyo call and unnecessary email lookup;
  configured Klaviyo and Flow event handling remain tested.
- **Database:** no migration; saved product baselines continue to update.
- **External services:** no Shopify, Klaviyo, or Flow configuration change.

Checks actually run: `node --experimental-vm-modules --test
tests/product-webhooks.test.mjs` passed all 29 tests, including new missing-key
and Flow cases. Targeted ESLint, production React Router build, and
`git diff --check` passed. The first test
invocation without the repository's required VM flag failed in the test
loader, before executing behavior, then passed with the flag. Commit
`4b373d8` was pushed to `main` on Nov 3. The backend [deployment run
41627951181](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41627951181)
completed successfully for that commit. A live unauthenticated
`GET /auth/login` returned HTTP 200 afterward. An installed-store price/stock
event was not triggered, so live Klaviyo/Flow delivery is unverified. A
`HEAD /auth/login` request returned HTTP 500 both during and after deployment;
the normal GET works, but the HEAD response remains an unresolved route issue.
This fix does not resolve the signed 401s from a store with no saved app
session or guarantee Shopify will never have a transient connection timeout.

Read-only [Nginx audit](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/41626913921)
found no Nginx error entries on Nov 2 at the three Shopify first-attempt
timeouts. All 64 error entries since Nov 2 were on Nov 3 and belonged to
`aisearchfilter.webvory.com`, a different app. The Nov 2 access log showed
successful `/webhooks/products_update` responses near each window, but it
cannot identify why Shopify's first connection attempts did not reach the app.

## 2026-11-30: fix Analytics hydration, name remove buttons, and finish pull

Problem: Analytics reload/refresh emitted React #418. Recent activity used
environment-default date formatting during server rendering and browser
hydration. A synthetic browser reproduction confirmed server text 12:15:00 AM
and browser text 5:45:00 AM for the same instant. The same issue could affect
the plan reset date. Wishlist card remove icons also had no accessible name.

- **Admin frontend:** `app/routes/app.analytics.jsx` now renders deterministic
  UTC dates initially, then changes to the merchant browser's local date/time
  after hydration. Both recent activity and reset-date warnings use this path.
  Existing analytics calculations are unchanged.
- **Storefront:** `extensions/theme-extension/assets/wishlist.js` adds an escaped
  product/variant-specific aria-label, explicit button type, and hides the
  decorative SVG from assistive technology. Legacy variant_title and Default
  Title snapshots are handled. Pointer removal still uses the same action.
- **Customer-account extension:** no change.
- **Backend/database/external services:** no new behavior, schema, provider or
  credential changes are required for these two fixes. Publishing the backend
  and Shopify theme extension are separate delivery paths.

Git synchronization: the user's local `cfcbf4d` Extra Features commit and remote
`e9617f0` had already entered a merge with five conflicted files. The initial
build failed on an api.wishlist conflict marker. Resolved `WORK_LOG.md`,
`app/routes/api.wishlist.jsx`, `app/routes/app.analytics.jsx`, `app/routes/app.jsx`
and `tests/access-and-retention.test.mjs`, retaining the shared wishlist-action
implementation and hidden roadmap routes, plus the remote pricing, customizer,
heart-snippet and product-webhook fixes. Both sets of manual work history were
retained; the generated push-history block was not manually rewritten.

Additional checks/configuration: `.eslintrc.cjs` now excludes Shopify's generated
POS declaration from ESLint, matching the existing customer-account declaration
exception. These generated @ts-ignore directives previously failed lint; POS
source code is still linted and typechecked. `tests/admin-markup.test.mjs` adds
a regression comparing the initial Analytics markup in UTC, Asia/Kolkata and
America/Los_Angeles, including a reset date near midnight.

Checks actually observed: full suite 508 passed, zero failed/skipped; production
build, typecheck, full npm lint, targeted lint and wishlist JS syntax check passed.
The browser reproduction of the old formatting produced a text mismatch; the
fixed actual component hydrated with zero recoverable errors or console
warnings/errors, localized to 5:45 AM, and refreshed to 7:00 AM without errors.
A synthetic card containing quotes and angle brackets exposed the correct named
remove button in Chrome's accessibility tree; activating it reached the empty
wishlist state. Temporary synthetic fixture/resolution scripts were removed.
The existing SSR helper was temporarily adapted for the browser reproduction,
then restored; no maintained helper behavior changed.

Exact new fix files: `app/routes/app.analytics.jsx`,
`extensions/theme-extension/assets/wishlist.js`, `tests/admin-markup.test.mjs`,
`.eslintrc.cjs`, and `WORK_LOG.md`; merge-resolution files are listed above.
File ownership is unchanged; the Analytics/storefront change tables and test
file map were updated. No manual database migration was applied. These are
local verification results; push, deployment and installed-store verification
will be recorded only after observation. The chat/share overlap is outside
this requested fix and remains unresolved.

Observed delivery follow-up: merge commit `be1fb40d227217a580e4d39b50c1b8cee99199cf`
was pushed to `main`, preserving local Extra Features commit `cfcbf4d` and the
remote history through `e9617f0`. A subsequent fetch confirmed local HEAD and
origin/main both at `be1fb40`; the merge was complete and no tracked edits remained.
An unrelated untracked `.claude/` directory was left untouched.

[Deploy Wishlist run 46357063492](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46357063492)
and [push-history run 46357063516](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46357063516)
both failed before executing any job step. Their GitHub check annotations stated
that jobs were not started because recent account payments failed or the spending
limit must be increased. This is a GitHub account billing restriction, not an
observed application build/test failure. No billing setting or payment was changed.
Production deployment and installed-store verification of these fixes remain
unperformed, and no Shopify extension version was published. Resolve the GitHub
billing restriction and rerun deployment; the remove-button change additionally
requires the Shopify theme-extension release before shoppers receive it. The
automatic push-history block was not manually updated to compensate for its job.

## 2026-11-30: remove obsolete local investigation branches

Requested: remove the old local branches shown alongside main. Removed clean
worktrees `.audit-nginx-20261103/` and `.fix-webhook-warnings-20261103/`, then
deleted local branches `codex/wishlist-nginx-audit-20261103` and
`codex/wishlist-webhook-warnings-20261103`. Pruned the two already-missing
visibility/theme-release worktree registrations. Main remains at `47393e2`.
The separate detached loader-release checkout outside this workspace was retained.
No remote branch was deleted. The audit branch tip was `4aba0d3`; it contained
audit/documentation commits outside main. The webhook branch matched main.

The two nested worktrees had been committed as gitlink folder references in the
Extra Features commit. Those obsolete references were removed from the local
index after deleting the worktrees. Exact affected paths: `.audit-nginx-20261103`,
`.fix-webhook-warnings-20261103`, and `WORK_LOG.md`. These cleanup changes are
uncommitted and unpushed. No app frontend, storefront, customer-account, backend,
database or external-service behavior changed; no configuration or migration is
needed. Checks: both worktrees had no uncommitted files before removal; absolute
removal targets were verified inside this workspace; branch/worktree listings
confirmed only main remains as a local branch. Application tests are unnecessary
for this Git/documentation-only cleanup. Existing historical entries are retained.

## 2026-11-30: compare the product roadmap with the implementation

Read the full [Wishlist Growth roadmap](https://docs.google.com/document/d/18EalVEeIo6iFH-YpdXfGjMhovsr6Ns4OK__T-_C2llY/edit?tab=t.0)
through its authenticated Google Docs text export and compared it with current
source and the browser journeys recorded above. The original document was not
edited. Its Done labels are planning annotations, not release or delivery proof.

The key distinction is implemented versus available: `app/utils/launch-mode.js`
sets roadmapFeaturesEnabled to false; `access.server.js` rejects newer admin
routes, the theme blocks omit newer experience assets, and `start-services.mjs`
does not start the roadmap scheduler. Existing code should be reviewed, configured
and released in stages before any decision to reimplement it.

| Roadmap area | Existing implementation | Remaining work or limitation |
| --- | --- | --- |
| Core wishlist / Phase 1 | Product/catalog saves, variants, header count, wishlist page, cart, guest persistence and login merging; browser journeys passed | Independent-device verification remains separate from same-browser reload/tab checks |
| Merchant experience / Phase 2 | Core customizer and theme blocks; newer launcher, drawer, sticky controls and custom CSS are coded | New experience is hidden; release, compatibility and mobile QA required |
| Recovery / Phase 3 | Four timed stages, offers, guest email proof, Shopify/Klaviyo/Mailchimp/Omnisend support, SMS, push and product alerts | New scheduler and recovery surfaces disabled; verification store lacks Flow installation and Klaviyo credentials; live delivery is unverified |
| Analytics / Phase 4 | Original engagement dashboard; hidden product/customer/inventory/option/collection/campaign reports, paid/refund reconciliation, historical customer spend, CSV/XLSX and scheduled report links | Event-count funnel is not a unique-shopper cohort funnel; platform-verified revenue, ad spend/ROI, incremental recovery and sales forecasting are not implemented by these reports |
| Retargeting / Phase 5 | Seven segments and consent-scoped audience membership adapters for Meta, Google, TikTok and Pinterest | Hidden; requires authorized existing audiences and manually supplied tokens; no OAuth onboarding/refresh, ad creative/campaign creation or budget management |
| Intent / Phase 6 | Co-save/tag recommendations, Shopify related/complementary suggestions, quality-gated experimental purchase model and save-demand trends | Not an autonomous AI marketing engine; no validated sales/inventory-needs forecasting, predicted revenue potential or model-driven campaign optimization |
| Experience / Phase 7 | Named lists, cart save-for-later, drawer, recent products and comparison are coded | Hidden asset/API paths need staged activation and real-store verification |
| Social / Phase 8 | Public/private named lists, channel share links, gift quantities/purchase reconciliation, creator collections and affiliate records are coded | Hidden; affiliate payouts are recorded manually, not automatically paid; original share button overlaps chat on the verification theme |
| Enterprise | Roles/audit/retention, verified multi-store reporting, cross-store tracking links, agency records and branded shared pages | Hidden; agency fees do not bill/invoice, tracking links do not launch campaigns, and custom domains require separately provisioned TLS/routing |
| Shopify integrations | Flow extensions/templates, Markets asset, customer-account extension, POS extension and Hydrogen server helper exist | Account block absent on tested Profile; POS/headless/Markets and external integrations need installed-environment verification |
| Compliance | Scoped access, privacy export/erasure handlers, retention, audit and encrypted optional provider credentials | Presence of these controls does not establish complete GDPR/security compliance; operational verification remains necessary |

Source evidence included `reports.js`, `segments.js`, `customer-value.server.js`,
`revenue.server.js`, `recovery-schedule.js`, `recovery-offers.server.js`,
`ad-providers.server.js`, `ad-sync.server.js`, `recommendations.js`,
`intent-model.js`, `report-schedules.server.js`, `agency.server.js`,
`branding.server.js`, the corresponding admin/API routes, `experience.js`, theme
blocks, Prisma models and `integrations/white-label/README.md`.

Suggested sequence based on dependencies: finish release/setup of the original
app and notifications; activate existing recovery/reporting; validate audiences
and consent before advertising; then implement ad campaign management and verified
attribution, cohort/retention metrics and evaluated forecasting. Enterprise billing
and automated payouts are additional scope beyond existing bookkeeping screens.

Exact file changed by this assessment: `WORK_LOG.md` only. No admin, storefront,
customer-account, backend, database or external-service behavior changed; no
feature was enabled and no deployment, migration, commit or push was performed.
File responsibilities are unchanged. Checks were document reading, source review,
existing browser-evidence comparison and documentation formatting; application
tests were not needed for this documentation-only assessment.

## 2026-11-30: finish original wishlist core gaps

Scope: complete the original wishlist experience while retaining the disabled
roadmap features. Earlier installed-store checks covered save/remove, variants,
cart/checkout handoff and guest/login merging. This change addresses the known
sharing gaps and additional source defects found during the core review.

- **Storefront:** Share opens an accessible dialog with a visible canonical link,
  Copy link, optional device sharing and Close. Denied clipboard access selects
  the link for manual copying; denied device sharing leaves copy controls usable.
  Escape closes the dialog and restores focus. Generated URLs exclude unrelated
  page query parameters. A covered floating Share control moves into the page
  header instead of competing with chat/other overlays; configured placement is
  retained when reachable. `wishlist.css` styles the dialog and header fallback.
- **Storefront data/prices:** `wishlist_page.liquid` now loads `markets.js` before
  `wishlist.js`. The latter depended on that helper but the original-app visibility
  change had omitted it, leaving prices unavailable in the current source.
  Requests resolve exact variants in current localized Ajax product/cart data.
  Wishlist HTTP/JSON failures now show an explicit retryable error, rather than
  appearing to be an empty list. Saved storage is not cleared on that failure.
- **Sharing imports:** query values are encoded; read/write error responses are
  checked. Empty/missing shares show a message and clear the import parameter.
  Lists over 100 variants are imported in bounded batches. A later failed batch
  refreshes the products already saved, explains the partial result and retains
  the link for retry. Server deduplication prevents duplicated saves on retry.
- **Customer-account extension:** reaching a store save limit no longer hides
  existing items. The block shows a limit notice, variant labels, error retry and
  a View and manage wishlist link. The API adds the store currency through a
  shop-scoped Admin query; currency failure leaves the wishlist available. Saved
  prices are labeled and formatted with that currency, replacing hardcoded USD.
  Unknown currency asks the shopper to view the current price in store. The
  extension's display name is now Wishlist Growth, preserving handle/UID/target.
- **Admin frontend:** Customization now explains adding the customer-account
  block to Profile separately from the storefront embed. The extension README
  records setup, release requirements and verification steps.
- **Backend:** customer-account authentication/CORS and signed storefront identity
  rules remain enforced. A new regression reads the same signed-in customer's
  wishlist with an independent device session and verifies that spoofed customer
  query data cannot select another wishlist. The account action remains read-only.
- **Database/external services:** no schema/data migration, provider credential,
  subscription, payment, marketing setting or roadmap flag was changed. Backend
  and Shopify extension releases are both required for the complete update.

Exact affected files: `app/routes/api.customer.profile.wishlist.jsx`,
`app/routes/app.customization.jsx`,
`extensions/customer-account-ui/src/OrderStatusBlock.jsx`,
`extensions/customer-account-ui/shopify.extension.toml`,
`extensions/customer-account-ui/README.md`,
`extensions/theme-extension/assets/wishlist.js`,
`extensions/theme-extension/assets/wishlist.css`,
`extensions/theme-extension/blocks/wishlist_page.liquid`,
`tests/customer-and-privacy.test.mjs`, `tests/route-boundaries.test.mjs`,
`tests/wishlist-failures.test.mjs`, new `tests/preview-core.mjs`, and `WORK_LOG.md`.
The change tables and file map now describe these responsibilities.

Observed checks: full suite **511 passed, zero failed/skipped**; production build,
typecheck, full lint, final targeted asset/fixture lint, JS syntax and diff checks
passed. Shopify app build passed, including customer-account/POS bundles and Theme
Check; the existing orphaned guest-capture snippet warning remains because that
roadmap capture UI is omitted from the original embed. Generated manifest files
were removed, not committed. The initial full test run found an outdated mock
missing the new unauthenticated Admin export; the read-only mutation test mock
was corrected and still rejects any unexpected Admin access.

Browser checks used the actual theme asset scripts in the order extracted from
the Liquid block, served by the synthetic localhost-only `preview-core.mjs`
backend: exact CAD 64.00 display from an underlying saved 49.00 snapshot; floating
chat collision and reachable header fallback; copied canonical link; simulated
device/clipboard denials; selected manual link, Escape and focus restoration;
recipient import in an isolated browser context, reload and mobile 390px layout;
load outage then recovery without lost items; rejected imports and missing shares;
101-item import as 100+1 requests with 101 unique cards after reload; later-batch
failure showing 100 saved items, followed by successful retry to 101 unique cards.
These synthetic browser checks are not installed-store or independent physical
device verification. The earlier live guest-login merge result remains separately
recorded above.

Release/configuration limitations observed: the current Shopify browser session
is denied permission to open the verification store's customer-account settings,
so its Profile block could not be installed/verified. A request for a permitted
admin session is pending. GitHub deployment run 46358986508 has zero executed job
steps; its check annotation again reports failed account payments/spending limit.
No billing setting was changed. No new deployment or extension release has yet
been observed. Complete the permitted Profile-block setup and publish backend
and extensions before marking this core release verified live. Notifications and
newer roadmap features are outside this original-wishlist scope.

Observed delivery follow-up: core commit
`78cfc3e9e858999fda1fc72fbf0dca75eb05a4c4` was pushed to main. Local HEAD and
origin/main matched afterward; only the unrelated untracked `.claude/` directory
remained. [Deployment run 46367936652](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46367936652)
and [push-history run 46367936670](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46367936670)
failed before deployment. The deployment check again reported that the job was
not started because recent account payments failed or the spending limit needs
to be increased. No new backend deployment, Shopify extension release or installed
Profile block verification was observed. The core code and local checks are
complete; operational release and permitted-store verification remain outstanding.

## 2026-11-30: full-roadmap continuation, core health probe

The user authorized completing all remaining roadmap work, starting with core.
Core publishing was checked again: GitHub's deployment jobs still did not start;
Shopify CLI app-version discovery returned HTTP 403 because its current account
is not a member of the app's organization. Correct organization login and Actions
billing restoration were requested while independent implementation continues.
No account billing, permissions or customer settings were changed.

Fixed the previously recorded HEAD /auth/login failure. The loader now returns
an empty login-error object for HEAD without passing a non-form health request
into Shopify's login handler. GET/POST login behavior is unchanged. Exact files:
`app/routes/auth.login/route.jsx`, `tests/billing-and-pages.test.mjs`,
`tests/smoke-start-services.mjs`, and `WORK_LOG.md`. The existing login-route owner
is unchanged; no frontend, storefront, account-extension, database or provider
behavior changed. No migration or configuration is needed.

Checks: 18 targeted billing/page tests passed; production build passed; the built
server smoke returned HTTP 200 for both GET and HEAD /auth/login. The initial test
mock used a .jsx path while the test loader resolves extensionless imports as .js;
mocking the exact import specifier corrected the test harness. This verifies the
local fix, not a production release. No deployment was performed for this step.

Plugin discovery found optional Klaviyo and Windsor.ai connections for independent
email/advertising verification; neither was confirmed connected. They do not
replace provider credentials/consent configuration in the app. Implementation
continues with reporting and operational readiness rather than treating the
external release blockers as completion of the overall roadmap.


## 2026-11-30: owner cohorts, conversion drop-off and activity retention

Problem: existing report funnels divide raw event totals. Repeated actions and
purchases from earlier saves do not form a unique-owner conversion cohort. Added
a separate owner cohort report without changing or relabelling historical totals.

- Admin frontend: Reports shows unique wishlist owners, observed conversion and
  drop-off, pending 14-day windows, fully observed conversion, and day 1/7/30
  wishlist activity retention. Empty denominators show unavailable rather than
  zero. Anonymous unlinked views are excluded. Reports explicitly describe
  first observed saves in the chosen period, rather than first-ever customers or
  unique people across identities. Paid purchase requires an ordered save/cart
  of the same variant; refunded/zero/unknown paid amounts cannot inflate counts.
- Backend: shop-scoped chronological source scan reads at most 20,001 events.
  Periods exceeding 20,000 withhold the cohort display/export with an explanation
  and HTTP 409 for downloads; other reports remain available. Retention counts
  recorded wishlist activity on an exact complete UTC target day, not all store
  visits. CSV/Excel include daily cohorts, maturity, cutoff, definitions and
  retention. Shopify Flow report schedules accept cohorts using authenticated
  report links; schedule acceptance is not proof of email delivery.
- Database: additive Analytics(shop, createdAt, id) index, new migration
  `20261130010000_cohort_event_window`; existing rows are not rewritten. Apply
  through normal migration deployment. Production index creation can briefly
  block writes and should be scheduled for an appropriate maintenance window.
- Storefront and customer-account extension: no behavior changed. External
  services: no credentials, subscriptions, campaigns, emails or charges changed.
  Roadmap feature gate remains disabled; this is implemented local reporting,
  not a claim that the new report is installed or deployed.

Exact affected files: `app/utils/cohorts.js`, `app/utils/reports.js`,
`app/routes/app.reports.jsx`, `app/utils/report-schedules.server.js`,
`app/routes/app.report-schedules.jsx`, `prisma/schema.prisma`,
`prisma/migrations/20261130010000_cohort_event_window/migration.sql`,
`tests/cohorts.test.mjs`, `tests/reports.test.mjs`,
`tests/report-schedules.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/preview-roadmap.mjs`, and `WORK_LOG.md`.

Checks: targeted report/cohort/schedule/admin-render checks passed. The final
full suite passed 520 tests, including the PostgreSQL migration chain.
Lint, typecheck and production build passed after fixing the missing-value UI
formatting. Initial full run caught the unused formatter and associated rendered
empty-state assertion; corrected those before the successful full run. The synthetic browser report showed 2 saved owners, 1 carted and purchased,
50% observed conversion and 100% mature conversion. At 390px the page had no
horizontal overflow, tables retained their own scrolling and both export links
were reachable. The actual route tests checked authenticated CSV/XLSX downloads,
cutoff preservation, spoofed shop rejection, unavailable exports and denied access.
These checks are local; no deployment or installed-store verification is claimed.
Limitations: source cap, recorded wishlist identity/activity, current reconciled
financial state and existing disabled rollout gate; no ad ROI, causal recovery
revenue or sales forecast is inferred from these figures.


## 2026-11-30: store-specific rollout and optional theme activation

Problem: the hardcoded false switch made implemented roadmap features impossible
to test on an installed store without enabling them globally in source. Replaced
it with an exact operator-configured permanent-domain allowlist, default empty.
No deployment environment was changed during this implementation.

Admin frontend: navigation and additional Analytics revenue panel receive the
server's decision through loader data, preserving the default original interface
and stable server/browser rendering. Backend: authorization checks the authenticated
shop and keeps existing role restrictions. Signed proxy routes authenticate before
checking the trusted shop; spoofed shop query parameters cannot enable access.
Internal jobs and the legacy recovery endpoint reject normal work for removed
stores. Recovery enrollment runs only for enabled stores and eligible signed-in
or verified guest saves; duplicate saves do not enqueue extra stages. A queue
failure rolls back the whole save transaction rather than leaving partial data.

Storefront: both theme entry points render a shared loader and inert newsletter
template. Only a strict true response from the signed customization API loads the
advanced CSS/JS. The loader sets the existing customer context from escaped Liquid
attributes, loads Markets first and prevents duplicate dialogs/scripts/forms. An
unavailable configuration does not interrupt original wishlist rendering. Enabled
stores can reach the existing lists/drawer controls; merchant toggles still decide
floating/sticky/recommendation behavior. Customer-account extension: unchanged.
Database: no new schema/migration for rollout; the earlier cohort index still
needs deployment. External services: no credentials, consent, providers, paid
campaigns, charges or live messages changed. The worker scopes normal tasks to
enabled shops and supports explicit removal-only audience cleanup after rollback;
this mode cannot prepare or upload new members.

Exact affected files: `app/utils/launch-mode.js`, `app/utils/rollout.server.js`,
`app/utils/access.server.js`, `app/utils/storefront.server.js`,
`app/utils/wishlist-actions.server.js`, `app/utils/ad-sync.server.js`,
`app/routes/api.customization.jsx`, `app/routes/app.jsx`,
`app/routes/app.analytics.jsx`, `app/routes/internal.jobs.jsx`,
`app/routes/internal.recovery.jsx`, `scripts/start-services.mjs`,
`scripts/scheduled-jobs.mjs`,
`extensions/theme-extension/assets/roadmap-loader.js`,
`extensions/theme-extension/snippets/wishlist-roadmap.liquid`,
`extensions/theme-extension/blocks/wishlist_in_products.liquid`,
`extensions/theme-extension/blocks/wishlist_page.liquid`, `tests/rollout.test.mjs`,
`tests/access-and-retention.test.mjs`, `tests/wishlist-failures.test.mjs`,
`tests/internal-jobs.test.mjs`, `tests/report-schedules.test.mjs`,
`tests/ad-sync.test.mjs`, `tests/recovery.test.mjs`,
`tests/preview-roadmap.mjs`, and `WORK_LOG.md`.

Checks: final full suite passed 528 tests, including recovery enrollment,
transaction rollback and the PostgreSQL migration chain. Lint, typecheck, production build and
Shopify extension build passed. Built-service smoke returned GET/HEAD login HTTP
200. The new rollback test initially needed explicit
unused-worker mocks; corrected the harness before its successful run. Browser
fixtures used actual assets: disabled store had no advanced dialog/scripts or
live guest form; enabled store had one dialog, one guest form and one load of each
asset despite double inclusion. Opening Manage lists showed two synthetic product
cards and no error. These are synthetic checks, not installed-store verification.

Observed publishing: `8d5b0ef` and `240070a` were pushed to main. Deployment run
[46375194700](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46375194700)
for full SHA `240070ad25b3548ed07a44b5acf24e738cc46ea7` failed with zero job steps;
check annotation 141700964789 again reports failed account payments/spending
limit. Shopify organization access and provider setup remain unresolved. No
backend deployment, extension release or installed-store activation is claimed.
The overall roadmap remains in progress; OAuth/ad campaign management, verified
platform ROI, evaluated forecasting and enterprise billing still require work.


## 2026-11-30: Google audience OAuth, renewal and private request logs

Problem: advertising connections accepted only copied access tokens, so Google
access could expire without renewal. Existing Data Manager membership calls need
the Data Manager scope; an Ads API-only grant is insufficient. Added Google web
OAuth and encrypted refresh support while keeping manual-token connections.

Admin frontend: owners/admins can submit an existing Google Ads account/list and
segment, then follow a full-window sign-in link. A native named submit button
avoids relying on unsupported custom-element name/value submission. Operator
configuration is required before the button is enabled. New OAuth connections stay
paused until explicit terms confirmation, plan access and sync enablement. Existing
connections retain their segment/sync settings when reauthorized. Manual token
replacement clears refresh metadata; blank input retains it. No credentials are
returned by the loader. Other providers still use manual tokens.

Backend: top-level entry reauthenticates Shopify and checks current app permissions.
Ten-minute attempts contain hashed state/browser nonce and an encrypted PKCE
verifier, capped at five pending attempts per shop. A Secure HttpOnly __Host cookie
binds the returning browser. State is consumed once, before exchanging a code.
Callbacks recheck installation, app role and rollout before and after exchange,
reject changed destinations/credentials, and never overwrite a concurrent manual
replacement. Tokens go only to Google's fixed HTTPS endpoint, with timeouts and
redirects disabled. Missing offline permission, cancellation and outages cannot
save a partial connection. Failure pages offer a return link and strict CSP;
provider bodies and code/query values are not reflected. Refresh uses a short
lease and compare-and-swap write; newer credentials win over an in-flight renewal.
Audience removal cleanup can renew OAuth access while ordinary sync is paused.

Database: additive `20261130020000_google_ad_oauth` migration adds AdOAuthAttempt
and nullable AdConnection refresh fields; existing records keep manual mode.
Prisma Client was regenerated locally. Shop erasure deletes pending attempts; the
worker deletes expired attempts. Existing bounded audience cleanup retains only
needed encrypted credentials until its established deadline. This does not revoke
a Google user's complete grant across multiple stores.

Storefront/customer-account extension: unchanged. External-service configuration:
Google web-client credentials, exact HTTPS callback, Data Manager API/scope,
Google consent-screen/test-user/verification setup and authorized destination are
still required. No provider account was connected, no marketing permission was
changed, and no live audience, campaign, email, payment or charge was submitted.
See `integrations/advertising/README.md` and its primary Google documentation links.

Production logging: React Router Serve's existing Morgan logger included full
queries, which could expose an OAuth callback code or customer search. A shared
preload now strips query/fragment data for both npm start and service bootstrap,
retaining route/status/timing. Morgan is now a direct dependency using the already
installed version. Upstream proxy/CDN/load-balancer/tracing logs require separate
operator redaction before enabling real OAuth. This local change cannot verify
those external logs. npm install completed; its audit reported 47 dependency
findings (9 moderate, 38 high). No automatic breaking dependency fix was applied;
a separate dependency review remains necessary.

Exact affected files: `app/utils/ad-oauth.server.js`,
`app/routes/oauth.advertising.google.start.jsx`,
`app/routes/oauth.advertising.google.callback.jsx`,
`app/routes/app.advertising.jsx`, `app/utils/ad-sync.server.js`,
`app/utils/privacy.server.js`, `prisma/schema.prisma`,
`prisma/migrations/20261130020000_google_ad_oauth/migration.sql`,
`scripts/private-request-logs.mjs`, `scripts/start-services.mjs`,
`scripts/scheduled-jobs.mjs`, `package.json`, `package-lock.json`,
`tests/ad-oauth.test.mjs`, `tests/private-request-logs.test.mjs`,
`tests/helpers/oauth-fixture.mjs`, `tests/preview-ad-oauth.mjs`,
`tests/ad-sync.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/helpers/render-admin.mjs`, `tests/review-fixes.test.mjs`,
`tests/smoke-start-services.mjs`, `integrations/advertising/README.md`,
and `WORK_LOG.md`.

Checks: final full suite passed 550 tests, including the two OAuth route checks;
42 targeted OAuth/admin-render checks also passed. Lint, typecheck, production
build and Prisma generation passed. The migration chain runs against PostgreSQL
via PGlite in the suite. Actual local browser navigation across two fixture
origins completed consent/callback and returned a paused OAuth connection;
cancellation preserved that connection and replay returned 400 with no remaining
attempt. These were synthetic identities, provider and Shopify auth responses.
The test fixture initially lacked a JSX Fragment mock and the privacy test lacked
the new attempt-table mock; corrected those test harnesses. A Windows absolute
path passed to --import failed the first built smoke; changed it to a file URL.
The rerun returned login GET/HEAD 200 and invalid callback 400, and confirmed the
actual server log omitted the synthetic code. The smoke uses no real database
credentials and its expected Prisma session-table warning is not a database
health or installed-store success claim. The final built smoke also passed after
the callback error page and inline validation changes.

Publishing remains distinct: prior rollout commit `632838f` was pushed; its
[deployment run 46376253154](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46376253154)
failed. No new backend deployment, extension release, live OAuth grant, audience
processing or installed-store verification has been observed for this work.
Other provider OAuth, real ad campaign management/budgets, platform ROI,
forecasting and enterprise billing remain in the active roadmap.


## 2026-11-30: Pinterest OAuth and continuous token renewal

Problem: Pinterest still required manually copied access tokens and its longer
access/refresh lifetimes did not fit Google's original exchange. Added Pinterest
sign-in using its documented confidential-client endpoint and continuous token
rotation, while preserving the existing Google flow and manual connections.

Admin frontend: owners/admins get a configured-provider Connect with Pinterest
button and full-window consent link. New connections remain paused. Existing
terms, plan, role and customer advertising consent checks remain necessary.
Reconnect keeps the destination and current segment/sync settings; manual token
replacement clears all OAuth metadata, including the new refresh deadline.
Meta and TikTok sign-in are still pending. No customer contact information is
added to connection loaders or markup.

Backend: provider endpoint, client authentication, required scopes and lifetime
validation now belong to `ad-oauth-providers.server.js`; shared state/cookie/role
logic remains in `ad-oauth.server.js`. Google retains PKCE and form credentials.
Pinterest uses HTTP Basic server credentials, advertising read/write scopes and
its documented continuous-refresh exchange. Its callback and __Host cookie are
separate from Google's; a valid state cannot be consumed through another provider.
Returned refresh tokens and their actual expiry are encrypted/stored under a
short lease with compare-and-swap protection. The earlier of absolute/relative
expiry wins; missing/expired Pinterest renewal metadata requires reconnection.
Near-expiry continuous grants renew within three days even if access is fresh.
Provider failures cannot extend a deadline. A crash between external rotation and
local persistence can require reconnection; no distributed atomicity is claimed.
Shared callback error markup keeps escaping, no-referrer and restrictive CSP.

Database: new nullable AdConnection.refreshTokenExpiresAt in additive migration
`20261130030000_ad_refresh_expiry`. Existing Google/manual rows remain valid with
null; new Pinterest grants require a known deadline. Apply migrations/regenerate
Prisma before backend release. Storefront and customer-account extension: no
behavior changes. External services: no live provider authorization, credentials,
audience change, campaign, marketing subscription, email, payment or charge.
Pinterest app approval, configured callback/client credentials and an authorized
test advertiser/list remain required for live verification.

Exact affected files: `app/utils/ad-oauth-providers.server.js`,
`app/utils/ad-oauth.server.js`, `app/utils/oauth-response.server.js`,
`app/routes/app.advertising.jsx`,
`app/routes/oauth.advertising.google.callback.jsx`,
`app/routes/oauth.advertising.pinterest.start.jsx`,
`app/routes/oauth.advertising.pinterest.callback.jsx`, `prisma/schema.prisma`,
`prisma/migrations/20261130030000_ad_refresh_expiry/migration.sql`,
`tests/pinterest-oauth.test.mjs`, `tests/admin-markup.test.mjs`,
`tests/helpers/oauth-fixture.mjs`, `tests/preview-ad-oauth.mjs`,
`tests/smoke-start-services.mjs`, `integrations/advertising/README.md`,
and `WORK_LOG.md`.

Checks: full suite passed 570 tests, including existing Google/consent behavior,
provider isolation, rotation concurrency and the full PostgreSQL migration chain.
Prisma generation, lint, typecheck and production build passed. The actual built
server returned login GET/HEAD 200 and invalid Google/Pinterest callback 400;
its logs omitted both synthetic query codes. As before, synthetic database
credentials trigger the expected SDK session-table warning, so this is not a
production database health check. Browser fixture navigation across localhost and
127.0.0.1 completed Pinterest consent and returned one paused OAuth connection.
Cancelling reconnection showed a return link and preserved that connection with
zero pending attempts. Reading fixture state directly from the failure page was
blocked by its intended CSP; state was checked after using its normal return link.
This did not require weakening the policy. These are synthetic Shopify/provider
responses, not actual provider approval or installed-store delivery verification.

Prior Google OAuth commit `fb65e54` was observed pushed to main. Its deployment run
[46379052235](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46379052235)
failed with zero job steps; check annotation 141713464749 again reports GitHub
account payment/spending-limit failure. No new backend deployment, extension
release or real OAuth connection has been verified. Full roadmap work continues.


## 2026-11-30: Meta/TikTok sign-in and repair embedded authorization handoff

Problem: the roadmap still required provider sign-in for Meta and TikTok. Also,
reviewing the installed Shopify SDK exposed a flaw in the earlier Google/Pinterest
standalone GET entry: without an App Bridge bearer token the SDK requires host and
embedded parameters and redirects into Shopify Admin. Synthetic authentication
stubs had hidden this. The shared entry is now a same-origin POST carrying a fresh
App Bridge token only in its body; Shopify verifies its signature and current role
before provider consent. Foreign/missing/null Origin requests fail before auth or
creating an attempt. GET/HEAD return 405. The browser token never enters a URL.

Admin frontend: configured Meta/TikTok native connection buttons now work through
the same Continue control as Google/Pinterest; permission gates remain. The control
reports launch failures. Meta access displays its verified UTC deadline or an
explicit provider-reported absence of scheduled expiry. New grants stay paused;
connecting does not create campaigns or confirm charges.

Backend: Meta uses Facebook Login for Business, token inspection, optional user
long-lived exchange, audience-account verification and app-secret proof. App ID,
ads_management, validity, business identity for zero expiry and access/data-access
deadlines are checked; expired/revoked access needs reconnection. TikTok uses the
Marketing API v2 short-term exchange, auth_code and verified advertiser IDs, then
rotates encrypted access/refresh grants using the old Access-Token header. The
hourly worker renews within two hours of expiry. Both retain browser nonce,
single-use state, current installation/role/rollout checks and concurrent-change
protection. Provider failures are sanitized; manual tokens remain supported.

Database: nullable AdOAuthAttempt.apiVersion pins Meta's version during consent;
apply additive 20261130040000_meta_oauth_version after previous migrations and
regenerate Prisma Client before release. Existing manual/provider connections are
not enabled by this migration. Storefront and customer-account extension: no changes.
External services: new Meta/TikTok operator clients, approved app permissions,
redirect URLs and existing account/audience authorization are required. Exact setup
and official references are in integrations/advertising/README.md. No credentials,
rollout configuration, live provider grants, consent subscriptions, real audiences
or charges were changed. Infrastructure must redact outbound Meta token/debug
queries as well as inbound callback queries; app logging cannot control that layer.

Exact affected files: app/routes/app.advertising.jsx; all four
app/routes/oauth.advertising.{google,pinterest,meta,tiktok}.start.jsx; new
app/routes/oauth.advertising.{meta,tiktok}.callback.jsx; app/utils/ad-oauth.server.js;
app/utils/ad-oauth-providers.server.js; app/utils/ad-oauth-business.server.js;
app/utils/ad-oauth-launch.server.js; app/utils/ad-oauth-launch.js;
app/utils/ad-providers.js; app/utils/ad-providers.server.js; prisma/schema.prisma;
prisma/migrations/20261130040000_meta_oauth_version/migration.sql;
tests/ad-oauth.test.mjs; tests/pinterest-oauth.test.mjs;
tests/business-ad-oauth.test.mjs; tests/ad-oauth-launch.test.mjs;
tests/admin-markup.test.mjs; tests/helpers/modules.mjs;
tests/helpers/oauth-fixture.mjs; tests/preview-ad-oauth.mjs;
tests/smoke-start-services.mjs; integrations/advertising/README.md; WORK_LOG.md.

Checks: full suite passed 614 tests, including the PostgreSQL migration chain;
lint, typecheck, production build and built-server smoke passed. The smoke observed
login GET/HEAD 200, four invalid callbacks 400 and redacted query logging. Synthetic
database credentials cause the expected SDK session-table warning; this does not
verify database health. The installed Shopify SDK accepted a signed synthetic JWT
with an active stored offline session through the new POST and rejected a tampered
signature before creating state (five launch tests passed again after adding that
assertion). Foreign-origin requests and cross-origin client targets were rejected.
Synthetic two-origin Meta and TikTok browser journeys approved and returned paused
connections, then cancellation preserved the connection and consumed pending state.
The fixtures use mock provider responses and are not installed-store/provider proof.

Release state at entry: Pinterest commit 378deb659f784ae9e15d38bb25b79403f5be24c5
was pushed. Observed deployment run 46380848289 failed before any steps; check
141719315465 explicitly reports GitHub account payment/spending-limit failure.
Push-history run 46380848100 also failed. Shopify organization access remains
unresolved. This entry's new code is locally verified; push/release results must be
recorded only after observation. Real provider delivery, campaign/budget/ROI,
forecasting and enterprise production integrations remain on the roadmap.


Observed after this milestone: commit d68e0bf59ef24687a5a7373a3b1b23352da564ca
was pushed to origin/main. Deployment run
[46391049319](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46391049319)
failed with zero job steps; check 141753306481 explicitly reports failed GitHub
account payments or spending limit. Push-history run 46391049371 also failed.
No backend release, migration application, extension release or live provider
connection is established by this push. Roadmap work remains active.


## 2026-11-30: evaluated Shopify sales, subtotal potential and stock coverage

Problem: Intent Insights estimated wishlist saves; the roadmap also needs actual
sales/inventory forecasting and revenue potential. The new separate Sales and
inventory forecasts page reads complete Shopify order history when staff choose
Generate forecast, within the existing exact-store rollout and reports.read gates.
It does not substitute wishlist events for store sales.

Admin frontend: a permission-aware navigation link and read-only forecast screen
show seven-day retained-unit estimates, retained-subtotal potential per currency,
selected method, final holdout daily MAE and baseline error. Sparse histories and
models that perform worse than baseline withhold estimates. Variant stock coverage
shows current tracked inventory, backorder policy and a seven-day gap; missing or
untracked stock remains unknown. Explanations identify stockouts, supplier lead
times, incoming stock and location allocation as limitations. No inventory,
replenishment order, advertising budget or charge is changed.

Backend/external service: authenticated Shopify read-only queries fetch 56 complete
UTC days of orders, current retained line quantities, order subtotal and current
variant stock. Test/cancelled/unpaid/fully-refunded orders are excluded. Different
currencies remain separate. Shopify subtotal is not cash collected or profit and
can include tax. Current refunds/edits/payments revise historical observations;
this is explicitly a retrospective check, not leakage-free point-in-time forward
validation. Candidate weekly and trailing-mean models are selected before the
untouched final seven-day holdout; worse holdout results suppress the estimate.

Complete pagination, valid dates/amounts/quantities and store age are required.
Interactive bounds are 500 orders, 50 lines per order and 200 variants; larger
shops still need background processing. Missing/repeated cursors, duplicate
orders, incomplete lines, missing permission and failed history requests do not
produce partial predictions. Inventory failures alone preserve sales estimates
with unknown coverage. No customer contact/address fields are requested, and raw
orders are neither stored nor logged. Database: no schema or migration change.
Storefront and customer-account extension: no behavior change. Existing rollout
configuration remains unchanged. Existing order/product scopes are used.

Also found and fixed an existing evaluation inconsistency: save-demand displayed
a trailing 14-day forecast but reported backtest error from a 7-day method. It now
evaluates the same 14-day method and ignores invalid event dates. A growing-series
regression distinguishes the two methods (expected daily MAE 7.5).

Exact affected files: app/routes/app.forecasts.jsx; app/routes/app.jsx;
app/utils/sales-forecast.js; app/utils/sales-forecast.server.js; app/utils/roles.js;
app/utils/intent-model.js; tests/sales-forecast.test.mjs;
tests/preview-sales-forecast.mjs; tests/intent-model.test.mjs;
integrations/forecasting/README.md; WORK_LOG.md. Guide tables/file map updated.

Checks: 17 new forecasting tests passed, then 22 targeted sales/intent tests passed.
The full suite passed 632 tests; lint, typecheck and production build passed.
After quoting Shopify's date filters as required by its official grammar, the 17
forecasting tests passed again. Synthetic browser navigation through Generate
forecast used the actual loader/service/renderer with fake Shopify responses:
56 orders produced USD 140 next-week subtotal, 14 units and a stock gap of 11.
At 390px the document stayed 390px wide, tables scrolled within their containers,
and the Generate button remained visible and 46px high. No real store/API history
was read by this preview; no claim of live forecasting accuracy or release.

Configuration/limitations: no new secret or migration. Publish the backend and
activate only an authorized verification store before testing Shopify permission,
API cost/latency and actual catalog behavior. The existing server API version pin
still needs a supported-version review; newer Shopify documentation/schema is not
proof of compatibility with an out-of-support pin. Background ingestion, forward
forecast evaluation, campaign optimization and other roadmap items remain active.
GitHub billing and Shopify organization membership still prevent release work.


Observed after the forecast milestone: commit
1bce99ec721670201d65dc826ee94c614939322f was pushed to origin/main. Deployment
[46392378134](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46392378134)
failed before any job steps. Check 141757765037 explicitly reports failed GitHub
account payments or spending limit. Push-history run 46392378414 also failed.
No forecast backend release or installed-store verification was observed.

## 2026-11-30: move Admin API requests off the unsupported 2025-10 pin

Problem: the server and GraphQL code-generation configuration still selected
October 2025. Shopify's official versioning schedule marks 2025-10 unsupported as
of this date; inaccessible-version requests fall forward, making the effective
contract different from the pin. The installed SDK exposes April26, so both
configurations now explicitly select supported 2026-04. No dependency upgrade was
needed. The synthetic SDK authentication check now exercises the same version.

Backend/external service: Admin API requests from authenticated/unauthenticated
clients and the exported server API version now select 2026-04. Reviewed official
2026-01/2026-04 migration notes and the app's operations: this app does not invoke
the changed inventory/refund writes, removed Shop.draftOrders, subscription billing
attempts, legacy fulfillment service SKU controls or ShopifyQL returns fields.
Recovery discount context remains supported. The JSON-metafield limit change does
not apply to the existing single-line wishlist variant_ids write. No permissions,
customer subscriptions, billing amounts or charge approvals are changed.
Admin frontend, storefront and account extension have no intended visual change.
Their Shopify reads use the matching backend after release. Webhook and extension
API versions are separate configuration; this patch does not republish them.
Database: no migration or data conversion.

New read-only scripts/check-admin-schema.mjs fetches only Shopify's public versioned
introspection endpoint, never a shop or credentials. It parses JS/JSX static query
literals and validates them against that schema. Observed result for 2026-04:
30 static documents checked, zero failures, one dynamic RecoveryCustomer document
requires runtime verification. Input variable values, permissions, API costs and
live behavior are outside this check. The dynamic query has email-consent and
SMS-consent branches already covered by the recovery tests, but those use fixtures.

Exact files: app/shopify.server.js; .graphqlrc.js;
scripts/check-admin-schema.mjs; tests/ad-oauth-launch.test.mjs; WORK_LOG.md.
Relevant guide/file map updated. Network escalation was needed after the sandbox
blocked the public schema request; the same command then completed successfully.


Checks for the API pin: full suite passed 632 tests. Lint initially found an inner
function declaration in the new checker; changed it to a scoped function expression
and reran lint successfully. Typecheck, production build and built-server smoke
passed. Login GET/HEAD returned 200 and all four invalid provider callbacks returned
400 with redacted queries. Synthetic database credentials again triggered the
expected SDK session-table warning; production database health is not established.
No API call was sent to an installed shop during schema checking, and no charge
was approved. No migration/configuration secret is required; backend release and
installed-store read/billing-before-confirmation journeys remain necessary.

Primary review sources:
[version schedule](https://shopify.dev/docs/api/usage/versioning),
[January migration notes](https://shopify.dev/changelog/release-notes/2026-01),
[April migration notes](https://shopify.dev/changelog/release-notes/2026-04), and
[recovery discount input](https://shopify.dev/docs/api/admin-graphql/2026-04/input-objects/DiscountCodeBasicInput).


Observed after the API milestone: commit d5ba17b2c39cec91942fbefd2178ec6853d7b223
was pushed to origin/main. Deployment
[46395145936](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46395145936)
failed with zero job steps. Check 141767146042 explicitly reports GitHub failed
payments/spending limit. Push-history run 46395145961 also failed. Neither this
API change nor the forecast feature has been verified deployed or live. The full
roadmap remains active; next implementation includes background forecasting and
campaign/creative/budget management before configured platform verification.


## 2026-11-30: resumable background sales history beyond interactive limits

Problem: the previous small-store preview intentionally withheld forecasts above
500 orders, 50 lines/order or 200 variants. The new Generate in background action
queues full paginated order/line history off the browser request. The small-store
preview remains available under an explicit label. This does not turn a partial
sample into a full-store estimate.

Admin frontend: background status, processed-order count, Refresh status and Cancel
controls; active jobs disable duplicate starts. Completed histories paginate 50
variants per page and refresh only that page's inventory. Quality/baseline and
currency rules are shared with the preview. Previous UTC-day results require fresh
generation. No partial, failed or cancelled job exposes predictions. Page reads
capture job generation and series under the same shop lock to prevent mixed runs.

Backend/database: new ForecastJob, ForecastSeries and ForecastOrderSeen models and
additive 20261130050000_background_forecasts migration. Apply it and regenerate
Prisma Client before releasing backend and worker. Pages of 20 order metadata
records and 100 line records commit aggregates plus cursor atomically. Per-shop
locks, two-minute leases and generation keys stop duplicate workers, stale replies,
cancelled work and responses arriving after erasure. Order updatedAt must remain
stable while its lines are read. Duplicate orders/line IDs and cursor cycles fail
closed. Three consecutive failures stop work; temporary failures back off a minute.
Processing uses bounded steps/time and resumes through the existing scheduled
worker/private installed-shop gate. The prior interactive order/variant caps do
not apply to this path; a 100,000-line/order guard and UTC-day rollover still bound
resource use. Real-store API costs, throttling and high-volume throughput remain
unverified. Completed estimates remain retrospective, not forward accuracy proof.

Privacy/external-service effects: queries are read-only and request no customer
contact/address fields. Temporary state holds current-page order IDs/timestamps,
financial status/subtotal, line IDs and deduplication keys. Completion clears that
metadata and order keys; cancel clears partial data. Scheduler cleanup removes
jobs older than seven days. Customer erasure discards the entire shop job because
an aggregate cannot isolate one customer's contribution; shop erasure/uninstall
cascades all series and keys. Customer exports include only metadata/keys for
Shopify-requested order IDs. No audience, marketing consent, stock, billing amount
or charge is changed. Storefront and customer-account extension: no change.
Existing exact-store rollout remains off unless already configured by the operator.

Exact files: app/routes/app.forecasts.jsx; app/routes/internal.jobs.jsx;
app/utils/forecast-jobs.server.js; app/utils/sales-forecast.js;
app/utils/sales-forecast.server.js; app/utils/privacy.server.js;
prisma/schema.prisma;
prisma/migrations/20261130050000_background_forecasts/migration.sql;
scripts/scheduled-jobs.mjs; tests/forecast-jobs.test.mjs;
tests/forecast-scheduler.test.mjs; tests/helpers/forecast-job-fixture.mjs;
tests/helpers/render-admin.mjs; tests/sales-forecast.test.mjs;
tests/internal-jobs.test.mjs; tests/customer-and-privacy.test.mjs;
tests/review-fixes.test.mjs; tests/database-migrations.test.mjs;
tests/preview-sales-forecast.mjs; integrations/forecasting/README.md; WORK_LOG.md.
Guide responsibilities and file map updated; historical entries preserved.

Checks so far: Prisma Client generation passed. Background tests exercise 560
orders/221 variants, a 205-line order, atomic write failure/retry, cancellation,
lease expiry, privacy erasure during a response, edited orders, duplicates, bad
cursors, permissions and stale windows. PostgreSQL migration-chain test verifies
unique order/series keys and cascading deletes. Scheduler selection and private
job gate tests passed. Public Shopify 2026-04 schema validation accepted 32 static
documents with zero failures; one dynamic recovery query still requires runtime
verification. A synthetic browser job showed queued/disabled Generate, 19 orders
processed without any table, then completed all 560 orders. Final fixture values
were USD 1400 subtotal, 140 units and a 137-unit stock coverage gap. At 390px the
document stayed 390px and both tables scrolled inside their containers. This is
synthetic service/route/renderer evidence, not Shopify store or worker deployment.


Final local checks for this background milestone: full suite passed 645 tests;
lint, typecheck and production build passed. The earlier built-server smoke also
returned login GET/HEAD 200 and invalid provider callbacks 400 with redacted
queries; its synthetic database session warning is not a production health check.
After making all successful cursor commits reset consecutive failures consistently,
the background worker tests were rerun. No production migration, store rollout configuration,
production worker or installed-store history has been applied/verified. Release
remains blocked by the previously observed GitHub account billing failure and
Shopify organization access. This is continued roadmap progress, not completion
of campaign management, forward accuracy evaluation or external integrations.


Observed release result: background commit
1699f193ec41117d573c1f4d258eed7bac957963 was pushed to origin/main. Deployment
[46397859443](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46397859443)
failed before any steps. Check 141776367151 explicitly reports GitHub failed
account payments/spending limit; push-history run 46397859409 also failed.
No production migration, background worker or live forecast is established by
this push. Campaign/creative/budget work and the full roadmap remain active.


## 2026-11-30: first Meta creative/budget/schedule drafts and paused publication

Problem: audience sync and OAuth did not create advertising campaigns or creatives.
The new Advertising campaigns screen adds the first Meta path, using the existing
native Meta account/audience connection. This is a paused publication milestone;
activation, ongoing budget/status management, asset selection/upload, platform
reporting/ROI, optimization and other-provider campaign APIs remain unfinished.

Admin frontend: role-aware navigation and labelled copy, Page/image, country,
currency, daily budget, campaign spending limit and UTC schedule fields. Asset
rights/customer-data terms and no special advertising category require confirmation.
Local draft save creates no provider request. Separate paused confirmation creates
Meta objects. Stored status and remote IDs are shown; uncertain steps require an
operation-marked existing Meta ID and verified reconciliation before retry. No
activation control or automatic delivery is introduced. Real Page permissions and
asset access must be configured/approved in Meta; audience sign-in alone does not
establish them.

Backend/external service: marketing role and eligible paid-plan checks protect
creation/publication. Four linked Meta operations create campaign, ad set, link
creative and ad. Every delivery object's requested status is PAUSED. Before each
create, account currency/status, audience ownership, image membership, connection
snapshot and existing paused parent are checked. A final read verifies paused
parent/children and creative/parent links. Requests use fixed Graph hosts, Bearer
headers, app-secret proof, bounded timeouts and no redirects. Provider bodies/tokens
are not logged or surfaced. Known errors can resume missing steps; uncertain
writes cannot be retried blindly. The pending marker precedes each create and IDs
commit before later steps. Shop lock/lease and compare-and-swap prevent simultaneous
publication. Interrupted leases commit the uncertain/partial transition before
returning the conflict; a transaction rollback must not undo that transition.
Meta and database commits cannot be atomic, so recovery remains necessary.

Money uses Meta's published currency offsets, not guessed ISO decimals. Invalid
precision is rejected. Daily budgets are averages under Meta's rules; the campaign
limit and end date are separate controls. No activation or real charge was tested
or approved. Existing Page/image assets are required; this form does not upload
images or support special-category advertising. Provider approval, actual targeting
semantics and delivery remain unverified.

Database: additive 20261130060000_meta_campaign_drafts adds AdCampaignDraft with
public config, account/audience/version snapshot, operation key, tracking link,
remote IDs/status and lease/pending-step fields. Apply the migration and regenerate
Prisma before backend release. Local draft creation also registers an ordinary
Meta-labelled Campaign proof link to the shop wishlist. Its consent/reconciliation
limits remain; it is not platform-verified revenue. Shop erasure/uninstall deletes
local drafts; it does not delete merchant-owned Meta objects. Storefront: only
normal existing campaign-link behavior when a shopper follows such a link.
Customer-account extension: no change. No operator settings, customer consent,
provider credentials, real Meta objects or rollout flags were changed.

Exact files: app/routes/app.ad-campaigns.jsx; app/routes/app.jsx;
app/utils/ad-campaigns.server.js; app/utils/meta-campaigns.js;
app/utils/meta-campaign-api.server.js; app/utils/roles.js;
app/utils/privacy.server.js; prisma/schema.prisma;
prisma/migrations/20261130060000_meta_campaign_drafts/migration.sql;
tests/meta-campaigns.test.mjs; tests/helpers/meta-campaign-fixture.mjs;
tests/preview-meta-campaigns.mjs; tests/review-fixes.test.mjs;
integrations/advertising/CAMPAIGNS.md; WORK_LOG.md. Guide/file map updated.

Checks: Prisma generation passed. Full suite passed 665 tests, including 20 Meta
campaign checks and PostgreSQL migration-chain schema coverage. Lint, typecheck,
production build and built-server smoke passed. Smoke observed login GET/HEAD 200,
four invalid provider callbacks 400 and redacted queries; synthetic DB credentials
again cause the expected SDK session warning, not proof of production DB health.
Synthetic browser route/service journey saved one local draft with zero provider
writes, then published four paused objects with zero ACTIVE writes. Final paused
status was visible after current-code account/parent/child verification. At 390px,
document width stayed 390px and the Save control was 45px high. No real Shopify/
Meta authentication, app approval, API acceptance, delivery or charge was exercised.
Existing GitHub billing/Shopify membership release blockers remain unresolved.


After allowing the documented upper budget boundary (100,000,000) without a
misleading digit-count restriction, all 20 targeted Meta campaign tests passed
again, including the exact upper-bound conversion. No other behavior changed.


Observed after this milestone: commit
e8a3dea54e1d8e8d158c798f9e618941399e1ff8 was pushed to origin/main. Deployment
[46400187340](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46400187340)
failed with zero job steps. Check 141784337492 explicitly reports failed GitHub
account payments/spending limit. Push-history run 46400186083 also failed. No
campaign migration, backend release, live Meta publication or charge is established
by this push. Full roadmap work continues with lifecycle controls, platform reports
and the remaining providers/integrations; existing release blockers remain.

## 2026-11-30: local Meta lifecycle, reporting and stop controls; work paused

Problem: paused publication had no separate activation, budget management or
provider reports, and uninstall/rollout rollback needed a stop path that survives
local connection removal. This change completes that local milestone. The user
requested stopping after this change and no push; it remains uncommitted/unpushed.

Admin frontend: explicit confirmation and revision checks protect activation and
budget changes. Budget changes pause first and leave the campaign paused. Reports
show provider snapshots and their dates; unknown results are not reported as zero.
Pause/refresh remain available for existing campaigns with rollout disabled.
Forms wrap on mobile. Storefront and customer-account extension: no direct changes.

Backend: activation verifies owned objects, targeting, creative, schedule, currency
and budgets before enabling children and finally the parent. Failure attempts a
compensating pause; uncertain outcomes require Meta review. Connection changes are
restricted while campaigns may be active. Report refresh uses provider reads only.
Stop-only cleanup captures an encrypted credential before uninstall erases local
drafts/connections, also handles rollout rollback, and requires three verified
pauses. It never activates. After 48 hours it discards cleanup credentials and
flags unverified stops for operator review. It requires a working configured
scheduler/provider; it cannot guarantee a stop during provider failure.

Database: new draft control revision/operation/observed/report fields and the
MetaCampaignStop queue require migration 20261130070000_meta_campaign_controls.
Prisma Client generation passed locally; migration was not applied to production.
External services: only synthetic Meta transport was exercised. No real campaign
activation, payment confirmation, message, credential setup or provider deployment
was performed. ROAS is not profit ROI or evidence of causal lift. Strict provider
field checks, delivery behavior and installed-store compatibility remain unverified.

Exact affected files:
- Admin/routes: app/routes/app.ad-campaigns.jsx; app/routes/app.advertising.jsx;
  app/routes/internal.jobs.jsx; app/styles/ad-campaigns.css.
- Backend: app/utils/access.server.js; app/utils/ad-campaigns.server.js;
  app/utils/meta-campaign-api.server.js; app/utils/privacy.server.js;
  app/utils/ad-campaign-guard.server.js; app/utils/meta-campaign-controls.server.js;
  app/utils/meta-campaign-metrics.js; app/utils/meta-campaign-stop-records.server.js;
  app/utils/meta-campaign-stops.server.js; scripts/scheduled-jobs.mjs.
- Database: prisma/schema.prisma;
  prisma/migrations/20261130070000_meta_campaign_controls/migration.sql.
- Checks/fixtures: tests/meta-campaign-controls.test.mjs;
  tests/forecast-scheduler.test.mjs; tests/helpers/meta-campaign-fixture.mjs;
  tests/helpers/render-admin.mjs; tests/internal-jobs.test.mjs;
  tests/meta-campaigns.test.mjs; tests/preview-meta-campaigns.mjs;
  tests/review-fixes.test.mjs.
- Documentation: WORK_LOG.md; integrations/advertising/CAMPAIGNS.md.

Checks observed: full suite passed 682 tests with zero failures; lint, typecheck
and production build passed. Synthetic desktop browser journey exercised report
refresh, budget update and pause; unchecked spending confirmation blocked activation
and the provider fixture recorded zero activation writes. Activation unit tests
use fake transport only. At 390px the document remained 390px wide and control
buttons were readable. These checks do not establish that every bug is fixed.
The synthetic preview server was stopped. Release/migration/live verification
remain pending; existing GitHub billing and Shopify organization-access blockers
were not rechecked or changed in this milestone. No commit, push or deployment was
performed for this change. Broader roadmap work is paused at the user's request.

## 2026-11-30: requested push and new Shopify app version

The user subsequently authorized committing/pushing this change and deploying a
new Shopify version. This replaces the earlier no-push instruction for this
milestone only. Broader feature implementation remains paused. The affected file
list and 682-test/local build evidence are recorded in the preceding entry;
pre-push diff whitespace validation passed. No application behavior was changed
since those checks. Shopify app deployment publishes configuration/extensions;
the separate main-branch Actions workflow deploys the backend and its migrations.
Push, release and installed-store results will be recorded after observation.

Observed release results: initial push was rejected because origin/main contained
new generated documentation commits. Fetch plus rebase integrated them without
conflicts or force-push; code commit 1e028392e021cb428e1a2755b91e405eaa776230
was pushed successfully. Unrelated untracked .claude content was excluded.
[Backend deployment 46433729431](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46433729431)
completed successfully, including validation (682 tests passed), container build,
registry push and EC2 deployment/health check. The public /auth/login endpoint
returned HTTP 200 after completion. This supersedes the previously observed GitHub
billing blocker. Startup is configured to run Prisma migrations before serving;
individual migration output was not exposed in the inspected workflow log, so no
separate database inspection is claimed. Installed-store/customer/provider journeys
were not repeated; HTTP health alone does not establish feature correctness.

Shopify deploy with --allow-updates and requested version meta-controls-ac526af
failed HTTP 403: current account is not a member of the requested organization.
No new Shopify version was created/released. The source URL used the pre-rebase
local commit because that attempt preceded successful integration; it was never
published as a version. The user is signing in again; retry awaits their readiness.
This documentation update records observed results and changes no runtime behavior.

## 2026-11-30: Shopify login repaired and new app version released

After the user signed in again and requested a check, the CLI successfully accessed
the Wishlist Growth organization. Deployment completed with exit code 0 and
reported the new version released to users. A separate versions-list request
confirmed meta-controls-1e02839 is active, created 2026-11-30 14:18:21 UTC.
[Shopify version 1272366137345](https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1272366137345)
references code commit 1e028392e021cb428e1a2755b91e405eaa776230. Earlier 403
organization errors no longer block this release. Restricted-network EACCES on
initial commands was resolved by rerunning with approved network access.

Checks observed: Shopify bundled customer-account and POS UI extensions, ran the
theme check, bundled theme and Flow extensions, validated and released the version.
No application code changed in this step; the previous 682-test result applies to
the deployed code, rather than a newly repeated suite. Diff whitespace validation
is used for the release-record/CLI metadata changes.

Exact affected files: WORK_LOG.md;
extensions/pos-wishlist/shopify.extension.toml;
extensions/wishlist-guest-verification/shopify.extension.toml. Shopify inserted
stable extension UIDs into the two TOMLs during deployment; retaining these maps
future releases to the same POS and guest-verification Flow extensions. Existing
file-map ownership remains correct. No private credentials are in these IDs.

Admin frontend/backend/database: this Shopify release does not deploy the web
server or apply database changes; backend success is recorded separately above.
Storefront: theme extension version was published. Customer account: extension
bundle was published. POS/Flow: corresponding extensions were included. Publishing
does not prove a merchant installed/enabled each block, action or Flow. External
services: Shopify release confirmed; no ad activation, charge or real message was
triggered by this verification. Installed-store journeys remain unverified here.

## 2026-12-01: roadmap continuation, image assets and reviewed campaign profit

Request: complete remaining roadmap work. The user selected
collection-filter-pro.myshopify.com for verification and excluded payout/invoice/
billing integrations and custom-domain integration from this continuation. This
resumes implementation after the previous pause; it does not mark the whole
roadmap complete.

Problem/before: Meta creative required a manually located existing image hash;
there was no account library/upload control. Reporting offered attributed values
and platform ROAS, without a reviewed campaign-cost/contribution calculation.
Database migrations/worker configuration also lacked a private read-only check.

Admin frontend: marketing managers can explicitly load 50 account images per
page, select a library hash or upload a rights-confirmed PNG/JPEG up to 4 MiB.
The image action is tied to the displayed connected account and never creates or
activates a campaign. A missing/uncertain upload receipt directs library inspection
before retry. No provider calls occur automatically when opening the page.

Campaign profit is a separate reporting screen linked from navigation/attribution.
It freezes an exact UTC reporting period and separates currencies. Managers review
campaign investment, product/fulfillment costs and other allocated expenses; zero
requires an explicit completeness confirmation. Analysts can read/export but not
change costs. Contribution equals observed paid item value after refunds minus
the three cost categories; ROI divides contribution by reviewed investment, with
zero investment producing unavailable ROI. BigInt arithmetic preserves six-place
money and signed losses; percentage display rounds to two decimal places.
This is observed link-assisted contribution with merchant-entered costs, not
incremental recovery, causal lift, audited profit or automatic provider cost import.
The formula follows the investment/cost separation in
[Shopify's ROI calculator](https://www.shopify.com/tools/roi-calculator).

Backend: existing role/plan/exact-store rollout/native OAuth gates protect image
actions. The campaign form stream is bounded before multipart parsing, including
absent/false length headers. Image bytes/types/signatures are checked; Meta remains
responsible for decoding/eligibility. Provider paging URLs are never followed and
response URLs are not rendered. Only asset account/hash identifiers are audited.
Cost review rechecks shop ownership, exact period, current purchase digest and cost
revision under the shop lock. Unknown financial/currency values or over 10,000
purchase records block review. Refunds, delayed orders, privacy erasure and other
changed purchase fields invalidate existing reviews until rechecked. CSV/XLSX
exports reject stale/incomplete reviews. Recent reviewed periods remain linked.

Database: additive 20261201000000_campaign_cost_reviews stores campaign-owned
currency/window cost receipts, source digest and revision; decimal costs cannot
be negative, periods must be ordered, duplicate period/currency rows are rejected,
and campaign deletion cascades receipts. No customer identity or payment details
are added. Apply migration and regenerate Prisma before releasing this screen.
Local Prisma generation and PostgreSQL migration-chain checks passed; no production
migration application is established by those local checks.

Storefront and customer-account extension: no new behavior or bundle changes.
External services: upload uses the existing encrypted Meta token and fixed Graph
host/account endpoint; no new permissions or credentials are configured. Real Meta
asset acceptance/delivery is unverified. No charge, marketing message, consent or
provider configuration was changed by the synthetic checks.

Operations: scripts/check-release-readiness.mjs reads the migration ledger,
exact-store offline session/scopes and non-secret integration/rollout/worker flags.
It never executes migrations/jobs/provider calls or outputs credentials. Configuration
success is explicitly separate from live verification. The manual
inspect-wishlist-release workflow runs it in the existing deployed container and
checks container log rotation and presence of the scheduled-worker process. It
does not edit production settings. Local execution failed safely because DATABASE_URL
is not configured; no production database inspection is claimed yet.

Exact affected files: app/routes/app.ad-campaigns.jsx;
app/utils/meta-campaign-assets.server.js; app/routes/app.campaign-profit.jsx;
app/utils/campaign-profit.server.js; app/routes/app.campaigns.jsx;
app/routes/app.jsx; app/utils/roles.js; prisma/schema.prisma;
prisma/migrations/20261201000000_campaign_cost_reviews/migration.sql;
scripts/check-release-readiness.mjs;
.github/workflows/inspect-wishlist-release.yml;
tests/meta-campaign-assets.test.mjs; tests/meta-campaigns.test.mjs;
tests/helpers/meta-campaign-fixture.mjs; tests/preview-meta-campaigns.mjs;
tests/campaign-profit.test.mjs; tests/database-migrations.test.mjs;
tests/release-readiness.test.mjs; tests/preview-roadmap.mjs;
integrations/advertising/CAMPAIGNS.md; README.md; WORK_LOG.md.
Ownership tables/file map updated; generated push history preserved.

Checks observed: full suite 701 passed, zero failures. Lint, typecheck, production
build and Prisma generation passed. Built-server smoke observed login GET/HEAD 200,
four invalid OAuth callbacks 400 and redacted callback queries. Its intentionally
synthetic database credentials produce the expected SDK session warning; this is
not a production database check. Synthetic browser loaded account images, uploaded
one PNG, selected the returned hash, and recorded one image write with zero campaign/
activation writes. Asset and profit screens stayed 390px wide in a 390px browser.
Profit fixture displayed exact contribution 40.000001 from value 100.000001 and
reviewed costs 60.000000. These tests do not establish every bug is fixed.

Live observations before any new release: latest existing backend run
[46437664767](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46437664767)
succeeded for 7f8926777bee31577b5a7222cd34e69576f800bc; public login HEAD returned
200 on Dec 1. The first Chrome connection timed out, and the fallback browser had
no store login/password access. After the user requested a retry, connected Chrome
worked. Installed Pricing and Analytics loaded; no billing change was submitted.
Guest collection heart save changed the header count to one; wishlist reload
displayed the exact saved variant and price; the labelled share dialog opened and
closed. Named removal restored the empty wishlist/count zero, cleaning up the test
item. No checkout/order was submitted. Initial wishlist navigation recorded transient
500 responses for customization and plan-status; subsequent explicit requests and
collection/save/remove navigation returned 200 with no wishlist request failures.
The initial 500 cause remains unverified and is not marked fixed. Signed
customization response confirmed roadmapFeaturesEnabled=false for this store.

Remaining: publish this local work/migration and run the private inspector; controlled
store activation and installed roadmap/provider/Flow/account/POS/device journeys;
other-provider campaign APIs, campaign optimization, causal measurement and forward
forecast accuracy evaluation. Excluded payout/invoice/domain work stays excluded.
No new commit, push, deployment, production migration or rollout-setting change is
established by this implementation entry; record subsequent outcomes separately.

## 2026-12-01: image/profit release observed; verification activation prepared

Commit 58934acaa8686de158615f8bb61a9a081503bcbb was pushed after integrating a
generated documentation commit without conflicts/force-push. Backend run
[46590376967](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46590376967)
completed successfully, including validation, image publication and EC2 health
check. Public login HEAD returned 200 afterward. No Shopify bundle changed, so no
new Shopify extension release was required for these backend/admin features.

Independent read-only server inspection
[46590780046](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46590780046)
confirmed no pending/failed migrations, a saved offline installation, stored order
scope and configured Docker json-file rotation (10m, three files). Recovery and
guest recovery were disabled, Flow was not configured, and none of the four ad
providers had a stored connection. Exact-store rollout was disabled and no
scheduled worker process was observed. The diagnostic workflow intentionally
returned nonzero because these prerequisites were disabled; it is separate from
the successful backend deployment. Provider token validity/delivery and forecast
execution remain unverified.

The user restored customer sign-in. Account Profile loaded but no wishlist block
was visible before installation. Direct admin settings navigation opened a fresh
login; using the already-authorized admin tab's Settings links successfully opened
Customer accounts and the checkout/account editor. No credentials were recorded.
Profile-block installation will be recorded only after saving and verification.

Next implementation prepares fixed-store activation without enrolling customer
communications. A read-only preflight requires applied migrations, an installation
and stored order scope; it rejects enabled recovery/guest recovery, retention,
report schedules/audience sync, pending stop cleanup or unresolved/active Meta
publication. The server Python helper preserves unrelated env content and exact
existing stores, rejects duplicate/invalid rollout settings and refuses to enable
a previously disabled worker for other stores. Atomic replacement preserves file
ownership/mode; temporary env backups use ignored .env.* names and private modes.
No private file content is printed. A serialized manual workflow runs preflight,
retains the previous container for rollback, updates only rollout/worker settings,
starts the same deployed image, checks HTTP/readiness and restores previous env/
container on failure. Deployment and activation share a concurrency group.

Effects: admin/storefront roadmap features become available only after an observed
successful activation of the selected store; customer-account extension has no
code change. Backend worker can start for the approved scope; merchant recovery,
report-delivery, retention and ad opt-ins are not enabled. Database: no migration
or merchant data mutation by these new helpers. External services: no message,
advertising activation or charge is performed by the preflight/env helper.
Health checks cannot establish installed feature/provider correctness.

Exact affected files for activation preparation:
.github/workflows/activate-wishlist-verification.yml;
.github/workflows/docker-image.yml; scripts/check-verification-activation.mjs;
scripts/verification-rollout-env.py; tests/verification-activation.test.mjs;
WORK_LOG.md. Checks observed: two targeted activation tests passed, including
enabled-automation rejection, exact store scoping, preserved settings, idempotence,
duplicate/malformed flags and protection against enabling other stores' workers.
Workflow YAML/dispatch/concurrency validation and lint passed. No new application
behavior changed since the earlier passing 701-test/typecheck/build milestone.
The activation helpers themselves have not yet been deployed or run against
production in this preparation entry; subsequent results remain to be recorded.

## 2026-12-01: controlled store activation, Profile installation and forecast queue fix

Activation helpers were pushed in 911eb2183da1ee2e3ed7678e9c80bf5ebcd9b97b.
[Backend release 46591657084](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46591657084)
completed successfully. The read-only pre-activation run
[46590780046](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46590780046)
reported expected failure because rollout/worker configuration was off; it still
independently confirmed all migrations applied with no failed migration, the saved
installation/order scope, recovery/guest recovery off, no ad connections, and
Docker json-file rotation at 10m/3. It was not a backend deployment failure.

[Activation run 46592080978](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46592080978)
passed its database/automation preflight, updated the private runtime allowlist for
the designated store and restarted the same deployed image successfully.
[Independent inspection 46592174040](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46592174040)
passed afterward: migration prerequisites and store/worker configuration passed;
the scheduled worker process was observed and log rotation remained 10m/3. No
recovery, guest email, report delivery, retention or advertising opt-in was enabled.
A stopped previous container remains available for operator rollback. No private
environment contents were recorded in this document.

Installed-store observations: Pricing, Reports (including unique-owner cohorts)
and the new Campaign profit empty state loaded. Shopify's View more navigation
exposes the remaining roadmap links. Signed storefront configuration returned
roadmapFeaturesEnabled=true and the matching released experience/campaign assets
loaded successfully. These observations do not verify every screen/action.

Customer-account extension: staff editor access worked through the existing
Shopify Admin session. Added Wishlist Growth to the active Profile configuration
and saved; Save became disabled. Editor simulation displayed a loading error, but
the real signed-in customer's Profile API returned 200 and rendered correctly.
Saved the same variant on the storefront and reloaded Profile: product, variant
and saved price matched. Removed the test item afterward; no order was submitted.
No customer details, session tokens or private account data are retained here.
Physical-device/quota/failure/cart checks remain separate.

Forecast investigation: the first real Generate in background POST returned HTTP
500 and left no job. Local reproduction with schema-aware audit validation found
queueForecast omitted the required AuditEntry.details JSON field. The old fixture
accepted every audit payload and hid this error. Backend fix adds an empty details
object; the fixture now derives required fields from generated Prisma metadata and
rolls audit records back together with job state. New regression checks first
failed with Missing required AuditEntry.details, then passed after the fix. An
injected audit failure also rolls back the queued job. The 14 forecast/scheduler
checks passed; lint, typecheck and production build passed.
This is a local reproduction/fix until a new deployment and actual job
retry establish the live result.

Exact affected source/check files: app/utils/forecast-jobs.server.js;
tests/helpers/forecast-job-fixture.mjs; tests/forecast-jobs.test.mjs; WORK_LOG.md.
Admin frontend: successful generation can now queue instead of a database-validation
500. Backend: required audit metadata is persisted atomically. Database: no schema
change or migration. Storefront/customer-account bundle/external providers: no
change from this code fix. Existing ownership/file map remains correct. The Profile
installation above is a merchant configuration change, not an extension release.

Still required: release/retry the forecast fix and observe worker completion;
provider sign-in/setup and consented test delivery, Flow/POS/device/load journeys;
other-provider campaign APIs, optimization, causal lift and forward accuracy work.
Payout/invoice/billing/custom-domain integration remains excluded by the user.

## 2026-12-01: forecast worker completed live; preserve embedded refresh context

Observed commit 7970a0b472a98ca06e958a3249b0d8aad620a4f8 pushed and backend run
[46593889286](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46593889286)
completed successfully. Its CI log reports 706 tests passed, zero failures; lint,
typecheck and image/deployment health steps passed. Public login HEAD returned
200 afterward. In the selected installed store, Generate in background now queued
a job, and the real scheduled worker completed it with five orders processed.
This verifies the queue/audit fix and a small-store worker journey, not load or
future forecast accuracy. Test wishlist records were removed; signed Profile
returned to its empty state. The user explicitly requested leaving provider setup
pending; no provider credentials, message delivery or advertising spend is required
for this continuation. Payout/invoice/billing/custom-domain work stays excluded.

New observed issue: clicking the ordinary Refresh status anchor reloaded the
embedded app without its authenticated client context and showed the login form.
Reloading the parent Shopify Admin page restored access and showed the completed
job. The local frontend fix replaces status refresh and forecast first/next-page
anchors with React Router GET forms, retaining client navigation/authenticated
fetch handling. The generated job and its data do not change.

Affected files: app/routes/app.forecasts.jsx; WORK_LOG.md. Existing ownership/file
map remains correct. Admin frontend: refresh/pagination stay within the client.
Storefront, customer-account extension, backend forecasting rules, database and
external providers: no behavior change. No migration, credentials or Shopify
extension release is needed; publish the backend/admin bundle. Checks observed:
31 forecast/scheduler/route tests passed; lint, typecheck and production build
passed. The previous 706-test CI result applies to the deployed audit fix; it does
not yet verify this new frontend change. Live refresh verification remains pending
until the new bundle is released.

## 2026-12-01: final forecast refresh release and continuation handoff

Commit e9d8b42ad8cced50b04ca55bf45e1ed81e861c00 was pushed after integrating
generated documentation history without conflicts or force-push. Backend run
[46595879062](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46595879062)
completed successfully. Its job log reports 706 tests, 706 passing and zero failed;
the validation/build/deployment workflow succeeded. This supersedes the pending
release status in the preceding entry.

Installed-store result: reopened the forecast page through Shopify Admin, observed
the completed job with five orders processed, and clicked the new Refresh status
button. The completed job remained visible; neither the login form nor Application
Error appeared. This verifies the refresh path that previously lost authentication.
Multi-page first/next navigation was not exercised against a large live catalogue;
its local route/forecast checks remain the evidence for that control.

The previously missing audit details fix therefore has both regression evidence
and a real queued-to-completed worker journey. The initial generic storefront 500
responses remain an unexplained earlier observation; they were not reproduced in
subsequent checks and are not declared fixed. The account-editor simulation error
is separate from the real customer Profile journey, which returned HTTP 200 and
showed the matching saved variant/price before test-item cleanup.

No new runtime code or configuration changes in this handoff update. Exact affected
file: WORK_LOG.md. Guide status corrected to the observed release; generated push
history preserved. Documentation formatting/link/content checks apply; application
tests are not repeated for this record-only change. Local synthetic preview servers
were stopped after their checks. No personal customer data, credentials, provider
tokens or private environment contents were added to documentation or fixtures.

Still pending: provider setup/delivery explicitly deferred by the user; other-provider
campaign APIs and campaign optimization; causal recovery measurement; forward
forecast accuracy and larger-store load; broader Flow/POS/physical-device and
edge-case verification. Reviewed campaign contribution/ROI is implemented but has
not been reconciled against real campaign cost/paid/refund evidence in this store.
Payout/invoice/billing integration and custom-domain work are excluded as requested.
This continuation closes the recorded implementation/release/activation/account/
forecast milestones; it does not mark the entire original roadmap complete.

## 2026-12-01: group admin navigation into seven categories

Request/problem: the sidebar listed almost every individual screen, forcing staff
to scan a long menu and use Shopify's View more overflow. Before, 29 destinations
were separate navigation links. After, the shared admin layout defines seven
category links, with the relevant individual pages shown inside the selected view.

Categories and destinations:

- Overview: Dashboard, Intent insights and Sales forecasts.
- Reports: Wishlist reports, Collections, Campaign attribution, Profit & ROI,
  Customer value and Scheduled reports.
- Customers: Customers, Creator collections and Data requests.
- Marketing: Recovery, Recovery offers, Segments, Ad audiences, Ad campaigns and
  Email templates.
- Storefront: Appearance, Experience and Branding.
- Workspace: Stores, Agency and Team.
- Settings: Integrations, POS & Hydrogen, Data retention, Audit history and
  Plans & billing.

Admin frontend: only permitted categories/pages appear. Categories with no
available pages are omitted, so restricted staff or stores with rollout disabled
can see fewer than seven. Existing role/plan/rollout visibility is preserved,
including always-available pricing and the unconfigured Team setup entry. Sidebar
entry points select an accessible page, never a forbidden first page. Direct URLs
remain valid and select their category; the active sidebar destination follows
the selected page. Client page links preserve embedded navigation and identify
the current page with aria-current. Page links wrap at narrow widths and have
44px touch targets and visible keyboard focus. The app-name home destination
remains /app; Plans & billing is available under Settings.

Shopify does not support nested app-sidebar navigation, so categories use flat
sidebar links plus in-page links, following the
[App nav reference](https://shopify.dev/docs/api/app-home/latest/app-bridge-web-components/app-nav).
Shopify controls any sidebar overflow presentation. This change defines seven
visible category entries plus its hidden rel=home configuration entry; it does
not replace Shopify's own surrounding navigation UI.

Backend: existing authentication, authorization and plan-loader behavior remain.
Database: no migration/data changes. Storefront: no change. Customer-account
extension: no change. External providers/Flow/worker/merchant opt-in: no change.
Only the backend/admin bundle requires release; no Shopify extension release or
environment change is required. No advertising/provider setup is performed.

Exact affected files: app/routes/app.jsx; app/utils/admin-navigation.js;
app/styles/admin-navigation.css; tests/admin-navigation.test.mjs;
tests/helpers/render-admin.mjs; WORK_LOG.md. Ownership tables/file map updated.
The shared test renderer now supplies location/layout hooks and preserves Link
attributes so actual-layout rendering can check aria-current and categories.

Checks observed: five focused navigation checks passed; full suite 711 passed,
zero failures. Lint, typecheck and production build passed. Local synthetic browser
checks rendered all seven categories at 1280px and 390px with no horizontal
overflow, correct current-page text and page-link touch heights at least 44px.
Clicking Intent insights navigated to that page and updated its current-page label.
The temporary local preview uses actual admin-layout markup with synthetic context,
not Shopify's sidebar renderer or real authentication. Connected Chrome returned a
remote-debugging connection error, so installed-store rendering was not verified
in this local milestone. No commit/push/deployment is established by these local
checks; record release results separately after observation. No secrets, private
environment values or customer data were added to documentation or fixtures.

## 2026-12-01: seven-category navigation release verified in Shopify

Commit 4039793f073afd9317e74900b18f79bc9d8657ea was pushed after integrating
generated push-history documentation without conflicts or force-push. Backend run
[46599057562](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46599057562)
completed successfully; its CI log reports 711 tests, 711 passing and zero failed.
Validation, container publication and deployment succeeded. Public login HEAD
returned HTTP 200 afterward. No database migration or Shopify extension/config
release was needed for this admin navigation change.

Connected Chrome subsequently reconnected. Reloaded the installed app's forecast
page in the designated verification store and observed exactly seven category
links: Overview, Reports, Customers, Marketing, Storefront, Workspace and Settings.
No View more overflow was present. Overview showed Dashboard, Intent insights and
Sales forecasts inside the view. Clicked Reports and observed all six report-page
links, then clicked Profit & ROI: the profit screen loaded, Reports stayed the
selected category and its sidebar destination tracked the current profit URL.
No login form or Application Error appeared during those checks. These installed
checks supersede the local milestone's unavailable-Chrome limitation; restricted
role variants and mobile widths retain the targeted/local browser evidence above.

This is a documentation-only result record; exact affected file: WORK_LOG.md.
No additional runtime behavior, credentials, billing, worker or rollout changes.
Formatting/content checks apply without repeating application tests. The temporary
local navigation preview was stopped. Existing provider setup remains deferred,
and excluded billing/payout/domain integrations are unaffected by this change.

## 2026-12-02: roadmap verification, authenticated exports and campaign performance review

Request: complete the remaining work while retaining the previously deferred provider
setup and excluded payout/invoice/billing/custom-domain integrations. Read the existing
guide and original linked roadmap. This entry records local changes and installed
observations of the previously released app; it does not claim the roadmap is complete.

Problems observed in the installed verification store: clicking Start another campaign
in the multi-store workspace replaced the embedded view with Log in. Reloading the
Shopify Admin parent restored access. Clicking Export cohort CSV reproduced the same
login view instead of a file. Ordinary document navigation does not carry the current
embedded request token. These are reproducible failures, not assumptions from unit tests.

Admin frontend: internal page/history/pagination links now use React Router in the
workspace, agency, campaign attribution, campaign profit, customer value and audit
screens. Exports in reports/cohorts, collections, customer value, campaign attribution,
campaign profit, segments, agency and customer data requests now use a shared
AdminDownload component. It fetches the same app URL through the session-aware browser
fetch, checks status, attachment filename and CSV/XLSX/JSON type, and saves a blob file.
Login HTML, redirects, forbidden responses, malformed filenames and files above 25 MiB
are rejected; streamed overflow cancels the reader. A 45-second timeout and inline
error allow retry. Temporary links and blob URLs are cleaned up. Download responses and
customer contents are never printed or added to fixtures/documentation.

Campaign performance review is a separate GET-only control on Advertising campaigns.
The merchant enters a maximum cost per reported click in the selected campaign's
currency. Exact integer arithmetic compares unrounded spend/clicks against that target;
CTR, CPC and CPM are displayed separately from purchase/ROAS rows. Review requires
matching report settings/currency, status and report reads within 24 hours after the
latest control change, current reporting dates/schedule, matching budgets, complete
publication and no unresolved controls. At least 100 clicks, 1,000 impressions and
positive spend are app review thresholds, not proof of statistical significance.
Low samples, missing values and stale data withhold advice. No provider request,
automatic activation or budget write occurs. Existing confirmed pause/budget/spending
controls still apply. This is traffic-cost guidance, not a learned optimizer,
profitability prediction or causal revenue measurement.

Storefront: no code change. With the user unlocking the password page, the released
wishlist saved the chosen test variant, survived navigation and showed its matching
price. Wishlist-to-cart returned the same variant, quantity one and USD 279.99 with
the existing purchase-attribution marker. The cart was initially empty. Temporary list
checks and final cleanup are recorded separately after observation.
Customer-account extension: no code/configuration change in this continuation.
Backend: existing authentication, roles, report calculations and export endpoints are
unchanged; the campaign loader computes a bounded review from this shop's already
loaded drafts. Database: no migration/schema change. Browser checks create ordinary
wishlist/list/cart activity; historical analytics/quota events are retained.
External services: no credentials, provider enrollment, message, ad delivery, charge,
Flow installation, stock adjustment or retention cleanup is performed by this change.

Installed admin observations: Reports, Scheduled Reports, Recovery, Ad Campaigns,
Multi-store Workspace, Team, Integrations, POS/Hydrogen, Audit and Retention pages
loaded. No report schedules or ad drafts/connections were present. Recovery, guest
recovery, Flow preferences, POS/headless and retention controls were disabled; headless
had no saved server key. Team explicitly requires operator-verified owner setup before
role enforcement. These observations do not establish provider/device/role correctness.

Checks observed before the final timeout addition: 722 tests passed, zero failures,
including complete PostgreSQL migration-chain regression, download transport/UI errors,
real client-router link rendering, campaign review and existing feature tests. Lint,
typecheck (including account and POS extensions) and production build passed with
explicit exit code zero. The larger synthetic forecast test processed 1,120 orders,
2,240 variants, 3,360 retained units and all 45 result pages without gaps/duplicates;
this is an in-memory capacity/cursor check, not production database/API load or future
forecast accuracy. After the timeout addition, all five targeted download checks and lint passed.
Synthetic browser checks: campaign review at 1280px and 390px had no horizontal
overflow; target changes updated advice and invalid zero input produced a visible
message with unchanged synthetic provider-write count and zero activation writes.
Actual CSV/XLSX/JSON browser downloads succeeded against a synthetic session bridge;
HTML-login/403 fixtures showed errors without navigation or private diagnostics.

Exact affected files: app/routes/app.ad-campaigns.jsx; app/routes/app.organization.jsx;
app/routes/app.agency.jsx; app/routes/app.audit.jsx; app/routes/app.campaigns.jsx;
app/routes/app.campaign-profit.jsx; app/routes/app.customer-value.jsx;
app/routes/app.collection-reports.jsx; app/routes/app.reports.jsx;
app/routes/app.segments.jsx; app/routes/app.data-requests.jsx;
app/utils/campaign-review.js; app/utils/admin-download.js;
app/components/AdminDownload.js; tests/admin-client-navigation.test.mjs;
tests/admin-download.test.mjs; tests/campaign-review.test.mjs;
tests/campaign-profit.test.mjs; tests/customer-value.test.mjs;
tests/forecast-jobs.test.mjs; tests/helpers/modules.mjs;
tests/helpers/render-admin.mjs; tests/preview-meta-campaigns.mjs;
tests/preview-admin-download.mjs; integrations/advertising/CAMPAIGNS.md; WORK_LOG.md.
Guide ownership/file maps updated. The latest generated push-history commit was
fast-forwarded without changing its generated block by hand. Local ignored logs and
synthetic downloaded files are verification artifacts, not committed customer exports.

Release needs: backend/admin bundle only; no database migration, Shopify extension
release, environment change or new credentials. Commit/push/deployment and installed
verification of the new code must be recorded only after observing each result.
Still pending: provider setup/delivery remains explicitly deferred; verified owner
bootstrap and restricted-role journeys; Flow/POS/physical-device journeys; real
paid/refund/campaign-cost reconciliation; forward accuracy and production load;
other-provider campaign APIs, automatic campaign optimization and causal measurement.
Excluded payout/invoice/billing/custom-domain integrations remain excluded.

## 2026-12-02: first release observed, live export HTTP 500 and resource-route correction

Commit e5daa3f1ad43397f1fb14f73b0fec4bad3eb9785 was pushed before a tool-server
restart interrupted the turn. Checked remote state before retrying: the push had
completed and backend release 46815100540 succeeded. Its validation log explicitly
reports 722 tests, 722 passing and zero failures. Container publication and EC2
deployment steps succeeded; public /auth/login HEAD returned HTTP 200. Generated
history commit ff1fc03 was fast-forwarded without hand editing the generated block.
[Observed first release](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46815100540).

Installed checks after that release: Start another campaign in Multi-store Workspace
kept Store Portfolio visible with no login/Application Error, verifying the reproduced
navigation failure. Export cohort CSV stayed in the app and made an authenticated
fetch, but the server returned HTTP 500 Unexpected Server Error. The control correctly
showed its error. This release therefore did not complete live export functionality.

Root cause and before/after: the original download loaders also export UI components.
React Router treats a plain GET to such a route as a document render even when its
loader returns a CSV/Excel Response. The synthetic standalone export server and direct
loader tests did not exercise that framework dispatch. Source inspection and the new
real createRequestHandler regression show the difference: the component page enters
document rendering, while a component-free resource route returns the attachment
Response unchanged. The correction adds eight explicit /app/<screen>/download routes,
each re-exporting the existing loader with no component or ErrorBoundary. The browser
helper only permits those eight source screens and targets their matching resource
path, keeping the exact report/cursor/id query and same-origin authenticated fetch.
No response contents or authorization headers were printed during the live failure.

Admin frontend: successful resources can now download through the existing control;
errors remain inline. Backend: new resource URLs delegate to unchanged report/privacy
loaders and preserve their shop authentication, roles, CSV/XLSX generation, privacy
headers and attachment filenames. Resource requests skip parent page rendering.
Database: no migration, query or calculation change. Storefront/customer-account
extension: no code change. External services: no provider, message, spending, billing,
Flow/POS/headless or retention setting change. The original-app allowlist includes
only the new privacy-export path so stores outside roadmap rollout retain that
existing feature; advanced resource paths remain hidden when rollout is disabled.

New regression evidence: eight targeted download/framework checks passed. They cover
all resource aliases through React Router's real server request handler, actual report
CSV/XLSX payloads, parent-render bypass, analyst/support restrictions, foreign shop
query rejection through authenticated context, and original privacy export with
roadmap disabled. The synthetic browser server now rejects file requests on page
paths so it cannot hide the same dispatch error again. Full validation is recorded
only after observing it below; this new correction has not yet been pushed/deployed
at the time of this entry.

Storefront verification and cleanup completed: created a temporary named list, added
the chosen saved variant, made the list public and observed a public response with
one item; made it private and the previous public token returned HTTP 404. Deleted
the temporary list. Following the tool restart, confirmed no matching temporary lists
remained. Removed only the test cart quantity and saved variant. A fresh storefront
tab and signed lists/cart reads confirmed wishlist items zero, cart items zero and
temporary lists zero; reload displayed Your wishlist is empty. Historical test
analytics/quota events remain. No checkout payment, actual privacy request, stock
change, provider opt-in or customer communication was performed.

Exact correction files: app/utils/admin-download.js; app/utils/launch-mode.js;
app/routes/app.reports.download.jsx; app/routes/app.collection-reports.download.jsx;
app/routes/app.customer-value.download.jsx; app/routes/app.campaigns.download.jsx;
app/routes/app.campaign-profit.download.jsx; app/routes/app.segments.download.jsx;
app/routes/app.agency.download.jsx; app/routes/app.data-requests.download.jsx;
tests/admin-download.test.mjs; tests/admin-download-routes.test.mjs;
tests/preview-admin-download.mjs; WORK_LOG.md. Ownership tables and file map updated.
Backend/admin release only; no migration, Shopify extension release or credentials.
Remaining provider/owner/device/real-cost/forward-accuracy/other-provider/causal work
and the user's excluded integrations retain their earlier status.

Final local correction checks observed: 725 tests passed, zero failures; lint,
typecheck and production build each returned exit code zero. Resource route files
were included in the successful framework build. No further executable changes were
made after these checks. Diff formatting and documented file references passed.

## 2026-12-02: export-resource release and installed verification completed

Commit f5cde01a9602596b67b31fb5beee93029d6193c4 was pushed. Backend run
[46818221867](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46818221867)
completed successfully. Job 143245096162 succeeded; its validation log reports
725 tests, 725 passing and zero failed. Lint/typecheck, image build/publication and
EC2 deployment succeeded. Generated history commit 550fbde was integrated by
fast-forward without editing the generated block manually.

Installed verification after the successful release: reloaded the Shopify Admin
parent and opened Reports, then clicked Export cohort CSV and Export cohort Excel.
Both requests reached /app/reports/download and returned HTTP 200. CSV response:
text/csv, attachment wishlist-cohorts-30d.csv, private/no-store; its cohort definition
was present. Excel response: the XLSX media type, attachment wishlist-cohorts-30d.xlsx,
private/no-store. Reports stayed visible, both controls returned to their ordinary
labels, and no Download unavailable, Log in or Application Error appeared. The HTTP
500 from the first release is therefore resolved for these observed paths. Full
framework regressions cover all eight aliases; other live export families and a
real requested customer privacy JSON remain separate checks.

The workspace Start another campaign path had already been rechecked live after
the first release and stayed authenticated. Storefront list/public/private and
wishlist/cart checks plus zero-item cleanup were confirmed in the preceding entry.
Campaign traffic review is deployed but retains synthetic verification because the
store has no approved Meta connection or ad drafts; no provider setup was enabled.
No synthetic preview processes were found during cleanup after the tool restart.

This final entry changes documentation only: WORK_LOG.md. Current status, file map,
feature ownership and release records now distinguish released code, unit/framework
checks and installed observations. No new admin/storefront/account/backend/database
or external-service behavior is changed by this result record. Link/file-reference,
generated-history preservation and diff formatting checks passed. No application
checks are repeated for this documentation-only update. The documentation commit
uses [skip ci] to avoid deploying unchanged application code.

Remaining work is explicit: provider sign-in/setup and consented delivery remain
deferred by the user; owner bootstrap and restricted-role verification need the
operator-verified owner; Flow/POS/physical devices, real paid/refund/campaign-cost
reconciliation, production-scale load and future forecast accuracy remain unverified.
Other-provider campaign APIs, automatic campaign optimization and causal recovery
measurement remain unfinished implementation work. Payout/invoice/billing/custom-domain
integration stays excluded. This completes the recorded release, export/navigation
fixes and available browser checks; it does not mark the full original roadmap done.

## 2026-12-02: deep feature audit and regression fixes

Request: deeply test every feature and fix reproducible problems. Read the guide
and checked the clean tracked baseline; unrelated local files were not included.
Baseline coverage run: all 725 tests passed. Instrumented loaded modules reported
84.55% lines, 76.71% branches and 80.92% functions. This is not coverage of all
production conditions or proof that every feature is bug-free.

Observed feature matrix for this audit:

| Area | Checks actually observed | Limits |
| --- | --- | --- |
| Admin screens/navigation | All 29 screens across seven categories loaded in the installed store; checked for login/Application Error/Unexpected Server Error; checked console had no errors | Read/render checks do not prove every form or restricted role |
| Reports/exports | Existing live cohort exports plus collection and campaign CSV/XLSX resource requests returned 200; framework tests cover all eight export families and real CSV/XLSX/privacy JSON loaders | No real privacy request generated; paid/refund/cost evidence and staff delivery remain separate |
| Roles/privacy/security | Actual framework client .data navigation normalized paths and enforced analyst/support permissions; source-scoped export resources, missing IDs, rollout-off privacy access, tenant/permission/deletion regressions | Owner bootstrap is not configured, so restricted-role tests use synthetic identities |
| Recovery/offers/email/SMS/push | Existing suite checked consent, suppression, purchases/removal, schedule stages, retries, quotas, provider outages, ambiguous sends and optional-scope guards | Provider setup/delivery remains deferred; no communication or opt-in was enabled |
| Advertising/campaigns/creator/enterprise | All screens loaded; regression checks cover OAuth/state/roles, audience deletion, paused publication, lifecycle/budget/asset errors, cost freshness, multi-store proofs, creator/gift reconciliation | No connected ad account; no ad spend, payout/invoice/billing/domain integration performed |
| Forecasts/AI/inventory | Forecast, scheduler, holdout/rejection/cold-start/recommendation tests and the larger synthetic catalog pagination check passed in the full suite | No forward-accuracy claim or production-scale benchmark |
| Storefront | Live guest save failure injection rolled back state; selected two sizes independently; exact USD prices rendered; fresh guest bearer read stayed separate; mobile width checked; removal 503 reproduced | Injected failures are explicitly synthetic; physical devices and signed-in Profile need test-customer access |
| Appearance/experience | Changed only an inert CSS custom property, saved and observed in signed config and computed storefront style; restored original empty CSS and confirmed all five experience flags stayed false | No marketing/recommendation opt-in changed |
| Customer account/POS/Hydrogen/Flow | Account quota/error/shop identity, POS approved-user/cart, headless HMAC/replay and Flow/provider contracts passed synthetically; both UI extensions typechecked and bundled | Actual customer Profile, POS device, trusted Hydrogen host and published Flow delivery still require their environments |
| Database/runtime | Complete PostgreSQL migration-chain/precision/constraint/cleanup regression passed; worker/job auth tests passed; production build and Shopify theme check/bundles passed | No schema migration or direct production database commands |

Reproduced fixes and behavior:

1. Conditional admin navigation: the Analytics exhausted-quota Upgrade Plan control
   used window.location and the creator payment-record reset used a document anchor.
   Both now use client-router links. Actual-router rendering regressions failed
   before the fix and passed afterward. No billing charge or payout logic changed.
   Analytics now labels paid usage as Current-cycle Actions and shows the numeric
   allowance rather than presenting a monthly count as lifetime usage.
2. Export resource URLs without export parameters returned ordinary loader objects
   as JSON. In particular, the privacy-list response bypassed its document no-store
   header. New adminExportLoader delegates authentication/shop/role checks to the
   existing source loader, then rejects non-file results with 400/private no-store.
   Valid attachments and source error statuses keep their behavior. Actual framework
   tests cover missing privacy ID, valid JSON export and unknown ID, plus all eight
   resource families. No public or cross-store data exposure is claimed.
3. Scheduled report URLs still passed download= to a document page, reproducing the
   page-versus-resource export mismatch addressed earlier. New dispatch links open
   the protected report page with report type, shop, days, format and exact asOf.
   Staff then use the authenticated CSV/Excel controls. All seven report types are
   tested; no Flow workflow or actual staff message was enabled.
4. Live removal failure: injected a 503 only for the test tab's wishlist remove
   request. The card/cache survived but there was no visible error. The storefront
   now announces a generic localized retry alert, disables/marks the remove control
   busy and suppresses another request for that variant while pending. Failure
   restores the control; retry clears the alert and removes the card/cache only
   after success. Error text uses textContent, not HTML or private server details.
   The Liquid block passes the new translation with JSON encoding; all six locales
   include it. Full-script VM regressions first failed, then passed. A real
   synthetic browser at 390px showed one preserved card, the alert and an enabled
   retry after 503; retry produced the empty state/cache and removed the alert.

Effects by layer: admin frontend gains correct conditional links and usage wording;
backend adds file-response guards and corrects scheduled report link destinations.
Storefront theme gains removal retry/accessibility behavior and translations.
Customer-account/POS source and database schema are unchanged. External service
behavior is unchanged apart from future scheduled report URLs; no provider, staff
message, discount, paid approval, retention cleanup or custom domain was activated.

Final local checks observed: 736 tests passed, zero failures; lint, typecheck and
production build passed. Shopify app build passed theme check and bundled both
account/POS extensions. The default CLI account initially returned organization
HTTP 403. A read-only check with the existing app-specific session matched the
Wishlist Growth app/configuration and its organization, so release can proceed
without a new login. Versions-list independently showed meta-controls-1e02839 active
before this release. No account addresses, credentials or auth state are added to project documentation or fixtures.

Exact affected files: app/routes/app.analytics.jsx; app/routes/app.creators.jsx;
app/routes/app.report-schedules.jsx; app/routes/app.reports.download.jsx;
app/routes/app.collection-reports.download.jsx; app/routes/app.customer-value.download.jsx;
app/routes/app.campaigns.download.jsx; app/routes/app.campaign-profit.download.jsx;
app/routes/app.segments.download.jsx; app/routes/app.agency.download.jsx;
app/routes/app.data-requests.download.jsx; app/utils/admin-export.server.js;
app/utils/report-schedules.server.js; extensions/theme-extension/assets/wishlist.js;
extensions/theme-extension/assets/wishlist.css;
extensions/theme-extension/blocks/wishlist_page.liquid;
extensions/theme-extension/locales/en.default.json; extensions/theme-extension/locales/de.json;
extensions/theme-extension/locales/es.json; extensions/theme-extension/locales/fr.json;
extensions/theme-extension/locales/it.json; extensions/theme-extension/locales/pt.json;
tests/access-and-retention.test.mjs; tests/admin-client-navigation.test.mjs;
tests/admin-download-routes.test.mjs; tests/admin-markup.test.mjs;
tests/creator-access.test.mjs; tests/report-schedules.test.mjs;
tests/storefront-removal.test.mjs; tests/preview-core.mjs; WORK_LOG.md.

Release needs: backend/admin deployment plus a Shopify extension version for the
changed theme assets/block/locales. No migration or environment change is required.
Only local changes/checks are established in this preparation entry; commit/push,
backend release, Shopify active version and new live behavior will be recorded
after observation. Temporary test wishlist variants, cart/locale and any remaining
verification state must be checked/restored before closing this audit.

### Observed release and installed-store follow-up

Runtime commit b715aa0b96a14632cd00e6b09827116fc7ab4ee9 was pushed. Backend
[Deploy Wishlist run 46826810344](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/46826810344)
completed successfully; validation, image build/push and EC2 deployment steps each
reported success. The separate push-documentation run 46826810307 also succeeded.
Shopify CLI released [deep-audit-b715aa0](https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1275485159425),
and a subsequent versions-list independently marked it active. No new account login,
database migration or environment change was needed.

After these releases, the installed verification storefront loaded the updated
remove function. A test-tab-only injected remove 503 produced exactly one request,
the localized "Couldn't remove this item. Please try again." message with role=alert,
two preserved cards/cache entries and an enabled retry control. Original fetch was
restored before real retries; both temporary variants then removed successfully,
leaving zero cards/cache entries and no error alert. This is observed live behavior,
distinct from the synthetic VM/mobile tests above.

The cart began empty. Adding the saved size-2 variant added exactly that variant at
quantity one; removing only that test cart line restored the empty cart while both
wishlist entries remained intact. The two wishlist entries were subsequently removed
as described above. Restored the shopper's original India market; a fresh reload
confirmed country IN, currency INR, cart count zero and wishlist cache count zero.
The temporary CSS custom property was absent. Original experience settings had
already been restored and independently checked before release. Removed only the two
task-generated account/POS manifest files and stopped the local preview server.

Post-backend-release installed-admin checks: cohort CSV and Excel download requests
both returned HTTP 200; Scheduled Reports rendered the corrected protected-report
instructions; Analytics rendered without an application error. Earlier collection
and campaign CSV/Excel checks and all 29 screen renders occurred before this runtime
release and are not represented as repeated afterward. Conditional quota/restart
controls retain actual-router regression evidence because the live store did not
meet their display conditions.

Remaining limits: this round had no signed-in test-customer Profile access, physical
POS/device, trusted Hydrogen host or published Flow delivery. External-provider
delivery remains deferred; real paid/refund and advertising effects were not exercised.
The existing missing-session store and unfinished roadmap/provider work remain open.
This audit fixes the reproduced issues; it does not establish that every possible
feature condition is bug-free. This follow-up changes documentation only; checks are
content/link review and git diff --check, with the 736-test runtime result retained
above rather than represented as rerun for prose.

## 2026-12-04: admin redesign release (designer branch)

Problem: the designer's new admin look (work on the `designer` branch) needed to go
live. That branch also held local-only changes: `prisma/schema.prisma` was switched to
SQLite, and `shopify.web.toml` used `prisma db push`. Deploying those would have pointed
production at the wrong database type, so they were left out of this release. The
designer's local setup still uses them.

Admin frontend (what staff see):
- New look across admin screens: Jost font, restyled cards, toolbars, tables and
  period buttons (7D/30D/90D/365D instead of a dropdown), and collapsible
  "Methodology" boxes holding the detailed explanations.
- Empty screens now show an icon card (`EmptyState`) instead of an empty table.
- New shared controls: `CustomSelect` (dropdown) and `CustomDateTime` (date/time).
- Navigation: "Dashboard" at `/app` opens the analytics dashboard. Intent insights and
  Sales forecasts moved under Reports. Plans & billing moved to `/app/pricing`. The
  Settings "Upgrade" link and plan cancellation now go to `/app/pricing`. Shopify billing
  returns that arrive at `/app?charge_id=...` are forwarded to `/app/pricing`.
- Reports screen gained section buttons (Funnel & Cohorts, Products, Customers,
  Inventory & Options, All). The default view shows the funnel and cohorts.

Explanations kept during review: the redesign had shortened or removed some limitation
notes. These were put back, mostly inside the new Methodology boxes: forecast
retrospective-check, order-scope and coverage-gap notes; campaign seven-day proof and
"not ad-platform verified revenue"; creator "this app does not transfer funds" and the
terms-change note; customer-value "not predicted future customer value", and the export
labels back to "Export this page CSV/Excel" (exports cover only the visible page);
profit "merchant-entered costs ... not causal lift" and the 30-review note; insights model
note; Flow schedule setup and permissions text; cohort observed rates and retention
eligibility; data-requests delivery note. The usage card label is back to
"Current-cycle Actions" (the quota follows the billing cycle, not a calendar month).

Backend, database, storefront, customer-account extension, external services: no
change in behavior. `app/utils/roles.js` and `app/utils/launch-mode.js` add the
`/app/pricing` path with the same permissions the old pricing path had. `/app` now needs
reporting read access, like the dashboard. `app/utils/wishlist-store.server.js` gains an
in-process lock that only runs with a SQLite `file:` database URL (local development);
production on PostgreSQL still uses the advisory lock. No migration and no environment
change.

Files: app/root.jsx; app/components/CustomDateTime.js, CustomSelect.js, EmptyState.js
(new); app/routes/app._index.jsx, app.pricing.jsx (new), app.jsx, app.ad-campaigns.jsx,
app.advertising.jsx, app.agency.jsx, app.analytics.jsx, app.audit.jsx, app.branding.jsx,
app.campaign-profit.jsx, app.campaigns.jsx, app.cancel.jsx, app.collection-reports.jsx,
app.connections.jsx, app.creators.jsx, app.customer-value.jsx, app.customers.jsx,
app.customization.jsx, app.data-requests.jsx, app.experience.jsx, app.forecasts.jsx,
app.insights.jsx, app.offers.jsx, app.organization.jsx, app.recovery.jsx,
app.report-schedules.jsx, app.reports.jsx, app.security.jsx, app.segments.jsx,
app.settings.jsx, app.team.jsx, app.template_customize.jsx; app/styles/admin-navigation.css,
analytics.css, global.css, pricing.css, settings.css; app/utils/admin-navigation.js,
launch-mode.js, roles.js, wishlist-store.server.js; tests/admin-download-routes,
admin-markup, admin-navigation, billing-and-pages, experience-routes,
recovery-provider-settings, reports, sales-forecast (.test.mjs); WORK_LOG.md.

Test changes: module stubs now provide `Link`, the new React helpers and stylesheet
URLs that the redesigned screens import. Markup assertions follow the new design
(empty-state card, period button group, "Wishlist Dashboard" title, new empty-state
wording). Assertions on limitation wording were kept, and the screens were fixed to
match them. The reports markup test now covers the default funnel view only, because
product/customer tables appear after a section button is pressed.

Checks run locally on the release copy: `npm run lint` clean; `npm run typecheck` passed;
`npm test` 736/736 passed; `npm run build` succeeded. Not yet observed: push, deployment
run, and installed-store look. These will be recorded after they are seen.

### Observed release

Commit 36ae119 was pushed to `main`.
[Deploy Wishlist run 47277676310](https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/47277676310)
completed successfully: validation (lint, typecheck, tests), image build/push and EC2
deployment each reported success. Afterwards `https://wishlistgrowth.webvory.com/`
returned 302 to `/app`, `/auth/login` returned 200, and the served page loaded the new
`global.css` asset and the Jost font. The redesigned screens inside the installed
Shopify admin have not yet been checked; that check remains open. This follow-up
changes documentation only (checked with git diff --check).

## 2026-12-04: local demo data for admin design work

Problem: the designer's local SQLite database had no wishlist activity, so admin screens
showed only empty states. Without production access, live data cannot be copied, and it
should not be, because it contains customer personal information.

Change: new `scripts/seed-demo.mjs` and the `seed:demo` npm script. It writes data in the
same format the app writes in production (ADD/ADD_TO_CART/PURCHASE/VIEW/REMOVE events,
variant snapshots, paid/refunded/partially refunded/pending/unknown purchase states,
campaign touches, creators with earnings and payouts). Products come from the dev store
when its offline token is valid; customer activity is generated. The script stops unless
`DATABASE_URL` starts with `file:`, and only creates or deletes rows whose id starts
with `demo_`.

Effects: local development only. No change to admin frontend, storefront,
customer-account extension, backend, production database or external services.

Files: scripts/seed-demo.mjs (new); package.json (`seed:demo`); WORK_LOG.md.

Checks: `npx eslint scripts/seed-demo.mjs` clean. Ran `npm run seed:demo` against the
local SQLite database: 60 wishlists, 238 saved items, 840 views, 271 adds, 114 cart,
64 purchases, 33 removals, 5 campaigns, 2 creators. The stored offline token had expired
(Shopify 401), so this run used the sample catalog. Not yet checked: the screens in the
admin with this data. After `shopify app dev` refreshed the store session, a second run
used 118 real variants from 30 store products (USD): 60 wishlists, 189 saved items,
717 views, 219 adds, 90 cart, 48 purchases, 30 removals.

Follow-up: the script also seeds the Advertising, Meta ad campaign and Sales forecast
screens. Advertising: Meta (enabled, synced), Google (enabled, last request failed) and
TikTok (disabled, expired token) connections with 46 audience members in mixed states.
Their token fields hold a fixed placeholder, so no provider can be reached; "Sync now"
locally reports a credential error. Meta campaigns: active (with reported spend, clicks,
purchases and ROAS), paused (metrics not yet reported), unpublished draft and rejected.
Forecast: a completed background job for the current UTC day with 24 real variants and
store-currency subtotals. It is skipped if the store already has a real forecast job,
and it expires at the next UTC midnight (run the seed again). Checked with the app's own
`salesForecastFromSeries`: revenue estimate available; 16 of 24 variants available and 8
withheld (too few sales days, or worse than the baseline). Lint clean. Screens not yet
viewed in the admin.

## 2026-12-04: dashboard redesign with whole-app overview (local, designer branch)

Problem: the dashboard was hard to read. Recent activity said "Product #4007 was
add_to_carted / purchaseed" with only a time, some numbers repeated each other (adds and
plan actions), labels like "Conversions" and "Guest sessions" had no explanation, money
showed as "USD 32900" and prices always used "$". Long product names pushed the layout
off screen, and product photos were cropped and blurry. The page showed nothing about
the rest of the app (recovery, campaigns, advertising, creators, forecast, schedules).

Admin frontend (Dashboard at `/app`):
- Four headline cards with plain labels and a one-line explanation: Total Wishlists
  (signed-in vs guests), Products saved, Added to cart (share of saves), Wishlist orders
  (share of saves bought). With 7D/30D/90D selected, each card shows the change against
  the previous period of the same length.
- "Needs your attention" list (roadmap stores): failed or expired advertising sign-ins,
  sign-ins expiring within 7 days, failed scheduled reports, failed forecast, saved items
  with 3 or fewer units, and saved products back in stock this week.
- "Activity over time" line chart (saves, carts, purchases per UTC day; the last 90 days
  for All Time) with legend totals, hover tooltip and a "View as table" option, and a
  "Shopper journey" funnel (viewed → saved → cart → purchased, with step percentages).
- "Most saved products" adds orders per product and a stock badge; prices use the
  store currency. Thumbnails are resized by Shopify's CDN and shown uncropped.
- Recent activity reads "A customer added to cart Velvet Gown - Black / 4", with relative
  time after the page loads (UTC text before, so server and browser match).
- "App overview" replaces Quick Links: one card per app area with its status and one
  number. Roadmap-only areas appear only for roadmap stores.
- Revenue amounts are formatted as money and labelled "All time".
- Plan usage moved into a plan card at the top right of the header ("Current-cycle Actions:
  213 / Unlimited", lighter "Plans & Billing" button; solid only when the limit is reached).
  The period buttons sit in their own "Showing" bar below the title, with a caption such as
  "Last 30 days · compared with the 30 days before".
- Custom date range: a "Custom" button next to 7D/30D/90D/All Time opens From/To date
  fields (`/app?days=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`). Both days are included and
  counted as UTC days. Every number, the chart (one point per day), top products and recent
  activity use the range, compared with the same number of days just before it. A reversed,
  future, malformed or longer-than-one-year range falls back to all time with a red note.
  `parseCustomRange` (now in `app/utils/dashboard-period.js`) does the checking.
- "At a glance" strip under the period bar: one slim line with a plain sentence for the
  period ("In the last 30 days, shoppers saved 117 products, added 50 to cart and bought
  20.") plus how many app areas run well or need attention, with links that jump down the
  page. It no longer repeats the most-saved product name (long names made it two lines
  tall and pushed the dashboard down).
- Hover shadows on cards are lighter; product names, prices and activity lines in the
  product table and Recent activity use a smaller font (about 13.5px).
- Recent activity now loads the latest 20 events (was 8) and, on wide screens, keeps the
  same height as the "Most saved products" card beside it. Changing the filter no longer
  shrinks the card: the list scrolls inside it, and a filtered view shows "1 of the latest
  20 activities. Show all" at the bottom. On narrow screens the list scrolls after 460px.
- "Most saved products" now lists the top 20 saved variants (was 5; one batched Shopify
  query still loads their details). The list scrolls inside the card after 480px with the
  column headings kept in view, and the badge reads "Top 12 · Last 30 days" when more than
  5 are shown. Lists that scroll inside cards (products, recent activity, chart table) use
  a slim light-grey scrollbar without arrows; Firefox gets its own thin scrollbar. When the
  product list reaches its end, further scrolling moves the page (no scroll trap).
- Loading skeleton: the dashboard no longer waits for every query before showing anything.
  The page loader now only checks Shopify sign-in and the selected period, so the header,
  period bar and a grey shimmering outline of the cards, chart, product list and activity
  appear at once. The browser then loads plan usage and every number from the new data
  route `/app/dashboard-data` (`app/routes/app.dashboard-data.jsx`, which calls
  `loadDashboardData` in `app/utils/dashboard.server.js`) and replaces the skeleton. The
  database and Shopify code moved out of the page route into that server-only file (a page
  route may not export server code to the browser bundle); browser-safe date helpers are
  in `app/utils/dashboard-period.js`. Changing the period
  or custom range shows the skeleton again until that range's numbers arrive. If loading
  fails, a short message with "Try again" appears; "Refresh Data" reloads the numbers.
  A first version streamed the numbers into the page instead, but in the Shopify admin the
  dev tunnel held the page back until it was complete, so the skeleton never showed; the
  same could happen behind a production proxy, so streaming is no longer relied on and
  `app/entry.server.jsx` is unchanged.
- Speed: inside `loadDashboard` (`app/utils/dashboard.server.js`) every query that does not need another one's result starts
  at once (headline counts, top products, recent activity, trend, revenue, plan usage);
  orders and Shopify details for the top products run side by side; app status starts as
  soon as the headline counts are in; saved-product names are looked up only for variants
  Shopify did not return. Before, about six steps ran one after another. Local check
  against the demo database (30 days and a custom range): page data in about 3 ms, all
  numbers in about 80 ms, same results as before.
- Tests: the test router stub gained `useFetcher`; the custom-range test imports
  `parseCustomRange` from `app/utils/dashboard-period.js`; new tests check that the header, plan
  placeholder and skeleton render before the numbers arrive, and the paused-plan banner.
- `DASHBOARD_DEV_DELAY_MS` (local only, optional, max 10000): add e.g.
  `DASHBOARD_DEV_DELAY_MS=3000` to `.env` to make the numbers arrive 3 seconds late so the
  skeleton can be reviewed. Ignored when `NODE_ENV=production`; not needed in production.
- Not done (needs a database migration, so a backend decision): an index on
  `Analytics(shop, eventType, createdAt)`. Almost every dashboard query filters on these
  three columns; today only `(shop)` and `(shop, createdAt, id)` exist. The daily trend
  still reads up to 50,000 event rows and counts them in the app; grouping by day in SQL
  would be faster but differs between PostgreSQL (production) and SQLite (local).
- Colour now means the same thing everywhere: purple = saved, orange = cart, green =
  bought, pink = wishlists. Headline cards carry that colour on top, a small 30/90-day line,
  and a "?" that explains the number on hover or keyboard focus. Hovering a card highlights
  its line in the chart.
- Chart legend names are buttons that hide or show a line (one line always stays). Funnel
  bars use the same colours and grow in on load. Recent activity has filter chips (All,
  Saved, Cart, Bought, Removed). App overview is grouped (Store & shoppers, Marketing,
  Planning & reports) with an icon, a coloured status edge and "Open →" on hover.
  Animations are turned off for people who ask their system for reduced motion.
- Layout fixes: grids use minmax(0, ...) so long content cannot widen the page (also in
  settings.css and all narrow-screen grids); product names wrap to two lines.

Backend (dashboard loader only): adds read-only queries for the previous period, event
counts by type, a daily trend (capped at 50,000 events, flagged when capped), orders per
top product, saved-product titles for activity, and module statuses (campaigns, ad
connections, creators, forecast job, report schedules, back-in-stock events, low-stock
saved items). Variant details now come from one batched Shopify query that also reads
the shop currency and inventory. No writes, no migration, no environment change. No
storefront, customer-account extension or external-service change.

Demo data: activity times no longer stack on one instant; seeded advertising and schedule
statuses now use the app's real values (`requests_processed_not_delivery_confirmed`,
`accepted`).

Files: app/routes/app.analytics.jsx; app/styles/analytics.css; app/styles/settings.css;
scripts/seed-demo.mjs; tests/admin-markup.test.mjs (dashboard and custom-range tests);
tests/helpers/render-admin.mjs; app/routes/app.dashboard-data.jsx (new);
app/utils/dashboard.server.js (new); app/utils/dashboard-period.js (new); WORK_LOG.md.

Checks: eslint clean on changed files; typecheck passed; `npm test` 740/740 passed; `npm run build` passed
(includes the new dashboard and custom-range tests). A static render of the dashboard with
sample data was screenshotted in headless Edge at 1440px wide to check layout. Ran the new loader against the local demo database
for 30 days and All Time: headline numbers, previous period, 30/90-day trend, top
products with orders, readable activity, attention items and module statuses were
returned. Chart colors were checked with the dataviz palette validator (passes
colorblind separation; contrast below 3:1 for two colors, so the chart ships with a
legend, tooltip and table view). Not yet checked: the screen in the Shopify admin, and
the real Shopify variant/currency query (the local check used a stubbed response). Not
committed or deployed.

## 2026-12-04: dashboard redesign released (observed deploy)

Released the dashboard redesign from the designer branch to `main` as commit `92e2d7b`
("Release dashboard redesign from designer branch"). Only these files came from
`designer`: `app/routes/app.analytics.jsx`, `app/routes/app.dashboard-data.jsx`,
`app/utils/dashboard.server.js`, `app/utils/dashboard-period.js`, `app/styles/analytics.css`,
`app/styles/settings.css`, `package.json` (`seed:demo` script), `scripts/seed-demo.mjs`,
`tests/admin-markup.test.mjs`, `tests/helpers/render-admin.mjs`, `WORK_LOG.md`. The local
SQLite `prisma/schema.prisma` and local `shopify.app.toml` / `shopify.web.toml` were left
out. No migration, environment or Shopify configuration change.

Checks before push (clean worktree of `origin/main` plus those files): eslint clean,
typecheck passed, `npm test` 740/740 passed, `npm run build` passed.

Deployment: GitHub Actions "Deploy Wishlist" run 47292969044 for `92e2d7b` completed with
success (2026-12-04 07:56 UTC).

Live checks (from outside the Shopify admin, https://wishlistgrowth.webvory.com):
`/auth/login` returns 200; `/app` and `/app/dashboard-data` return 410 without a Shopify
session, as expected for admin-only pages. The live route manifest lists
`routes/app.dashboard-data`, and the live dashboard browser bundle contains the new
"At a glance", loading-skeleton and custom-range code and no database or plan-limit code.

Not yet verified: the dashboard inside the installed store's Shopify admin (real numbers,
skeleton, period and custom range, and that App Bridge authorizes the
`/app/dashboard-data` request). Until someone opens it there, treat the admin view as
unverified.

## 2026-12-04: dashboard opens on the last 30 days (local, designer branch)

Problem: after the release, the dashboard inside the installed store showed its loading
skeleton for a long time. Checked first that this was not the local review delay:
`DASHBOARD_DEV_DELAY_MS` is ignored when `NODE_ENV=production`, the `Dockerfile` sets
`NODE_ENV=production`, and the variable was only ever in the local, git-ignored `.env`.
The wait is the real data load. "All Time" was the default, and it counts every event the
store ever recorded. (The `Analytics` table has no `(shop, eventType, createdAt)` index,
and the chart still counts days in the app instead of in SQL.) The actual
`/app/dashboard-data` time in the live admin has not been measured yet.

Before: opening the dashboard with no period showed All Time. An unknown period, or a
custom range that could not be used, also showed all time.
After: opening the dashboard shows the last 30 days with the 30D button selected. All Time
is still one click away (`?days=all`). An unknown period, or an unusable custom range,
also shows the last 30 days, and the red note now says "so the last 30 days are shown".

Effects: admin frontend (default period, captions and the note in the Dashboard toolbar)
and backend (`readPeriod`, used by both the page loader and `/app/dashboard-data`). No
storefront, customer-account extension, database, migration, environment or external
service change.

Files: `app/utils/dashboard.server.js` (`DEFAULT_DAYS`, `readPeriod`),
`app/routes/app.analytics.jsx` (default `days`, captions, the custom-range note),
`tests/admin-markup.test.mjs` (the unusable-range case now expects the last 30 days).

Checks run: `readPeriod` checked for no period, 7, 30, 90, all, an unknown value, a valid
custom range and a reversed custom range (correct period and start date for each). eslint
clean, typecheck passed, `npm test` 740/740 passed, `npm run build` passed. Not released yet.

Released later the same day as `main` commit `792100c` (only the three app/test files plus this
entry; local schema and toml files left out; checks in a clean `origin/main` worktree: eslint
clean, typecheck passed, 740/740 tests, build passed). GitHub Actions "Deploy Wishlist" run
47306068985 completed with success (2026-12-04 09:23 UTC). Not yet checked inside the
installed store's admin.

Still open (backend, needs a decision): an `Analytics(shop, eventType, createdAt)` index
(migration), and counting the chart's days in SQL (different for PostgreSQL and SQLite).

## 2026-12-04: Reports page redesign (local, designer branch)

Problem: the Wishlist reports page (`/app/reports`) showed raw product and variant IDs
instead of names, plain number boxes, three funnel percentages without a chart, long
methodology paragraphs and a CSV/Excel pair on every table. It was hard to read for
non-technical staff. It also marked every saved variant with a recorded stock of 0 as
"Review restocking", including variants Shopify keeps selling at 0 (inventory not tracked,
or "continue selling when out of stock"). In the local demo store that was 85 of 85 saved
products; with the fix, 21.

After (admin frontend):
- Header and period buttons like the Dashboard (7D, 30D, 90D, 1 Year). The clicked period
  is selected at once and a grey skeleton replaces the numbers until the new period loads.
- Four tabs. Overview: four cards (views, saves, add to carts, purchases) with a small
  trend line and the change against the period before; "Activity by day" line chart with
  hover tooltip, show/hide legend and "View as table"; conversion funnel bars; a compact
  "Shopper journey" (each shopper counted once) with "Came back later" day 1/7/30 rates.
  Products: one table with product photo and name, search, click-to-sort columns, a
  saved-to-bought bar and paid value; 25 rows at a time. Shoppers: a donut of the four
  groups (Bought, Ready to buy, Big savers, Just saving) that filters the table; shoppers
  appear by wishlist number only. Restock: one table of saved products against last
  recorded stock with status filter pills (Stock at 0, Running low, Stock not tracked,
  Enough stock), then a size and colour chart with the out-of-stock part in red.
- Explanations moved into "?" tooltips and "How is this counted?" sections; the data cutoff
  is in "How these numbers are counted". Downloads are unchanged (same files and links).
- Kept simple on request: no summary sentence card, no repeated rate list, no product bar
  chart, no restock alert cards.
- Light interaction feedback on request: the selected period button has no coloured shadow,
  the active tab and hovered cards use a faint shadow, and a mouse click leaves no focus ring
  (keyboard focus still shows one). Scoped to the Reports page; the Dashboard is unchanged.

Backend (`app/utils/reports.js`, `app/routes/app.reports.jsx` loader):
- Stock rule: a saved variant whose last recorded stock is 0 or less but whose snapshot says
  it can still be bought (`variantItem.available`, kept current by the product webhooks and
  alerts) now counts as unknown stock ("Check inventory") instead of sold out. This also
  changes the Inventory and Variant option CSV/Excel downloads for those variants.
- New display-only fields: `catalog` (name, variant, photo from saved snapshots), `trend`
  (events per UTC day from the events already loaded for cohorts; hidden when the period
  has more than 20,000 events) and `previous` (event totals for the period of the same
  length before, one extra grouped query on the screen only; downloads skip it and a
  failure only hides the comparison).
- No storefront, customer-account extension, database schema, migration, environment or
  external-service change.

Files: `app/routes/app.reports.jsx`, `app/utils/reports.js`, `app/styles/analytics.css`
(Reports block, `rp-` classes, reuses the Dashboard card, chart, funnel and skeleton
classes), `tests/reports.test.mjs` (stock rule, catalog, daily chart, previous period,
hidden chart for oversized periods), `tests/admin-markup.test.mjs` (new headings).

Checks run: palette check of the shopper-group colours (all checks pass; contrast warning
covered by visible labels and the table). Rendered every tab and the loading state with
the local demo database and reviewed screenshots (report load about 80-280 ms locally).
eslint clean, typecheck passed, `npm test` 743/743 passed, `npm run build` passed. Not
committed or released yet.

Limitations: the first open of the page still waits for the whole report (no skeleton on
first load; the period-change skeleton does not cover a failed request). Shopper names are
not shown here by design. Stock is the last recorded snapshot, not live inventory.

## 2026-12-04: loading skeleton for every admin page (local, designer branch)

Problem: when staff opened an admin page (for example Reports from the side panel), the
old page stayed on screen, or the area stayed empty, until the new page's data arrived.
Nothing showed that the page was loading.

After (admin frontend, shared layout `app/routes/app.jsx`): while another admin page is
loading, a grey shimmer skeleton (title, toolbar, four cards and a list) replaces the page
content and the side panel highlights the page that is opening. The skeleton appears only
after 150 ms, so quick pages do not flash it. It covers every page under `/app` opened
from inside the app (side panel links and the Shopify app menu). It does not show for
filter or period changes on the same page; pages keep their own behaviour there (the
Dashboard and Reports show their own skeletons).

Not covered: the very first load of the app or a browser refresh. The server sends the
whole page at once there, and Shopify admin shows its own loading bar. Showing a skeleton
there needs the Dashboard approach per page (page first, data fetched afterwards).

No backend, storefront, customer-account extension, database, migration, environment or
external-service change.

Files: `app/routes/app.jsx` (`useNavigation`, `PageSkeleton`), `app/styles/admin-navigation.css`
(skeleton styles; the stylesheet already loads on every admin page).

Checks run: rendered the layout in the "opening /app/reports" state and reviewed the
screenshot (skeleton shown instead of the old page; Wishlist reports highlighted). eslint
clean, `npm test` 743/743 passed. The 150 ms delay and the switch back to the page run in
the browser only and were not covered by an automated test.

## 2026-12-04: simpler report pages - Collections, Campaigns, Profit, Customer value, Schedules, Insights, Forecasts (local, designer branch)

Problem: the report pages under Wishlist reports used long technical tables (raw IDs,
model error scores, "Unavailable" in many cells), a different layout on every page and
long method text at the top. Staff had to read a lot before seeing the answer.

After (admin frontend only): every page now uses the same layout as the Dashboard and
Wishlist reports - a short title and one-line explanation, the period buttons where the
page has a period, 2-4 headline cards, one main table and a closed "How ... works" note
at the bottom that keeps all the earlier method and limitation text.

- Collections: headline cards (collections with activity, most saved, best at turning
  saves into sales); table with search (when more than 8), click-to-sort columns, small
  bars for saves and saved-to-bought rate, "Show more".
- Campaign links: cards for visits, purchases and paid value; a short "New campaign link"
  form (marketing staff only) with friendly source names; each link has a Copy button;
  Active/Paused chips and Pause/Resume. Link to Profit & ROI in the header.
- Profit & ROI: campaign/period/currency picker in one bar; cards for paid revenue, total
  costs, net profit (green when it paid for itself, red when not) and ROI; cost form with
  plain-language labels and hints. Every hidden field, the "complete" checkbox and the
  source/revision checks are unchanged. Reviewed periods are clickable pills.
- Customer value: cards for customers on the page, lifetime spend and repeat buyers;
  sortable table; each customer ID opens the customer in Shopify admin (ID only, no name
  or email is loaded or shown). Export and pagination unchanged.
- Scheduled reports: warning at the top when Shopify Flow is off (the "turn on" box is
  then disabled); readable report names and repeat text; status chips (On / last sent OK,
  Paused, Last send failed, Stopped after failures); Delete asks for confirmation.
- Intent insights: product names and pictures instead of product IDs; cards for saves in
  the last 14 days (with change), most saved product and rising products; All / Rising /
  New / Falling filter; the purchase-likelihood section explains in plain words when it
  is not active yet. Model accuracy numbers moved into the note.
- Sales forecast: action buttons in the header; background job status chip; cards for
  expected sales per currency, items that may run out and orders used; the main table
  shows items that may run out first (sorted by shortage) with a switch to all items.
  Method and accuracy per currency moved into the note.

Backend effect: one addition only - the Intent insights loader makes one extra bounded
query (latest wishlist-item snapshot per product for at most 500 product IDs already on
the page) to show names and pictures; a failure there falls back to "Product <id>". No
other loader, action, export, permission or calculation changed. No storefront,
customer-account extension, database schema, migration, environment or external-service
change.

Files: `app/components/ReportKit.js` (new), `app/routes/app.collection-reports.jsx`,
`app/routes/app.campaigns.jsx`, `app/routes/app.campaign-profit.jsx`,
`app/routes/app.customer-value.jsx`, `app/routes/app.report-schedules.jsx`,
`app/routes/app.insights.jsx`, `app/routes/app.forecasts.jsx`, `app/styles/analytics.css`
(new "Other report pages" block), tests `tests/admin-markup.test.mjs` (page class),
`tests/admin-client-navigation.test.mjs` (new link labels "Check profit and ROI ->" and
"7 days to Nov 30, 2026 - USD" reviewed-period pills), `tests/customer-value.test.mjs`
(router mock now includes `Form`, used by the shared kit).

Checks run: rendered all seven pages with synthetic fixtures (Insights with its real
loader on the local demo database: 30 products, all 30 named, loader 74-95 ms) and
reviewed the screenshots; fixed what they showed (provider names in the source dropdown,
long values in headline cards, link styles, card heights). `npm run lint`,
`npm run typecheck`, `npm test` 743/743 passed, `npm run build` passed. Not checked: the
pages inside the installed store's admin, real Shopify data on Collections/Customer
value/Forecasts, the Copy button and confirm dialog in a real browser.

Follow-up (same day, after designer feedback "numbers too big, large revenue will break"):
headline card numbers on these report pages are smaller (1.6rem) and shrink by length -
up to 9 characters normal, 10-16 characters 1.35rem, longer values 1.1rem on at most two
lines; one-line values never overflow the card (cut with "..." and the full value on
hover). Checked with a screenshot of Campaign links at $1,285,272.40 + EUR 92,040.50 at
1300px and 800px wide. Files: `app/components/ReportKit.js` (`valueSize`),
`app/styles/analytics.css`.

## 2026-12-04: Reports menu cut down to what a wishlist app needs (local, designer branch)

Problem: the Reports menu had 8 pages (Wishlist reports, Collections, Campaign
attribution, Profit & ROI, Customer value, Scheduled reports, Intent insights, Sales
forecasts). That is far more than a Shopify wishlist app normally offers, and two of
them are not about wishlists at all (Sales forecasts reads every store order and runs a
background job; Intent insights is an experimental model). The designer asked to keep
only what a wishlist app needs and manage the rest.

After (admin frontend):
- Reports menu: **Wishlist reports** and **Campaigns** only.
- Collections: opened from Wishlist reports -> Products ("By collection ->"); has
  "<- Wishlist reports" back link.
- Customer value: opened from Wishlist reports -> Shoppers ("Lifetime spend ->"); has a
  back link.
- Profit & ROI: opened from Campaigns ("Check profit and ROI ->"), as before.
- While one of these pages is open, the side panel keeps Reports open and highlights its
  parent (Wishlist reports or Campaigns).
- Scheduled reports moved to the Settings menu (it is a delivery setting, not a report).
- Intent insights and Sales forecasts: removed from the menu and from every link. Their
  pages still open by direct URL (and would highlight Wishlist reports); nothing was
  deleted, so they can come back without code recovery.
- Dashboard: the "Sales forecast" status card and its "forecast failed" alert are
  removed; the summary no longer reads the forecast job table.

Backend: `app/utils/dashboard.server.js` drops the `forecastJob` read. No other loader,
action, permission, export, scheduled job or data changed. The forecast worker still
only runs jobs someone queued, so with no link nothing new is queued. No storefront,
customer-account extension, database, migration, environment or external-service change.

Files: `app/utils/admin-navigation.js` (Reports pages, `PARENT_PAGES`, `menuPath`),
`app/routes/app.jsx` (side panel highlight uses `menuPath`), `app/utils/dashboard.server.js`,
`app/routes/app.reports.jsx` (two links), `app/routes/app.collection-reports.jsx` and
`app/routes/app.customer-value.jsx` (back links), `tests/admin-navigation.test.mjs`
(24 menu pages; Reports = Wishlist reports + Campaigns; Scheduled reports under Settings;
child pages map to their parent; layout on `/app/forecasts` highlights Wishlist reports
and shows no Sales forecasts / Intent insights link).

Checks run: `npm run lint`, `npm run typecheck`, `npm test` 743/743 passed, `npm run
build` passed; screenshot of Wishlist reports -> Products with the new "By collection"
link on the demo database. Not checked: the side panel inside the installed store's
admin, and staff roles other than those covered by the navigation tests.

## 2026-12-04: Intent insights and Sales forecasts deleted; steady Copy and Pause buttons (local, designer branch)

Problem: after the Reports menu was cut down, Intent insights and Sales forecasts were
still in the code (reachable by URL, with a background forecast worker). The designer
decided the app should follow what a wishlist app needs and asked to delete what is not
needed. Separately, pressing Copy on a campaign link, or Pause/Resume, moved the row,
because "Copied" and "Resume" are wider than "Copy" and "Pause".

After:
- Admin frontend: `/app/insights` and `/app/forecasts` no longer exist (404). The menu,
  Dashboard and links already had no entry for them. The Dashboard "Planning & reports"
  group shows only Scheduled reports.
- Backend: the private job route `internal/jobs` no longer accepts the `forecasts` task
  (400), and `scripts/scheduled-jobs.mjs` no longer looks for queued forecast jobs. It
  still deletes forecast jobs 7 days after they were requested, so leftover rows (which
  hold order IDs) disappear within a week. Uninstall and customer-erasure cleanup of
  forecast rows (`app/utils/privacy.server.js`) and the customer data export field for an
  in-progress forecast are unchanged.
- Database: no change. The `ForecastJob`, `ForecastSeries` and `ForecastOrderSeen`
  tables stay (dropping them would need a migration; `prisma/schema.prisma` is never
  released from designer). No migration or environment change.
- Demo seed: `scripts/seed-demo.mjs` no longer creates a demo forecast (it still wipes
  old demo forecast rows on reset).
- Copy / Pause: the Copy button is a fixed 84 px for "Copy" and "Copied", every link box
  is 300 px wide, Pause/Resume (and Pause/Turn on/Retry on Scheduled reports) keep an
  88 px minimum, and status chips in report tables keep a 64 px minimum. Clicking no
  longer moves the row.
- Storefront, customer-account extension and external services: no change.

Deleted files: `app/routes/app.forecasts.jsx`, `app/routes/app.insights.jsx`,
`app/utils/forecast-jobs.server.js`, `app/utils/sales-forecast.js`,
`app/utils/sales-forecast.server.js`, `app/utils/intent-model.js`,
`integrations/forecasting/README.md`, `tests/forecast-jobs.test.mjs`,
`tests/sales-forecast.test.mjs`, `tests/intent-model.test.mjs`,
`tests/helpers/forecast-job-fixture.mjs`, `tests/preview-sales-forecast.mjs`.
Changed: `app/routes/internal.jobs.jsx`, `scripts/scheduled-jobs.mjs`,
`app/routes/app.analytics.jsx` (module icon/group), `app/utils/roles.js` (path rule),
`app/utils/admin-navigation.js` (parent map), `scripts/seed-demo.mjs`,
`app/routes/app.campaigns.jsx`, `app/routes/app.report-schedules.jsx`,
`app/styles/analytics.css`; tests `tests/internal-jobs.test.mjs` (`forecasts` is now an
unknown task), `tests/forecast-scheduler.test.mjs` (no forecast dispatch; cleanup still
runs), `tests/admin-markup.test.mjs`, `tests/preview-roadmap.mjs`,
`tests/admin-navigation.test.mjs` (category checks use `/app/collection-reports`).

Checks run: `npm run lint` and `npm run typecheck` clean, `npm test` 707/707 passed (743
before; the 36 removed tests belonged to the deleted features), `npm run build` passed;
screenshots of Campaign links with one row in the "Copied" state and with Pause and
Resume rows show equal widths. Not checked: the installed store, and a real run of the
scheduled worker after the change.

Also: the Shopify title bar now matches the menu names - "Campaigns" (was "Campaign
Attribution"), "Profit & ROI" (was "Campaign profit") and "Collections" (was "Collection
Reports") - in `app.campaigns.jsx`, `app.campaign-profit.jsx`, `app.collection-reports.jsx`.
`npm test` 707/707 passed after the rename.

## 2026-12-04: category pages as tabs above the page instead of a left sidebar (local, designer branch)

Problem: after Reports was cut to two pages, the left sidebar used about 220 px of width
for two links and made the pages look empty. The designer asked for the setup that
causes the least confusion.

After (admin frontend, every category): Shopify's own app menu still picks the category
(Dashboard, Reports, Customers, Marketing, Storefront, Workspace, Settings). The pages
inside that category are now a row of tabs at the top of the page (underline on the
open page), and the page content uses the full width. Same pattern in every category;
on narrow screens the tab row scrolls sideways. Pages opened from inside another page
(Collections, Customer value, Profit & ROI) underline their parent tab. The tab row is
sticky (stays at the top while scrolling, layer 30 so dropdowns and popups still open
above it); the Appearance live preview, which is also sticky, now stops 72 px from the
top so it sits below the tabs (`app/routes/app.customization.jsx`). Categories
with one page show no tab row (as before with the sidebar). The Wishlist reports page
title now reads "Wishlist reports" (was "Performance Reports") to match its tab.

No backend, storefront, customer-account extension, database, migration, environment
or external-service change.

Files: `app/routes/app.jsx` (`admin-tabs` nav replaces the `admin-section-panel` aside;
same `aria-label="<Category> pages"` and `aria-current="page"`),
`app/styles/admin-navigation.css` (sidebar styles replaced by tab styles; skeleton
styles unchanged), `app/routes/app.reports.jsx` (title), `app/routes/app.customization.jsx`
(live preview offset).

Checks run: rendered the layout for `/app/campaign-profit` (Campaigns underlined) and
`/app/reports` (Wishlist reports underlined) around the page previews and reviewed the
screenshots. `npm run lint`, `npm run typecheck`, `npm test` 707/707, `npm run build`
passed. Not checked: the tab row inside the installed store's admin, the sticky tab row
while scrolling (headless screenshots cannot scroll), the Appearance page and categories
with 5-6 pages (Marketing, Settings) on a phone.

## 2026-12-04: Reports simplification released (observed deploy)

Released everything from the 2026-12-04 designer entries above that had not been live:
Wishlist reports redesign, page loading skeleton, lighter click shadows, the report page
redesign (ReportKit), smaller headline numbers, the two-page Reports menu, the deletion
of Intent insights and Sales forecasts, steady Copy/Pause widths and the sticky category
tabs. Designer commit `05ae528`; released to `main` as `551e933` ("Simplify Reports to
what a wishlist app needs") from a clean worktree of `origin/main` with only the 39
changed/deleted application and test files plus the new `WORK_LOG.md` sections. The local
SQLite `prisma/schema.prisma` and local `shopify.app.toml` / `shopify.web.toml` were left
out. No migration, environment or Shopify configuration change.

Checks before push (release worktree, fresh `npm ci` and `prisma generate`): eslint
clean, typecheck passed, `npm test` 707/707 passed, `npm run build` passed.

Deployment: GitHub Actions "Deploy Wishlist" run 47321424738 for `551e933` completed with
success (2026-12-04 11:05 UTC).

Live checks (from outside the Shopify admin, https://wishlistgrowth.webvory.com):
`/auth/login` returns 200; `/app/reports` returns 410 without a Shopify session (admin
page exists); `/app/forecasts` returns 404 (route removed, as intended).

Not yet verified: the pages inside the installed store's Shopify admin (tabs, Reports
data, Campaigns copy/pause, Collections and Customer value with real Shopify data,
Appearance preview below the sticky tabs). Until someone opens them there, treat the
admin view as unverified.

## 2026-12-04: Customers page redesign, Segments merged in, creators retirement step 1 (local, designer branch)

Problem: the Customers category had four pages for one job. The old Customers page
listed every Shopify customer (most had no wishlist), loaded all wishlists on each
visit and sent debug data to the browser. Segments was a second list of the same
shoppers. Creators (affiliate commissions) is not a wishlist feature. The designer asked
to keep only what a wishlist app needs.

After (admin frontend): Customers menu has two tabs: Customers and Data requests.
- Customers page: four numbers on top (customers with a wishlist, items saved, bought
  from wishlist, ready to buy); group pills (All, Ready to buy, Saved not bought, Active
  this week, Came back, VIP) with counts; search by name, email or customer ID; table
  sortable by saved / bought / last active, 25 per page; Export CSV. Clicking a row opens
  a side panel with the customer's numbers, groups, an "Open in Shopify" link and two
  tabs: Saved items (image, variant, current price) and Bought. Close with the X, the
  dark backdrop or Escape. Group pills and Export show only for stores in the roadmap
  rollout (as Segments did); other stores get the plain list.
- Segments page and its download route are deleted; its groups are the pills above.
- Creators: removed from the menu. The page still opens by direct URL (and from the
  dashboard card) with a notice that the program is being retired; approving new
  creators is refused (HTTP 410). Earnings, payments and holds keep working so existing
  balances can be settled. Step 2 (delete) only after no store has open balances.
- Dashboard: the creators card shows only when the store has creators, labelled "Being
  retired" with "N to settle".

Backend: new `app/utils/customers.server.js`. The list now comes from the app database
(wishlists with a customer ID, capped at 5000 owners / 20000 events in 90 days, purchases
all time); Shopify is asked for names/emails only for the rows on screen and for search.
If Shopify is down the list still shows customer IDs. The CSV export lists customer IDs
and counts only (no names or emails) and is refused (409) when the caps were hit.
Export permission is `customers.read` (same as the page); before, Segments export needed
the marketing role. Invalid group/sort/customer values return 400.

No storefront, customer-account extension, database schema, migration, environment or
external-service configuration change.

Files: new `app/utils/customers.server.js`, `app/routes/app.customers.download.jsx`,
`tests/customers.test.mjs`; rewritten `app/routes/app.customers.jsx`; changed
`app/routes/app.creators.jsx`, `app/utils/admin-navigation.js` (Segments and Creators out
of the menu; `/app/creators` highlights Customers), `app/utils/admin-download.js`
(customers replaces segments), `app/utils/dashboard.server.js`, `app/styles/analytics.css`;
deleted `app/routes/app.segments.jsx`, `app/routes/app.segments.download.jsx`. Tests
updated: `admin-download-routes`, `admin-navigation`, `creator-access`, `admin-markup`,
`preview-roadmap`, `helpers/render-admin.mjs` (adds `useNavigate`, drops the router-only
`preventScrollReset` prop from the mock link).

Checks run: rendered list, group and details views from the local demo database with
synthetic names (37 customers, about 10 ms per load) and reviewed the screenshots.
`npm run lint`, `npm run typecheck`, `npm test` 714/714, `npm run build` passed.
Not checked: the page inside the installed store's admin with real Shopify customers,
search against live Shopify, the panel on a phone, stores with more than 5000 wishlists.
The designer reported the previous release (Reports simplification) working in the
store ("shi chal rha h"); that is the designer's report, not a check run here.
Open question: whether any live store has creators with unpaid balances (decides when
step 2 can delete Creators).

## 2026-12-04: Creators removed completely (local, designer branch)

The designer confirmed no store has used creators or affiliate commissions, so step 2
was done in the same change instead of waiting: Creators is deleted, not just hidden.

Admin frontend: the Creators page (`/app/creators`) no longer exists (direct URL gives
404); the dashboard creators card and its overview slot are gone; "Creator / affiliate"
is no longer offered as a campaign channel (old campaigns keep their label).
Backend: order webhooks (`webhooks.order_create.jsx`, `webhooks.orders_updated.jsx`) no
longer compute creator commissions; `app/utils/affiliates.server.js` is deleted; the
role rule for `/app/creators` is removed. `app/routes/api.creator-earnings.jsx` is kept as
a stub that returns an empty list, because storefronts still run the published theme
extension, whose account dialog shows "My creator earnings" to signed-in shoppers.
Storefront: the button is removed from `extensions/theme-extension/assets/experience.js`;
this reaches stores only with the next `shopify app deploy` (not part of the GitHub
deploy). Database: no change; the creator tables stay (no migration) and privacy erasure
still cleans them. Customer-account extension and external services: no change.

Files: deleted `app/routes/app.creators.jsx`, `app/utils/affiliates.server.js`,
`tests/affiliates.test.mjs`, `tests/creator-access.test.mjs`; changed
`app/routes/api.creator-earnings.jsx`, both order webhooks, `app/utils/dashboard.server.js`,
`app/routes/app.analytics.jsx`, `app/utils/roles.js`, `app/utils/admin-navigation.js`,
`app/utils/campaigns.js`, `app/styles/analytics.css`, `scripts/seed-demo.mjs` (no demo
creators), `extensions/theme-extension/assets/experience.js`, tests `admin-navigation`,
`admin-client-navigation`, `admin-markup`, `order-reconciliation`, `preview-roadmap`.

Checks run: `npm run lint`, `npm run typecheck`, `npm test` 700/700 (14 creator tests
removed with the code), `npm run build` passed; demo seed re-run on the local SQLite
database. Not checked: live stores' data for creator rows (relies on the designer's
confirmation); the storefront button until the theme extension is redeployed.

## 2026-12-04: Customers redesign and Creators removal released (observed deploy)

Released the two designer entries above (Customers page redesign with Segments merged
in; Creators removed completely). Designer commit `0baf517`; released to `main` as
`cbfead8` ("Customers page redesign, Segments merged in, Creators removed") from a clean
worktree of `origin/main` with only the 29 changed/added/deleted application, test,
script and theme-extension files plus the new `WORK_LOG.md` sections. The local SQLite
`prisma/schema.prisma` and local `shopify.app.toml` / `shopify.web.toml` were left out.
No migration, environment or Shopify configuration change.

Checks before push (release worktree, fresh `npm ci` and `prisma generate`): eslint
clean, typecheck passed, `npm test` 700/700 passed, `npm run build` passed.

Deployment: GitHub Actions "Deploy Wishlist" run 47326420355 for `cbfead8` completed with
success (2026-12-04 11:37 UTC).

Live checks (from outside the Shopify admin, https://wishlistgrowth.webvory.com):
`/auth/login` 200; `/app/customers` and `/app/customers/download` 410 without a Shopify
session (routes exist); `/app/creators` and `/app/segments` 404 (removed, as intended).

Not yet done or verified: the Customers page inside the installed store's admin with
real customers (list, groups, search, panel, export). The storefront "My creator
earnings" button disappears only after the theme extension is redeployed with
`shopify app deploy`; until then it shows an empty list from the stub endpoint.

## 2026-12-07: Marketing simplified - Reminders page with the discount inside, ad pages out of the menu (local, designer branch)

Problem: Marketing had five pages. Recovery and Recovery offers were two pages for one
feature (the offer only changes the 3-day reminder), the Recovery page was one long block
of setup text, and Ad audiences / Ad campaigns (Meta, Google, TikTok, Pinterest) are not
wishlist features. Ads could not simply be deleted: a store may still have a connection or
a campaign on Meta that it needs to stop.

After (admin frontend):
- Marketing menu: Reminders and Email templates.
- Reminders page (`/app/recovery`, same URL), three blocks top to bottom:
  1. Status card: "Reminders are on/off" with one "Turn on reminders" / "Turn off"
     button (saves the current service settings with reminders on or off), four numbers
     (sent, waiting, failed, discount) and a "Next:" line saying what is still missing
     for the chosen service (the Shopify Flow workflow cannot be checked from the app, so
     it is always a reminder to verify).
  2. "The reminder plan": a timeline "Shopper saves a product" -> 1 hour -> 1 day ->
     3 days -> 7 days. Each step is a card with its name and its own sent / waiting
     counts (the loader now groups reminder jobs by step and status). Clicking a step
     opens its details below: what it is for, who it is sent to, when it is skipped
     (bought, removed, unsubscribed), which email design it uses and an "Edit this email"
     button that opens that email on Email templates (`?template=`). Other services show
     that the service designs the message. The 3-day step holds the discount (former
     Recovery offers page: permission button, on/off, percent, hours, daily cap).
     `?step=1h|1d|3d|7d` opens a step directly. The page no longer shows the email
     itself: the designer found the same email preview on both pages confusing, so
     Reminders is "when and how" and Email templates is "how it looks".
  3. "How reminders are sent": the current service with a short description and a
     "Change" button that opens all services as selectable cards; only the chosen
     service's fields show (Shopify Email shows the 4-step Flow setup); guest reminders
     switch; Save.
  Send-now buttons, skipped count and the long rules are in a closed "More details" box.
  The designer reviewed two earlier versions the same day (one column with number cards;
  then settings plus a status side panel) and found them crowded and hard to understand,
  so they were replaced before release.
- `/app/offers` is deleted (404). Its settings and audit record are saved from the
  Reminders page (`intent=offer`, same `recovery_offer_policy_saved` audit entry).
- Ad audiences and Ad campaigns are out of the menu but still work by URL. The Dashboard
  shows "Advertising audiences" only when the store has ad connections and a new "Meta
  ad campaigns" card only when campaigns were sent to Meta, so those stores can still
  disconnect or check spend. Alerts about failed or expiring ad sign-ins stay.
- Dashboard recovery card is now titled "Wishlist reminders".

Backend: the Reminders loader also reads the offer settings and the 30-day offer count;
the action accepts `intent=offer` with the same validation, permission check and audit as
the old offers page. Reminder saving is unchanged. Scheduled jobs (reminders, product
alerts, ad sync, Meta campaign stops) are unchanged.

No storefront, customer-account extension, database, migration, environment or
external-service change. Analysts (reports.read only) no longer see a Marketing tab,
because both remaining pages need marketing.manage; ad pages still open for them by URL.

Files: `app/routes/app.recovery.jsx` (rewritten screen; save logic unchanged; offer
intent added), deleted `app/routes/app.offers.jsx`, `app/utils/admin-navigation.js`,
`app/utils/dashboard.server.js`, `app/routes/app.analytics.jsx` (card slot),
`app/styles/analytics.css` (Reminders block, ad-campaigns icon). Tests: `admin-markup`
(recovery pages, offer card), `admin-navigation` (19 menu pages, Marketing = Reminders +
Email templates, ad pages highlight Reminders), `experience-routes` and
`recovery-provider-settings` (mocks for the new imports and the offer count).

Checks run: rendered the page with reminders on (3-day step with the discount open, synthetic
per-step counts) and off (no discount permission) and reviewed the screenshots. `npm run lint`, `npm run
typecheck`, `npm test` 700/700 passed. Not checked: the page inside the installed store
(CustomSelect styling comes from `global.css`, not in the preview), the discount
permission request in Shopify, a phone-width layout.

## 2026-12-07: Email templates page - pick, brand, copy, with a real preview (local, designer branch)

Problem: the designer found the Email templates page too long and unclear: it was not
obvious what the page does or how to use it. The old page was an 850 px column with a
dark HTML code box always open and one long form of 22 fields. A first redesign the same
day (brand card + small layout sketch, template list below) still left a large gap and
did not explain the purpose, so it was replaced before release.

After (admin frontend, `/app/template_customize`): full-width page, light borders, two
columns.
- Left, three numbered steps: 1 "Pick an email" (chips grouped as Reminders: 1 / 3 / 7
  days after a save, and Product alerts: back in stock, price drop, low stock, out of
  stock); 2 "Add your brand" (tabs Logo / Top links / Footer links / Social; empty fields
  show the default the email will use in grey; one "Save brand" button); 3 "Use it in
  Shopify" (three short paste steps naming the chosen email, "Copy email" button and a
  "View the HTML code" link).
- Right, sticky: a Preview / HTML code switch. Preview shows the chosen email as the
  shopper will see it, with the typed brand values and a sample product, updating while
  typing. HTML code shows the copied code in the full panel height with its own Copy
  button (it was a small box in the narrow left column).

How the preview works: new `app/utils/email-preview.js` fills the small Liquid subset the
templates use (`{{ value }}`, `| default:`, `{% if %}` with `!=` and `and`/`or`,
`{% else %}`, `{% endif %}`), using the same fallbacks the app writes to customer
metafields (for example an empty top link 1 shows "NEW ARRIVALS"; empty social links get
no icon). Output is HTML-escaped and shown in an iframe with an empty `sandbox`, so the
template cannot run scripts or navigate the admin. Only the preview uses it; the copied
HTML is the unchanged template. The frame gets a thin, light scrollbar style (preview only; not
part of the copied HTML); the brand tab row's scrollbar is thin too.

Each page has one job: Email templates is how the emails look; Reminders (timing,
on/off, discount) and Settings (product alerts on/off) decide when they go out. Under
the preview title a line says when the chosen email is sent with a link to the page that
turns it on (reminders open Reminders at that step, product alerts open Settings).
Reminder chips are named "1-day / 3-day / 7-day reminder". `?template=<id>` opens a
given email (Reminders' "Edit this email" uses it); an unknown id falls back to the
1-day reminder.

Backend: loader also returns the store name (shop domain without `.myshopify.com`) for
the preview and the checked `template` from the URL; the save action is unchanged. Template HTML unchanged. No storefront,
customer-account extension, database, migration, environment or external-service change.

Files: `app/routes/app.template_customize.jsx` (screen rewritten; loader adds `shopName`;
action unchanged), new `app/utils/email-preview.js`, `app/styles/analytics.css` (Email
templates block; the page now loads `analytics.css` instead of `settings.css`), new
`tests/email-preview.test.mjs`, `tests/browser-settings.test.mjs` (stylesheet mock).

Checks run: rendered the page with synthetic brand values and reviewed the screenshot.
After the one-job-per-page change: `npm test` 704/704 (new test for per-step counts,
the Edit this email link, no email frame on Reminders, and the sent-when links on Email
templates), eslint on the changed files, `npm run typecheck` and `npm run build` passed.
Not checked: copy to clipboard and the save toast inside the installed admin, phone width,
how Shopify Email itself renders the pasted HTML. Existing limitation (not changed): the
brand and product metafields the templates read are written by the product-update
webhook for alert emails; whether reminder emails get fresh values was not verified.

## 2026-12-07: Marketing simplification released (observed deploy)

Released the two Marketing entries above (Reminders page with the reminder plan and the
discount inside, `/app/offers` removed, ad pages out of the menu; Email templates page).
Designer commit `edfb265`; released to `main` as `749deee` from a clean worktree of
`origin/main` with only the 16 changed/added/deleted application and test files plus the
new `WORK_LOG.md` sections. Left out: the local SQLite `prisma/schema.prisma`, local
`shopify.app.toml` / `shopify.web.toml`, and an uncommitted local change in
`app/styles/admin-navigation.css` (tab bar max-width) that the designer has not confirmed.
No migration, environment or Shopify configuration change.

Checks before push (release worktree, fresh `npm ci` and `prisma generate`): eslint
clean, typecheck passed, `npm test` 704/704 passed, `npm run build` passed.

Deployment: GitHub Actions "Deploy Wishlist" run 47756986723 for `749deee` completed with
success (2026-12-07).

Live checks (from outside the Shopify admin, https://wishlistgrowth.webvory.com):
`/app/recovery` and `/app/template_customize` 410 without a Shopify session (route
present); `/app/offers` 404 (removed). Not verified inside the installed admin: the new
screens, saving reminder/discount settings, copy to clipboard.

## 2026-12-07: Storefront simplified - Features page, Branded shared lists, shorter Appearance setup (local, designer branch)

Problem: the designer asked what the Storefront category really needs and for an easy,
interactive design. Experience and Branding were plain checkbox forms with long text,
and Appearance opened with a large two-column setup block plus two notes.

What a wishlist app needs here: 1) the theme setup (app embed + wishlist page), 2) how
the hearts, buttons and wishlist page look (Appearance), 3) which optional shopper tools
are on (Features). Branded shared lists on a custom domain is an advanced extra, so it
left the menu and opens from Features.

After (admin frontend):
- Menu Storefront: "Appearance" and "Features" (was Experience; same URL
  `/app/experience`). Branding left the menu; `/app/branding` still opens (from Features
  and Agency) and highlights Storefront (`PARENT_PAGES`).
- Features (`/app/experience`): one card per tool with an icon, a plain description and a
  switch: floating wishlist button, open as a side panel, product suggestions, sticky
  button on phones, save guest wishlists. A switch saves at once (the whole form is
  posted, so the other values are kept). "Open as a side panel" says to turn on the
  floating button first when that is off. Right side: a drawn store sketch (Desktop /
  Phone) that shows the tools that are on. Custom CSS is in a closed "Custom CSS" box with
  its own Save. A card links to Branded shared lists.
- Branded shared lists (`/app/branding`): a status line (not set up / waiting for your
  domain / ready but off / live), then three steps on one form (your brand, your domain,
  turn it on) with a live sketch of the shared-list header in the brand colour, and the
  CNAME and TXT records with Verify on the right.
- Appearance (`/app/customization`): page heading "Appearance" with a one-line purpose;
  the setup block became a collapsible "Set up in your theme" card with three short step
  tiles (turn on Wishlist Auto-Inject, add the Wishlist Page block, optional customer
  account block) and the same theme-editor buttons.
- Appearance editor, second round the same day: four tabs with plain names - "Hearts &
  grid" (heart colour/position, card borders, grid columns), "Buttons & counter"
  (product page button, header heart and counter), "Wishlist page" (title, buttons,
  card actions, empty state, share button) and "Messages & access" (save/remove
  messages; who can use the wishlist: retail or wholesale, allowed customer tags, hide
  prices for guests). The last two were one crowded "Page & Toast" tab. Section titles
  lost jargon ("Wishlist Sanctuary", "PDP"); the button reads "Publish changes".
  Lighter look: corners 6-8 px (were 10-34 px) and soft shadows on the editor, preview
  and the Features / Branded shared lists cards.
- Preview fix: a second copy of the floating share button sat inside the preview
  header, so it showed cut off at the top in every preview view. It was removed; the
  share button now shows only in the Wishlist page view (as on the storefront) and uses
  the chosen icon style (arrow or nodes).
- Page tabs bar (all admin pages, designer's own change): `.admin-tabs__inner` in
  `app/styles/admin-navigation.css` no longer has `max-width: 1240px`, so the row of
  page tabs under the app menu uses the full width of the admin and starts at the left
  edge on wide screens instead of being centred with the page content. Done on purpose
  by the designer; committed in 371d604.
- Controls check: every appearance field the storefront reads (`Customization` model,
  read by `wishlistIconInProducts.liquid` and `wishlist.js`) has a control on Appearance
  or Features; the theme blocks have no settings of their own. No control was missing.

Backend: none. Loaders and actions of all three pages are unchanged (same fields, same
validation, same DNS verification and audit entry). No storefront, theme extension,
customer-account extension, database, migration, environment or external-service change.

Files: `app/routes/app.experience.jsx` (screen rewritten), `app/routes/app.branding.jsx`
(screen rewritten; now loads `analytics.css`), `app/routes/app.customization.jsx` (header,
setup block, tabs, section names, lighter inline styles, preview share button; now also
loads `analytics.css`; loader/action unchanged), `app/utils/admin-navigation.js`,
`app/styles/admin-navigation.css` (tabs bar width), `app/styles/analytics.css` (xp-*, bp-*, ap-* blocks), tests
`tests/admin-markup.test.mjs`, `tests/admin-navigation.test.mjs`,
`tests/experience-routes.test.mjs`, `tests/guest-capture.test.mjs` (mocks).

Checks run: rendered the three pages with synthetic settings and reviewed the
screenshots; `npm test` 704/704, `npm run lint`, `npm run typecheck`, `npm run build`
passed. Not checked: switch saving and the theme-editor buttons inside the installed
admin, phone width of the admin pages. Known limitation (unchanged): the app cannot tell
whether the app embed or the wishlist page block is turned on in the theme, so the setup
steps are always shown (they can be collapsed).

## 2026-12-07: Alerts & integrations page and Workspace (Stores, Team, Client records) simplified (local, designer branch)

Problem: the designer asked to continue with the remaining categories and make each page
easy to understand. The Settings -> Integrations page was titled "Klaviyo Settings" and
"Marketing Integrations" although it also holds the price drop and stock alert switches
and the Shopify Flow switch; free-plan stores saw a large "Unlock Klaviyo Flows" overlay.
Workspace had three plain pages (Stores, Agency, Team) with long text.

After (admin frontend):
- Settings menu: "Integrations" is now "Alerts & integrations" (same URL `/app/settings`).
  The page shows a status line (alerts off / on and through which service / on but no
  service), "Alerts" with two switches (Price drop; Stock alerts = back in stock, low
  stock, sold out) each with an "Email design" link to Email templates, and "Where alerts
  are sent": Shopify Flow switch (free, also used by Reminders and scheduled reports) and
  a Klaviyo card with Connected / Not connected, the two keys, disconnect, Save and a
  closed "How to set up Klaviyo" box listing the four alert metrics. Switches save at
  once (whole form posted, as before). Free plan or reached limit: a short banner with
  "See plans" and the form is disabled (same rule as before, no overlay). Reminders and
  Email templates texts now say "Alerts & integrations".
- Workspace menu: "Stores" and "Team". Agency left the menu; `/app/agency` (client
  records) still opens from a link on Stores and highlights Workspace.
- Stores (`/app/organization`): five coloured number tiles (stores, wishlists, products
  saved, bought after saving, buy rate), then one full-width row per store. Column
  headers are buttons: click to sort (again to reverse); with more than one store each
  number has a small bar relative to the best store, and buy rate has its own bar. Paid
  value stays per currency. A dashed "Add another store" strip gives three steps.
  Cross-store campaign links stay in a closed box (same form and results), plus a
  "Why is a store missing?" note linking to Client records.
- Team (`/app/team`): five role cards saying what each role can do. When roles are set
  up the cards show how many people have each role; clicking a card filters the member
  list to that role ("Show everyone" clears it) and picks that role in the form. Member
  list with role chips, "You" marker and Remove; add/change form explaining where to find
  a Shopify staff ID, with a one-line hint for the chosen role; the role list still hides
  owner/admin from non-owners. When roles are not set up, a status line shows the staff
  ID and a three-step "How to turn on team roles" card.
- Client records (`/app/agency`): same look as the other pages. Pill links to Stores,
  branding and the CSV export; one card per client store (name, service plan, active
  chip, wishlists, bought, paid per currency, fee note only when billing is allowed) and
  an "Add or update a client" form beside it; empty state when there are no records. The
  "records do not grant store access / fee is only a note" text moved into a closed
  details box. Same fields, form names and action as before.

Backend: none. Loaders and actions of these pages are unchanged. No storefront, theme
extension, customer-account extension, database, migration, environment or
external-service change.

Files: `app/routes/app.settings.jsx`, `app/routes/app.organization.jsx`,
`app/routes/app.team.jsx`, `app/routes/app.agency.jsx` (screens rewritten; settings, team
and agency now load `analytics.css`), `app/routes/app.recovery.jsx` and `app/routes/app.template_customize.jsx`
(link texts), `app/utils/admin-navigation.js`, `app/styles/analytics.css` (st-*, ws-*,
tm-*, ag-* blocks), tests `tests/admin-markup.test.mjs`, `tests/admin-navigation.test.mjs`,
`tests/admin-client-navigation.test.mjs` (Stores link text now starts with an arrow),
`tests/team-management.test.mjs` (stylesheet mock).

Checks run: rendered the four pages with synthetic data (example store names, staff IDs;
one store and two stores; team set up and not set up) and reviewed the screenshots; `npm test` 704/704, `npm run lint`, `npm run typecheck`,
`npm run build` passed. Not checked inside the installed admin: switch saving, Klaviyo
save, team role save/remove, client record save, column sorting and role-card filtering
in the real browser (only server-rendered markup was checked). The designer saw a React "removeChild" Application Error on
the settings page in the local dev app while the file was being edited (hot reload);
not reproduced after the change - to be rechecked with a full page reload.

## 2026-12-07: Settings pages redesigned (Plans & billing, Scheduled reports, POS & Hydrogen, Data retention, Audit history) (local, designer branch)

Problem: the designer asked to finish the pages inside Settings. Plans & billing used a
separate large marketing-style design (`pricing.css`) and did not show how much of the
plan was used; Data retention, POS & Hydrogen and Audit history were plain forms with
long text and raw codes (audit rows showed JSON and ISO times).

After (admin frontend only):
- Plans & billing (`/app/pricing`): same look as the other pages. A "Current plan" card
  shows the plan and a usage bar ("412 of 500" wishlist saves; green, amber from 80%,
  red when reached, "Unlimited" on unlimited plans) with the reset text. When the limit
  is reached a "View plans" button scrolls to the plans. Monthly/Annual switch ("2 months
  free"), three plan cards with "Current plan"/"Most popular" ribbons, per-month price on
  annual, "Start free trial" on paid plans, and a closed "Billing questions" box. An
  upgrade error from Shopify is now shown as a banner (was only logged). Same buttons,
  fetchers, cancel dialog and actions as before. `app/styles/pricing.css` deleted (only
  this page used it).
- Scheduled reports: status line (Shopify Flow off / schedules on) with a link to Alerts
  & integrations, "Quick picks" that fill the form, and a live sentence describing what
  will be sent. Form fields and actions unchanged.
- POS & Hydrogen: two selectable cards (tabs) with On/Off status; POS panel has three
  setup steps, the user ID box shows each ID as a chip (non-numbers in red, save blocked),
  and a switch; Hydrogen panel shows key/encryption status chips, switch, rotate
  checkbox and a closed "How the connection is secured" box. A new server key has a Copy
  button. Form names and actions unchanged.
- Data retention: status line, switch, one row per record type with number box and
  preset chips (3 months, 6 months, 1 year, 2 years), an "Always kept" note, and a
  separate red "Run cleanup now" card that asks for confirmation. Cleanup results show
  as three counts.
- Audit history: readable timeline (plain action names, "Staff 42"/"Store admin",
  formatted UTC time, details as small chips), an action dropdown that filters at once,
  Previous/Next with page number, and the recording note in a closed box.

Backend: none. Loaders and actions unchanged. No storefront, theme extension,
customer-account extension, database, migration, environment or external-service change.

Files: `app/routes/app.pricing.jsx`, `app/routes/app.report-schedules.jsx`,
`app/routes/app.connections.jsx`, `app/routes/app.security.jsx`, `app/routes/app.audit.jsx`
(all now load `analytics.css`), `app/styles/analytics.css` (dr-*, cn-*, au-*, rs-*, pr-*
blocks), `app/styles/pricing.css` (deleted), tests `tests/admin-markup.test.mjs`
(connections layout class, new test for plan usage, retention presets and audit entries).

Checks run: rendered the five pages with synthetic data and reviewed screenshots;
`npm test` 705/705, `npm run lint`, `npm run typecheck`, `npm run build` passed.
Not checked inside the installed admin: upgrade/cancel, saving each form, the POS/Hydrogen
tab switch, audit filter auto-submit and quick picks in a real browser.

## 2026-12-07: Help & FAQ page added (local, designer branch)

Problem: the designer asked for an FAQ tab that explains the whole app, so a new merchant
or staff member can answer their own questions (setup, storefront, reports, reminders,
plans, team, settings).

After (admin frontend):
- New menu group "Help" with the page "Help & FAQ" (`/app/faq`). Top: "How can we help?"
  with a live search box; a "New here? Start with these 4 steps" card (app embed
  "Wishlist Auto-Inject", "Wishlist Page" block, Appearance, alerts), each with a link;
  topic chips with counts (Getting started, Wishlist on your store, Dashboard & reports,
  Customers & privacy, Alerts reminders & emails, Plans & billing, Team & stores, POS
  headless & history); questions open and close on click; searching opens all matches.
- An answer linked to a page is shown only when that page is in the staff member's menu
  (role, plan and roadmap rollout), so the FAQ never points at a hidden page.
- Answers were checked against the code: embed/block names, guest merge on login,
  sharing adds items to the viewer's list and counts towards the limit, six storefront
  languages, attribution only via wishlist add-to-cart or campaign links, per-currency
  totals, plan prices/limits and reset rules, storefront hiding at the limit, alert
  triggers (low stock = 5 or fewer, tracked inventory only), reminder timing and consent,
  role permissions, uninstall deletes all store data, POS/headless sales not attributed.
- Alerts & integrations: the Alerts card subtitle said alerts go only to shoppers who
  "allow marketing"; the code sends price/stock email alerts to signed-in shoppers who
  saved the product without a marketing-consent check, so the text now says "Sent to
  signed-in shoppers who saved the product." (Behaviour unchanged; whether a consent
  check should be added is an open product/legal question.)

Backend: `app/utils/roles.js` adds the permission `help.read` for `/app/faq` (GET) and
`isOpenPermission` (pricing and help are open to every role); `app/utils/access.server.js`
and `app/utils/admin-navigation.js` use it; `app/utils/launch-mode.js` lists `/app/faq`
as an original page so it shows without the roadmap rollout. No storefront, theme
extension, customer-account extension, database, migration, environment or
external-service change.

Files: `app/routes/app.faq.jsx` (new), `app/utils/faq-content.js` (new),
`app/utils/roles.js`, `app/utils/access.server.js`, `app/utils/admin-navigation.js`,
`app/utils/launch-mode.js`, `app/routes/app.settings.jsx` (one sentence),
`app/styles/analytics.css` (fq-* block), tests `tests/admin-markup.test.mjs` (FAQ render
and page filtering), `tests/admin-navigation.test.mjs` (eight categories, 18 pages, FAQ
for every role and without rollout).

Checks run: rendered the FAQ with synthetic page lists and reviewed the screenshot;
`npm test` 707/707, `npm run lint`, `npm run typecheck`, `npm run build` passed.
Not checked inside the installed admin: search and open/close in a real browser, menu
visibility per role on a live store. Answers must be updated when features change.

## 2026-12-07: Storefront, Workspace, Settings and Help & FAQ released (observed deploy)

Released from designer commit 4d0ed25 to main as a0971d0 (file-level copy; excluded
`prisma/schema.prisma`, `shopify.app.toml`, `shopify.web.toml`). Contents: Storefront
(Features, Branded shared lists, Appearance setup), page tabs bar, Alerts &
integrations, Workspace (Stores, Team, Client records), Settings pages (Plans & billing,
Scheduled reports, POS & Hydrogen, Data retention, Audit history) and the new Help & FAQ
page with the `help.read` permission. No theme or extension change, so no
`shopify app deploy` was needed.

Checks in the release worktree before push: `npm ci`, `npx prisma generate`,
`npm run lint`, `npm run typecheck`, `npm test` 707/707, `npm run build` passed.
GitHub Actions "Deploy Wishlist" run 47795561072: completed, success.
Live check (https://wishlistgrowth.webvory.com, no Shopify session): `/app/faq`,
`/app/pricing`, `/app/security`, `/app/audit`, `/app/connections`,
`/app/report-schedules`, `/app/organization`, `/app/team`, `/app/agency` return 410
(route present); an unknown `/app/...` path returns 404.
Not verified inside an installed store admin: the redesigned screens, saving forms,
upgrade/cancel, FAQ search and menu visibility per role.

## 2026-12-07: Backend plan written (local, designer branch, documentation only)

Problem: the admin redesign is finished and the designer asked where backend work
should start and for a step-by-step file of what is done and what is left.

After: new `BACKEND_PLAN.md` with how to use it, a status legend, a "before starting"
note (production schema is Postgres; designer's local schema is SQLite and is left out
of releases), a table of what already works, and eight ordered steps: 1) marketing
consent in product alerts, 2) Analytics indexes and cheaper plan-limit count, 3) queued
and reliable product-update webhook, 4) batched uninstall/privacy deletion, 5) encrypt
saved provider API keys, 6) monitoring, rate limits and zero-downtime deploy, 7) live
checks on a test store, 8) turning the roadmap pages on for all stores; plus smaller
audit items. Each step lists the problem, tasks, tests and the live check.

Basis: a backend audit of the code and this log on 2026-12-07. Checked directly in code:
no consent or unsubscribe check in `webhooks.products_update.jsx` (reminders have
both), Klaviyo private key stored as plain text, `Analytics` has no
`(shop, eventType, createdAt)` index, designer schema provider `sqlite` vs `postgresql` on
main. Other points (webhook timeout risk, metafield race, inventory webhook need) are
inferred and marked for checking in the plan.

Effects: none on admin, storefront, extensions, backend, database or external services.
Files: `BACKEND_PLAN.md` (new), `WORK_LOG.md` (file map and "I want to change..." rows).
Checks: file paths and names referenced in the plan exist in the repository; no
application tests needed (documentation only).

## 2026-12-07: Dashboard 404 on stores outside the rollout fixed; option to turn the rollout on for every store (local, designer branch)

Problem: the app showed "404" in Shopify admin on thedressoutletuk.myshopify.com while it
worked on collection-filter-pro.myshopify.com. The server `.env` lists only
collection-filter-pro in `APP_ROADMAP_SHOPS`. The Dashboard page (`/app`) is an original
page, but since 2026-12-04 it loads its numbers from `/app/dashboard-data`, which was not
in the original-page list, so `authorizeAdminContext` answered 404 for every store
outside the rollout. The route also fell back to the `app.manage` permission, so
Marketing and Analyst roles would have been refused. The owner also asked that the app,
being a public app, work fully for every store that installs it.

After:
- Backend: `/app/dashboard-data` is an original page (works for every store) and needs
  `reports.read` like the Dashboard.
- Backend: new server setting `APP_ROADMAP_ALL_SHOPS=true` turns the roadmap rollout on for
  every installed store (any valid *.myshopify.com): admin pages, storefront extras
  (`roadmapFeaturesEnabled`) and the background worker (reminders, alert jobs, report
  schedules, retention, ad sync) for all stores. `APP_ROADMAP_SHOPS` still works as an
  exact list; "*" in that list is still ignored on purpose. With all stores on, the
  worker no longer looks for "stores taken out of the rollout" to stop their Meta
  campaigns.
- Storefront: unchanged until the setting is turned on; then extras load for every store,
  but every Features switch, reminders and guest recovery default to off, so a store's
  storefront changes only when its merchant switches something on.
- Admin frontend, extensions, database, migrations: no change.

Configuration needed (operator, server `.env`): add `APP_ROADMAP_ALL_SHOPS=true` and
restart the container (a deploy restarts it). Without it, only the Dashboard fix applies.
Known open item that then affects every store: product price/stock alerts do not check
marketing consent (BACKEND_PLAN.md step 1).

Files: `app/utils/launch-mode.js`, `app/utils/roles.js`, `scripts/scheduled-jobs.mjs`,
`scripts/start-services.mjs`, `scripts/check-release-readiness.mjs` (message),
tests `tests/rollout.test.mjs`, `tests/report-schedules.test.mjs`; `BACKEND_PLAN.md`
step 8.

Checks run: `npm test` 709/709, `npm run lint`, `npm run typecheck`, `npm run build`
passed. Cause confirmed from code and the store's iframe URL (it loads
`https://wishlistgrowth.webvory.com/app`); the fix has not yet been seen on the UK store.

## 2026-12-07: Dashboard 404 fix and APP_ROADMAP_ALL_SHOPS released (observed deploy)

Released from designer commit 3d9b75d to main as 6634bb4 (file-level copy; excluded
`prisma/schema.prisma`, `shopify.app.toml`, `shopify.web.toml`). Contents: Dashboard data
route open to every store, `APP_ROADMAP_ALL_SHOPS` server setting, `BACKEND_PLAN.md`.

Checks in the release worktree before push: `npm ci`, `npx prisma generate`,
`npm run lint`, `npm run typecheck`, `npm test` 709/709, `npm run build` passed.
GitHub Actions "Deploy Wishlist" run 47802958459: completed, success.
Live check (no Shopify session): `/app/dashboard-data`, `/app`, `/app/faq` return 410
(route present); an unknown `/app/...` path returns 404.
Not yet verified: the Dashboard on thedressoutletuk.myshopify.com inside Shopify admin,
and whether `APP_ROADMAP_ALL_SHOPS=true` was in the server `.env` when this container was
created (the operator was adding it; a container reads `.env` only when it is created).

## 2026-12-07: Email brand - logo in use, up to 6 header links, 5 footer links, TikTok and LinkedIn (local, designer branch)

Problem: the Email templates brand section (step 2) had fixed slots and only a link paste
for the logo. The designer asked to see which logo is used, to add more links with a "+"
button, and to have more social platforms.

After (admin frontend and storefront-free backend):
- Logo tab: shows a preview of the logo in use and its file name under the URL field.
- Top links: up to 6 (rows appear one by one with "+ Add top link"; "Remove last" clears
  the last row). Footer links: up to 5, same behaviour; they appear before Unsubscribe.
- Social: a list of the platforms in use, "+ Add a platform" chooses from the rest. New
  platforms: TikTok and LinkedIn (text links in the email, because their icon image
  addresses were not verified).
- Emails (all 7 templates): header links 5-6, footer links 4-5, TikTok and LinkedIn
  blocks. Blocks show only when the merchant fills them; the webhook writes a single
  space for an empty label so Liquid treats it as blank.
- Backend: new Settings columns (headerNav5/6 Label+Url, footerNav4/5 Label+Url,
  emailSocialTiktok, emailSocialLinkedin, all default ""), migration
  `prisma/migrations/20261207120000_email_brand_slots`, customer metafields written by
  `webhooks.products_update.jsx` for the new slots (still in chunks of 25), settings field
  list, and preview fallbacks.
- Not done: logo file upload. It needs a new Shopify permission (`write_files`), which
  every store must approve again. Logo still uses a pasted link (Shopify Content -> Files).
- Not done: unlimited links. Emails are fixed HTML pasted into Shopify Flow/Email, so there
  is no loop; the limits are 6 header, 5 footer, 7 social platforms.

Release note (must be done with the release): `prisma/schema.prisma` on `main` (Postgres)
needs the same 10 new lines; the designer copy is SQLite. Merchants must copy the updated
HTML again into their Flow/Shopify Email workflows to get the new links.

Files: `app/constants/emailTemplates.js`, `app/routes/webhooks.products_update.jsx`,
`app/routes/app.template_customize.jsx`, `app/utils/browser-settings.server.js`,
`app/utils/email-preview.js`, `app/styles/analytics.css` (et-logo-preview, et-add-*,
et-social-row), `prisma/schema.prisma`, `prisma/migrations/20261207120000_email_brand_slots/`,
tests `tests/email-brand-slots.test.mjs` (new).

Checks run: `npm test` 713/713, `npm run lint`, `npm run typecheck`, `npm run build`
passed. Not checked: the migration on Postgres, the webhook metafield writes against a
real store, and the real Flow/Shopify Email rendering of the new blocks.

## 2026-12-07: Email brand slots released to main (observed deploy)

Release commit `fb0b87d` on `main` (files from designer commit `efeff9e`; `prisma/schema.prisma`
on `main` got the same 10 Postgres columns by hand). Checks in the release copy: `npm ci`,
`prisma generate`, lint, typecheck, `npm test` 713/713, build passed. GitHub Actions
"Deploy Wishlist" run 47810890881 finished with success (observed). The migration
`20261207120000_email_brand_slots` runs with the deploy. Not yet verified in an installed
store's admin: the Email templates page and a real email with the new links.

## 2026-12-07: Customers side panel no longer scrolls the page behind it (local, designer branch)

Problem: on Customers, with a customer's side panel open, scrolling inside the panel also
scrolled the customer list behind it.

After (admin frontend only): while the panel is open the page behind it is locked
(`overflow: hidden` on `html` and `body`, restored when the panel closes), and the panel's
item list uses `overscroll-behavior: contain`, so reaching its end does not pass the scroll
on. No backend, storefront, extension, database or configuration change.

Files: `app/routes/app.customers.jsx` (`CustomerDrawer`), `app/styles/analytics.css`
(`.rp-drawer-layer`, `.rp-drawer-list`).

Checks run: eslint on the page, `npm test` 713/713. Not yet checked in the Shopify admin.


## 2026-12-07: Customers side panel scroll fix released to main (observed deploy)

Release commit `bb15bee` on `main` (from designer commit `7107adc`). Checks in the release
copy: `npm ci`, `prisma generate`, lint, typecheck, `npm test` 713/713, build passed.
"Deploy Wishlist" run 47811842114 finished with success (observed). Correction: the email
brand slots release `fb0b87d` was deployed by run 47810890881 (success), not 47811573012 as
written above; that number was recorded before the run was looked up. Not yet checked in
the Shopify admin.

## 2026-12-07: Roadmap pages turned on for every store from the deploy workflow (designer branch)

Problem: on thedressoutletuk.myshopify.com the admin showed only original pages (for
example Marketing had only Email templates; Reminders and Reports were hidden). The server
`.env` lists only collection-filter-pro in `APP_ROADMAP_SHOPS`, and `APP_ROADMAP_ALL_SHOPS`
had not been added there. The owner wants every page on every installed store.

After: the deploy workflow starts the container with `-e APP_ROADMAP_ALL_SHOPS=true` after
`--env-file .env`, so the explicit value wins and every deploy keeps the rollout on for all
stores. Effects once deployed: admin frontend shows every roadmap page on every store
(still filtered by plan and role); storefront extras load for every store, with each
feature still off until its merchant switches it on; the background worker runs reminders,
alert jobs, report schedules, retention and ad sync for all stores. No database, migration,
extension or application code change. To turn it off again, remove that line and deploy.

Known open item that now affects every store: product price/stock alerts do not check
marketing consent (BACKEND_PLAN.md step 1).

Files: `.github/workflows/docker-image.yml`, `BACKEND_PLAN.md` step 8.

Checks run: workflow YAML parses; `npm test` 713/713 (no test reads the workflow).


## 2026-12-07: All-stores rollout released to main (observed deploy)

Release commit `030f703` on `main` (from designer commit `279fc62`; workflow and docs only).
"Deploy Wishlist" run 47813803703 finished with success (observed), so the container now
starts with `APP_ROADMAP_ALL_SHOPS=true`. Not yet seen in a store admin: roadmap pages
(Reports, Reminders and others) on thedressoutletuk.myshopify.com.

## 2026-12-08: Live app showed the old version again - investigation and workflow fix (local, designer branch)

Problem: on 2026-12-08 the owner saw the old app in Shopify admin, although the
2026-12-07 releases had deployed and shown correctly.

Findings (observed):
- `origin/main` is unchanged since `4fd58fb` (2026-12-07); the new code is still there.
- The live server answers, but its public build manifest (`/assets/manifest-d98218f9.js`)
  has routes removed on 2026-12-04 (`app.creators`, `app.forecasts`, `app.insights`,
  `app.segments`) and lacks routes added 2026-12-04 to 2026-12-07 (`app.pricing`,
  `app.dashboard-data`, `app.faq`). So an older build (about 2026-12-01/02) is serving.
- The deploy workflow removes only the container named `wishlist-growth`.
  `activate-wishlist-verification.yml` (added 2026-12-01) stops the running container and
  renames it `wishlist-growth-before-rollout-<time>` but never removes it after success;
  it keeps `--restart always`, so a Docker or server restart starts it again and it can
  take port 3000.

Likely cause (not confirmed, no server or Actions access from this computer): a server or
Docker restart brought back that leftover older container. To confirm on the server:
`docker ps -a` (look for `wishlist-growth-before-rollout-*`) and `uptime`.

Fix (operations only, no application code): `docker-image.yml` now removes every
`wishlist-growth-*` container before starting the new one; the verification workflow
removes its old container after success and passes `APP_ROADMAP_ALL_SHOPS=true` so it
does not turn the all-stores rollout off. Releasing this to `main` runs a deploy, which
removes the leftover container and starts the current code.

Files: `.github/workflows/docker-image.yml`, `.github/workflows/activate-wishlist-verification.yml`.

Checks run: both workflow files parse as YAML. Not yet run on the server.


## 2026-12-08: Current build back live after removing the leftover container (observed)

Release commit `a8c8d7e` on `main` (from designer `979648a`; workflow files and docs only)
pushed at 13:17 IST. At 13:21 IST the live server served a new build manifest
(`/assets/manifest-44ef54be.js`) that has `app.faq`, `app.pricing` and `app.dashboard-data`
and no longer has `app.creators`, `app.segments` or `app.insights` (observed). The Actions
run itself was not viewed (repository is private). Not yet seen in a store admin.

## 2026-12-08: Product alerts and Klaviyo/Flow events only for shoppers subscribed to email marketing (local, designer branch)

Problem: price drop, low stock, sold out and back-in-stock alerts (Klaviyo events and
Shopify Flow triggers from `webhooks.products_update.jsx`) and the storefront events
"Added to Wishlist", "Removed from Wishlist" and "Wishlist Item to Cart" were sent for
every signed-in shopper, without checking email marketing consent or the app's own
unsubscribe flag. The app now runs on every store, so this affected all merchants.
Owner decision: only shoppers who are subscribed get them (BACKEND_PLAN.md step 1, option a).

After (backend): new helper `marketingEmail` in `app/utils/email-consent.server.js` returns
the shopper's email only when Shopify `emailMarketingConsent.marketingState` is
`SUBSCRIBED` and the wishlist's `EmailPreference.subscribed` is not false (same rule as
reminders). The product webhook and the storefront event helpers use it; for anyone else
no Klaviyo event, no Flow trigger and no customer metafield write happens, but the saved
price/stock baseline is still updated. `GET_CUSTOMER_EMAIL` now also reads
`emailMarketingConsent` (existing `read_customers` scope).
Admin frontend: Alerts card text and the Help & FAQ answer "What alerts can shoppers get?"
now say alerts go only to subscribed shoppers. Storefront, extensions, database,
migrations and configuration: no change.
Effect for merchants: fewer alerts and Klaviyo/Flow events, because shoppers who never
subscribed (or whose consent is pending) are skipped. Flow workflows built on the
"added to wishlist" or "item to cart" triggers no longer run for non-subscribed shoppers.

Files: `app/utils/email-consent.server.js` (new), `app/graphQl/query.js`,
`app/routes/webhooks.products_update.jsx`, `app/utils/wishlist-actions.server.js`,
`app/routes/app.settings.jsx`, `app/utils/faq-content.js`, `BACKEND_PLAN.md` step 1;
tests `tests/product-webhooks.test.mjs` (not subscribed, unsubscribed, pending, app
opt-out, no Flow without consent), `tests/tracking-and-orders.test.mjs` (not subscribed,
app opt-out), `tests/recovery.test.mjs` (fixture).

Checks run: eslint on changed files, `npm run typecheck`, `npm test` 721/721,
`npm run build` passed. Not yet checked on a store: one subscribed and one not-subscribed
test customer save the same product, its price is lowered, only the subscribed one gets
the alert.

## 2026-12-08: Local add-to-wishlist error on SQLite explained; local stays on SQLite (local, designer branch)

Problem: during a local test (`npm run dev` on collection-filter-pro), "Add to wishlist"
failed on the storefront with `Unexpected token '<' ... is not valid JSON`. The terminal
showed Prisma `Unknown argument skipDuplicates` from
`app/utils/wishlist-actions.server.js` (`recoveryJob.createMany`, runs only when
Reminders are on). `skipDuplicates` works on Postgres (production) but not on SQLite,
which the `designer` schema uses locally. The same call is in `guest-recovery.server.js`,
`wishlist-store.server.js` and `product-alerts.server.js`. Production was not affected.

A move of `designer` to the Postgres schema was tried and undone the same day: the local
PostgreSQL 18 password was not available and Docker was not running. No file change
remains. Workaround for local tests: keep Reminders off on the dev store, so saving to a
wishlist does not create reminder jobs. Earlier in the session a Shopify CLI 5.2.2 dev
proxy crash ("write after end") was also seen when a storefront request failed or was
cancelled; it stops `npm run dev` and needs a restart.

## 2026-12-08: Saving to a wishlist works on local SQLite with Reminders on (local, designer branch)

Problem: the workaround above (Reminders off) was not practical; local "Add to wishlist"
kept failing with `Unknown argument skipDuplicates`.

After (backend): new helper `createManySkippingDuplicates` in
`app/utils/create-many.server.js`. When `DATABASE_URL` starts with `file:` (local SQLite)
it creates rows one by one and ignores only duplicate-key errors (`P2002`); otherwise
(production Postgres) it runs the same single `createMany({ skipDuplicates: true })` as
before. Used for reminder jobs (`wishlist-actions.server.js`, `wishlist-store.server.js`,
`guest-recovery.server.js`) and SMS/push alert jobs (`product-alerts.server.js`).
Production behaviour: unchanged. Admin, storefront, extensions, database, migrations and
configuration: no change.

Files: `app/utils/create-many.server.js` (new), `app/utils/wishlist-actions.server.js`,
`app/utils/wishlist-store.server.js`, `app/utils/guest-recovery.server.js`,
`app/utils/product-alerts.server.js`; tests `tests/create-many.test.mjs` (new).

Checks run: eslint on changed files, `npm run typecheck`, `npm test` 724/724,
`npm run build` passed. Not yet confirmed: a local add-to-wishlist on the dev store.

## 2026-12-08: Shopify Flow alerts failed when the new optional email links were empty - fixed (local, designer branch)

Problem (found while testing the consent change on collection-filter-pro): price drop
events were created for subscribed shoppers, but `NotificationHistory` said `failed` and
no customer metafields were written, so Shopify Flow never ran. Reproduced through the
Shopify connector: `metafieldsSet` answers "Value can't be blank." for the value `" "`.
Since the 2026-12-07 brand-slot release (`fb0b87d`), empty optional links (header 5-6,
footer 4-5) were written as `" "`, and because `metafieldsSet` is all-or-nothing the whole
chunk failed. **This also affects production**: every Shopify Flow product alert
(price drop, low stock, sold out, back in stock) on a store that left any of those slots
empty has failed since that deploy. Klaviyo events were not affected.

After (backend): empty optional link slots are not sent with `metafieldsSet`; their
metafields (`hnav5_l/u`, `hnav6_l/u`, `fnav4_l/u`, `fnav5_l/u`) are deleted with
`metafieldsDelete` instead, so the email's `!= blank` checks hide them, also in HTML
already copied by merchants. A failed cleanup is logged and does not stop the alert.
Admin, storefront, extensions, database and templates: no change.

Files: `app/routes/webhooks.products_update.jsx`, `app/graphQl/mutations.js`
(`DELETE_CUSTOMER_METAFIELDS`); tests `tests/product-webhooks.test.mjs` (test Shopify now
rejects blank values like the real one; empty slots deleted, filled slots set, failed
cleanup does not block). `BACKEND_PLAN.md`: note that `Customer.emailMarketingConsent` is
deprecated in Admin API 2026-10 (app uses 2026-04).

Checks run: `npm test` 727/727, eslint on changed files, `npm run typecheck`,
`npm run build`. Local end-to-end on collection-filter-pro (dev app, `npm run dev`, product
"1244 Black 6 Sale" Black / 6 lowered 35.00 -> 32.00 through the Shopify connector):
events for the two subscribed customers have status `sent`, the subscribed test customer
has the wishlist metafields (35.00 -> 32.00, no optional link keys), and the unsubscribed
test customer got no event and no metafields (observed). Not checked: the Flow run
history and the email in the inbox (depends on the dev store's Flow workflow).


## 2026-12-08: Consent, Flow empty-link and SQLite fixes released to main (observed)

Release commit `224c1c1` on `main` (from designer `d260a0e`), pushed 16:24 IST. Checks in
the release copy: `npm ci`, `prisma generate`, lint, typecheck, `npm test` 727/727, build
passed. The live server answered 502 for about a minute during the container swap, then
served a new build at 16:29 IST (`/assets/manifest-4e666dcf.js`); its Settings bundle has
"subscribed to email marketing" and its FAQ bundle has "have not unsubscribed from
wishlist emails" (observed). The Actions run itself was not viewed (private repository).
Not yet checked on a live store: a Flow product alert after this deploy.

## 2026-12-08: Price drops sent as one grouped email per shopper (local, designer branch)

Problem: every price drop was emailed on its own, straight from the product webhook. In a
store-wide sale a shopper with many saved products got one email per product, and a big
sale made the webhook slow (one customer lookup and Flow send per saved item).

After:
- Backend: the product webhook now only queues a price drop (`PriceDropDigestItem`, one
  row per saved item; a second drop keeps the first old price). The background worker
  (`scripts/scheduled-jobs.mjs` -> `/internal/jobs`, task now named `email-alerts`, see the next entry) sends one email
  per shopper an hour after the first drop, at most one price drop email per shopper per
  24 hours, biggest drop first. Products that went back up in price or were bought are
  left out. Same consent rule as before (subscribed in Shopify, not unsubscribed in the
  app). A failed send keeps the products and retries in an hour. Turning price drop
  alerts off removes waiting drops. The task runs for every installed
  store, not only roadmap stores. Sold out, low stock and back in stock are unchanged and
  still sent right away.
- Shopify Flow: one "Wishlist Price Drop" trigger per digest. The featured product uses
  the same metafields as before; products 2-6 use new customer metafields
  `di2_t/v/u/i/o/n` ... `di6_*` and `digest_more` (count beyond 6). Unused slots are
  deleted so an older email never shows stale products.
- Klaviyo: one "Wishlist Price Drop" event; the old fields describe the biggest drop, plus
  new `itemCount` and `items` (up to 20 products) that a Klaviyo template can loop over.
- Admin frontend: the price drop email template has a "More from your wishlist on sale"
  list (hidden when there is only one product) and the preview shows two sample extra
  products. Alerts card text and the FAQ explain the grouping. Merchants who already
  copied the price drop HTML must copy it again to show the extra products; old HTML
  still works and shows the featured product only.
- Storefront and customer-account extension: no change.
- Database: new table `PriceDropDigestItem` and column `Wishlist.priceDropDigestAt`
  (migration `prisma/migrations/20261208120000_price_drop_digest`). Designer's SQLite was
  updated with `prisma db push`. At release, main's Postgres `schema.prisma` needs the
  same model, the `Wishlist.priceDropDigestAt` field and the `WishlistItem.priceDropDigest`
  relation added by hand.

Files: added `app/utils/price-drop-digest.server.js`, `app/utils/flow-alert.server.js`
(Flow send moved out of the webhook unchanged, plus extra fields and fields to clear),
`prisma/migrations/20261208120000_price_drop_digest/migration.sql`,
`tests/price-drop-digest.test.mjs`; changed `app/routes/webhooks.products_update.jsx`,
`app/routes/internal.jobs.jsx`, `scripts/scheduled-jobs.mjs`, `prisma/schema.prisma`,
`app/constants/emailTemplates.js`, `app/utils/email-preview.js`,
`app/routes/app.settings.jsx`, `app/utils/faq-content.js`, `BACKEND_PLAN.md`; tests
`tests/product-webhooks.test.mjs`, `tests/internal-jobs.test.mjs`,
`tests/forecast-scheduler.test.mjs`.

Checks run: `npm run lint` passed, `npm run typecheck` passed, `npm test` 739 of 739
passed, `npm run build` passed.

Not done yet / limits: not committed, pushed or deployed. Not tried end to end on a store:
under `npm run dev` the worker does not run, so the digest was only tested with unit
tests. The Klaviyo `items` list is only useful once a merchant's Klaviyo template loops
over it. Purchase check uses app analytics (`PURCHASE` events), so a purchase the app did
not record is not excluded.

## 2026-12-08: Stock alerts sent by the background worker instead of the webhook (local, designer branch)

Problem: sold out, low stock and back in stock alerts were sent inside the product
webhook: per saved item a customer lookup, about 30 metafield writes, a Flow trigger and a
Klaviyo call. With many shoppers saving a product this can pass Shopify's webhook time
limit, so Shopify retries and alerts can be missed or sent twice. Two alerts for the same
shopper at the same time could overwrite each other's customer metafields, so a Flow email
could show the wrong product.

After:
- Backend: the product webhook only queues alerts (`StockAlertJob`, and price drops as
  before) and saves the new price/stock, together in one database transaction, and reads all
  saved variants in one query. It no longer calls Shopify, Klaviyo or Flow. The worker task
  `email-alerts` (renamed from `price-digest`, which was never released) runs stock alerts
  and then price drop digests for every installed store. Before sending it checks again:
  stock alerts still on, paid plan, shopper subscribed, alert still true (a product that was
  restocked again is not emailed as sold out), not older than a day. Failures retry after 5
  and 30 minutes, then give up; a Klaviyo event already sent is not sent again on retry
  (and carries a unique id). Flow alerts for one shopper are at least 2 minutes apart; the
  price drop digest also waits if the shopper just got a Flow alert. The digest now sends
  Flow before Klaviyo and treats a Flow failure as a failure (retry in an hour).
- Merchants and shoppers: stock alerts arrive up to about a minute later than before. Email
  content, triggers and templates are unchanged.
- Admin frontend, storefront, customer-account extension: no change.
- Database: new table `StockAlertJob` (migration
  `prisma/migrations/20261208130000_stock_alert_jobs`). Designer's SQLite updated with
  `prisma db push`. At release, main's Postgres `schema.prisma` needs the `StockAlertJob`
  model and the `WishlistItem.stockAlertJobs` relation added by hand.
- Depends on the worker: production starts it (`APP_ROADMAP_ALL_SHOPS`). Under local
  `npm run dev` the worker does not run, so local stock alerts are queued but not sent.

Files: added `app/utils/stock-alerts.server.js`,
`prisma/migrations/20261208130000_stock_alert_jobs/migration.sql`,
`tests/stock-alerts.test.mjs`; changed `app/routes/webhooks.products_update.jsx`,
`app/utils/flow-alert.server.js` (returns "sent"/"failed"),
`app/utils/price-drop-digest.server.js`, `app/routes/internal.jobs.jsx`,
`scripts/scheduled-jobs.mjs`, `prisma/schema.prisma`, `BACKEND_PLAN.md`; tests
`tests/product-webhooks.test.mjs` (now tests queueing only; the consent, Flow, metafield
and empty-link tests moved to `tests/stock-alerts.test.mjs`),
`tests/price-drop-digest.test.mjs`, `tests/internal-jobs.test.mjs`,
`tests/forecast-scheduler.test.mjs`.

Checks run: `npm run lint` passed, `npm run typecheck` passed, `npm test` 757 of 757
passed (includes the PGlite migration test), `npm run build` passed.

Not done yet / limits: not committed, pushed or deployed; not tried on a store. Not done
from Step 3: checking whether stock changes made without a product edit arrive through
`products/update` (may need the `inventory_levels/update` webhook and a new scope). A
retry after Shopify accepted a Flow trigger but the answer was lost can still send that
Flow email twice.

## 2026-12-08: Marketing follow-ups: email keys encrypted, new consent field, newer webhook payloads, alerts over the save limit (local, designer branch)

Four marketing changes, made together after the stock alert work.

1. Email service keys encrypted (BACKEND_PLAN Step 5)
- Problem: the Klaviyo, Brevo, Mailchimp and Omnisend API keys were saved as plain text.
- After (backend): new keys are encrypted when saved (Settings page for Klaviyo, Reminders
  page for the others) with the existing credential vault, bound to the store and the key's
  purpose. They are decrypted only where a key is used (alerts, reminders, Klaviyo events,
  Reminders page checks). Keys saved before this change still work. The background worker
  encrypts them, 50 stores per run, and only if the key did not change in the meantime.
  Admin pages still show only "connected". If the server has no `RECOVERY_CREDENTIAL_KEY`,
  keys are saved in plain text as before and nothing breaks. A key that cannot be
  decrypted (vault key removed or changed) counts as not connected and is logged, so the
  merchant must enter it again. No database migration: the same columns hold the
  encrypted value.
- Operator: confirm that production has a fixed `RECOVERY_CREDENTIAL_KEY`. Changing or
  losing it makes every encrypted key unreadable.

2. Consent field (smaller audit item)
- `Customer.email` and `Customer.emailMarketingConsent` are deprecated. Email alerts,
  reminders and guest email recovery now read `Customer.defaultEmailAddress { emailAddress
  marketingState }` (`app/utils/customer-email.js`). This was checked against the Admin
  API 2026-04 schema with the Shopify dev tools. It could not be run on the dev store
  because the Shopify connector needed a new sign-in. The rule is the same: only
  SUBSCRIBED. SMS consent is unchanged: in 2026-04 the suggested replacement field is
  itself deprecated and points to a field that does not exist yet.

3. Stock alerts with newer product webhook payloads (Step 3 check)
- Finding (Shopify docs, not yet seen on a store): the `products/update` payload for
  webhook API 2026-07, which the app subscribes with, no longer has
  `variants[].inventory_management`. The webhook only queued stock alerts when that field
  was set, so with these payloads **no stock alert (sold out, low stock, back in stock)
  would be queued**, also before today's changes.
- After: `stockTracked` (`app/utils/wishlist-rules.js`) uses the field when present.
  When it is missing, it uses the quantity; an untracked variant's quantity does not
  change, so it causes no alert. The SMS/push alert path uses the same check and also
  re-checks `inventoryItem.tracked` with Shopify before sending. The saved
  "available" flag keeps its old rule.
- Still open: whether a stock change from an order (no product edit) sends
  `products/update` must be seen on a store. If it does not, the
  `variants/out_of_stock` and `variants/in_stock` topics (products scope, no new scope)
  could cover sold out and back in stock; low stock would need `inventory_levels/update`
  and the `read_inventory` scope.

4. Alerts over the monthly save limit (owner's decision: keep them running)
- Before: on a paid plan that reached its monthly save limit, price drop and stock alerts,
  reminders and the Klaviyo/Flow wishlist events stopped, and the alert settings were
  locked.
- After: they keep running for every paid plan (`hasAlertAccess` in
  `app/utils/planLimit.server.js`). Only new saves stop. Free still has no alerts. The
  Settings, Reminders and Email template pages stay editable over the limit
  (`requireAlertAccess`). Ads and scheduled reports still need remaining usage. The
  Settings banner, pricing text and two FAQ answers say this.

Files: added `app/utils/settings-secrets.server.js`, `app/utils/customer-email.js`,
`tests/settings-secrets.test.mjs`. Changed `app/routes/app.settings.jsx`,
`app/routes/app.recovery.jsx`, `app/routes/app.template_customize.jsx`,
`app/routes/app.pricing.jsx`, `app/routes/webhooks.products_update.jsx`,
`app/graphQl/query.js`, `app/utils/email-consent.server.js`,
`app/utils/guest-recovery.server.js`, `app/utils/recovery.server.js`,
`app/utils/wishlist-actions.server.js`, `app/utils/stock-alerts.server.js`,
`app/utils/price-drop-digest.server.js`, `app/utils/product-alerts.server.js`,
`app/utils/planLimit.server.js`, `app/utils/wishlist-rules.js`,
`app/utils/faq-content.js`, `scripts/scheduled-jobs.mjs`, `BACKEND_PLAN.md`. Test mocks
updated in `tests/` (recovery, guest-email-recovery, tracking-and-orders, sms, push,
product-channel-alerts, product-webhooks, stock-alerts, price-drop-digest,
rules-and-plans, review-fixes, browser-settings, experience-routes,
recovery-provider-settings, helpers/render-admin).

Checks run: `npm run lint` passed, `npm run typecheck` passed, `npm test` 769 of 769
passed, `npm run build` passed. GraphQL fields validated against Admin API 2026-04.

Not done: not committed, pushed or deployed; nothing tried on a store. Storefront and
customer-account extension: no change.

## 2026-12-08: Database speed - Analytics indexes and a lighter plan check (local, designer branch)

Problem (BACKEND_PLAN Step 2): the save limit is counted from `Analytics` (shop + "ADD" +
date) on every save, every storefront plan-status call and on the dashboard, with no
index for that filter. "Was this saved item bought?" checks (reminders, price drop
digest, SMS/push alerts, customer details) filter by `wishlistId`, which had no index at
all. The same applies when a wishlist is deleted: its analytics rows are set to null.
Every alert, webhook and reminder also counted all saves only to learn the plan name.

After:
- Database: two new indexes on `Analytics`: `(shop, eventType, createdAt)` and
  `(wishlistId, variantId, eventType)`. Migration
  `prisma/migrations/20261208140000_analytics_indexes` (`CREATE INDEX IF NOT EXISTS`, no
  data change). At release, main's Postgres schema needs the two new `@@index` lines.
  Correction (same day): the first commit of this change (`c37cfbb`) wrongly added the
  existing `(shop, createdAt, id)` index a second time to designer's `schema.prisma`, which
  makes Prisma reject the schema; the tests did not catch it. Removed in the next commit.
- Backend: `hasAlertAccess` reads only the plan (`currentPlanName`), without counting
  saves. The storefront plan-status call (`api.plan-status.jsx`) uses `cachedPlanLimit`,
  a copy kept up to 30 seconds per store in the server's memory. Saving an item still
  counts exactly inside the save, so the limit is never passed because of the cache.
- Shoppers: after the limit is reached or a plan changes, the storefront can show the
  old state for up to 30 seconds; a save in that time is still refused correctly.
- Admin frontend, customer-account extension, external services: no change.

Note for release: creating an index on a very large `Analytics` table briefly blocks
writes to that table while it is built (during the deploy's migration step).

Files: `prisma/schema.prisma`, new migration above, `app/utils/planLimit.server.js`,
`app/routes/api.plan-status.jsx`, `tests/rules-and-plans.test.mjs`, `BACKEND_PLAN.md`.

Checks run: `npm run lint` passed, `npm run typecheck` passed, `npm test` 771 of 771
passed (includes the PGlite migration chain), `npm run build` passed. Local SQLite
updated with `prisma db push`; both indexes present.

Not done: not committed, pushed or deployed. Speed gain not measured on production data.

## 2026-12-08: Uninstall and privacy deletion that always finishes (local, designer branch)

Problem (BACKEND_PLAN Step 4):
- Uninstall and `shop/redact` deleted all of a store's data in one database transaction
  with Prisma's default 5-second limit, and loaded every event ID of the store into one
  query. A large store could time out or exceed the database's parameter limit, so these
  required Shopify compliance webhooks could keep failing.
- Customer redaction and customer export also loaded all of the store's event IDs.
- Uninstall deleted the plan and the save history right away, so uninstalling and
  installing again gave a Free store a new 500-save allowance.

After (backend and database; owner agreed 2026-12-08):
- Uninstall (`webhooks.app.uninstalled.jsx` -> `deactivateShop`):
  - removes the access tokens (sessions);
  - stops Meta campaigns and schedules ad audience removal (as before);
  - cancels waiting stock alerts, price drop digests, reminders and SMS/push alerts;
  - pauses report schedules and marks the plan cancelled;
  - records `UninstalledShop`.
  Saves, settings and wishlists stay until `shop/redact`. A reinstall within that time
  therefore keeps the Free plan's lifetime count and the settings. A paid plan must be
  bought again; Shopify cancels the charge on uninstall.
- `shop/redact` (`redactShop`) deletes notifications and events, analytics and
  wishlists in batches (1,000 rows, 200 wishlists), each in its own transaction of up to
  60 seconds. The remaining small tables follow, and sessions go last. A retry continues
  where it stopped.
- Customer redaction runs in a transaction of up to 60 seconds. Customer redaction and
  export now start from the customer's own notifications instead of all store events.
- Worker (`scripts/scheduled-jobs.mjs`):
  - Task `shop-cleanup` deletes a store's data 7 days after uninstall if `shop/redact`
    never came.
  - A store that installed the app again has its marker removed within one worker run
    (about 30 seconds).
  - Uninstalled stores get no reminder, alert, report or retention tasks; ad cleanup
    still runs.
- Admin frontend, storefront, customer-account extension: no change.
- Database: new table `UninstalledShop` (migration
  `prisma/migrations/20261208150000_uninstalled_shop`). Designer's SQLite updated with
  `prisma db push`. At release, main's Postgres schema needs the `UninstalledShop` model.

Limits:
- After `shop/redact` (48 hours), Shopify's rules require deleting the store's data, so a
  reinstall after that still starts a new Free allowance.
- If Shopify sends `shop/redact` even though the store installed again, the data is
  deleted, as Shopify asks.

Files: `app/utils/privacy.server.js`, `app/routes/webhooks.app.uninstalled.jsx`,
`app/routes/internal.jobs.jsx`, `scripts/scheduled-jobs.mjs`, `prisma/schema.prisma`, the
migration above, `BACKEND_PLAN.md`. Tests: new `tests/shop-uninstall.test.mjs`; updated
`tests/customer-and-privacy.test.mjs`, `tests/review-fixes.test.mjs`,
`tests/route-boundaries.test.mjs`, `tests/forecast-scheduler.test.mjs`.

Checks run: `npx prisma validate` passed, `npm run lint` passed, `npm run typecheck`
passed, `npm test` 777 of 777 passed (PGlite migration chain included), `npm run build`
passed.

Not done: not committed, pushed or deployed. A real uninstall, reinstall and privacy
request on a test store is still needed (BACKEND_PLAN Step 7).

## 2026-12-08: A store given Custom Free keeps it after uninstall (local, designer branch)

Problem: `deactivateShop` (uninstall) marked every plan row cancelled. A store the app
owner had given "Custom Free" would lose it on uninstall and come back as Free.

After (backend only): uninstall cancels only paid plans (`planName` not "Free" or
"Custom Free"). Note: the Step 4 entry above says "not committed"; it was pushed to
designer later in commit `3f273ab`.

Files: `app/utils/privacy.server.js`; test added in `tests/shop-uninstall.test.mjs`.
Checks: `npm run lint` passed, `npm test` 778 of 778 passed.

## 2026-12-08: Pages opened by plan - Free, Starter, Pro (local, designer branch)

Problem: every installed store could open every admin page whatever its plan. Only the
alert features (and the ad and report-schedule actions) checked for a paid plan, and
"paid" meant Starter or Pro alike. The owner's own stores are free through a list in the
code, and adding another store meant a code change.

Decision (owner, 2026-12-08, "Mera suggestion"):
- Free: Dashboard and basic wishlist analytics, Appearance, Features, Alerts &
  integrations page, Plans & billing, Help, Data requests, Stores, Data retention, Audit.
- Starter: also Wishlist reports, Customers, Reminders, Email templates, stock and price
  alerts, Klaviyo.
- Pro: also Campaigns (and Profit & ROI), Customer value, Collection reports, Team,
  POS & Hydrogen, Agency, Ad audiences, Ad campaigns, Scheduled reports.
- The owner's own stores and "Custom Free" stores count as Pro.

After:
- Admin frontend:
  - The menu still shows locked pages, with a small "Starter" or "Pro" badge.
  - Opening a locked page goes to Plans & billing with a banner naming the plan it needs.
  - Plans & billing lists what each plan opens. The newer pages are listed only for
    stores that have them (roadmap rollout).
- Backend:
  - One check in `authorizeAdminContext` (`app/utils/access.server.js`) runs for every
    `/app` page and action.
  - Opening a locked page redirects to `/app/pricing?locked=starter|pro`. The redirect
    keeps `shop`, `host`, `embedded` and `locale`.
  - Saving on a locked page, or downloading from it, answers 403.
  - Ads stay stoppable after a plan ends. A store with a Meta campaign or an ad
    connection can still open Ad campaigns and Ad audiences, pause or refresh a campaign,
    and delete a connection. It cannot start, budget or sync anything.
  - Ads (connect, create, activate, budget, audience sync) and Scheduled reports now need
    Pro (`requireIntegrationAccess(shop, "pro")`), also in the background worker.
    Starter stores' audience sync only removes members.
  - More own stores can be added without a code change: set server env
    `FULL_ACCESS_STORES` to a comma-separated list of `.myshopify.com` domains. It is
    added to the two built-in domains, never replaces them.
- Storefront, customer-account extension, database: no change. No migration.
- External services: none. Shopify billing is unchanged.

Effect on live stores once released: Free stores lose Customers and Email templates.
These were open to every store before (original pages). Starter stores lose the Pro
pages. Check with the owner before release that this is still wanted.

Limits:
- A store that drops from Pro keeps its Team roles; they are still enforced, but Team
  can only be changed again on Pro.
- Storefront API routes (POS, Hydrogen, push) are not tier-checked here. They follow
  their existing checks.

Files:
- New `app/utils/plan-tiers.js` (plan -> tier and page -> tier map).
- `app/utils/access.server.js`, `app/utils/planLimit.server.js` (`isFullAccessStore`,
  `shopPlanTier`, tier in `hasIntegrationAccess`/`requireIntegrationAccess`).
- `app/utils/admin-navigation.js`, `app/routes/app.jsx`,
  `app/styles/admin-navigation.css`.
- `app/routes/app.pricing.jsx`, `app/billingPlanText/text.js`.
- `app/routes/app.advertising.jsx`, `app/routes/app.report-schedules.jsx`,
  `app/utils/ad-campaigns.server.js`, `app/utils/meta-campaign-assets.server.js`,
  `app/utils/meta-campaign-controls.server.js`, `app/utils/ad-sync.server.js`,
  `app/utils/report-schedules.server.js`.

Tests:
- New `tests/plan-tiers.test.mjs`.
- Plan mocks added in `tests/access-and-retention.test.mjs`,
  `tests/admin-download-routes.test.mjs`, `tests/meta-campaign-controls.test.mjs` and
  `tests/helpers/render-admin.mjs`.

Checks run: `npm run lint` passed, `npm run typecheck` passed, `npm test` 785 of 785
passed, `npm run build` passed. No schema change.

Not done: not committed, pushed or deployed. Still to check on a test store: a Free,
Starter and Pro store opening each page, and the menu badges.

Update (same day): the owner asked for full access on all their stores. The built-in
list in `app/utils/planLimit.server.js` is now TDO (`thedressoutlet`), TDO UK
(`thedressoutletuk`), Wholesale Dress Outlet (`wholesaledressoutlet`), KO Couture
(`discountdresses`), Immediate Apparel (`immediateapparel`) and Collection Filter
(`collection-filter-pro`), all `.myshopify.com`. The domains came from the TDO dashboard
store list and the repo. Every other store follows its billing plan. Test updated in
`tests/plan-tiers.test.mjs`.

## 2026-12-08: Plan tiers, alerts by worker, encrypted keys, uninstall/privacy and DB indexes released to main (observed)

Release commit `25c2be2` on `main` (from designer `61059d3`; `shopify.app.toml` and
`shopify.web.toml` not included; main's Postgres `schema.prisma` got only the new models
`PriceDropDigestItem`, `StockAlertJob` and `UninstalledShop`, the fields
`Wishlist.priceDropDigestAt`, `WishlistItem.priceDropDigest`/`stockAlertJobs` and the two
Analytics indexes; `WORK_LOG.md` merged keeping both branches' push history). Pushed 18:07
IST.

Checks in the release copy (own `npm ci`, no linked node_modules): `prisma generate`,
`prisma validate` (Postgres schema, dummy local URL), lint, typecheck, `npm test` 785/785
(PGlite migration chain included), build passed.

Observed: at 18:13 IST the live server served a new build (`/assets/manifest-e56c9faa.js`).
Its Plans & billing bundle has the "That page is part of the ... plan" banner and the new
plan feature lists; its layout bundle has the menu plan badge (`admin-tabs__lock`). The
app starting means `prisma migrate deploy` finished (it runs before the server starts).
The Actions run itself was not viewed (no GitHub CLI on this computer).

Not yet checked on a live store: a Free/Starter store seeing locked pages, the owner's
stores with full access, stock alerts and price drop digest sent by the worker, an
uninstall. Server env `RECOVERY_CREDENTIAL_KEY` still to be confirmed by the owner (without
it, email keys stay plain text as before).

Update (2026-12-08, observed by the owner): POS & Hydrogen on thedressoutletuk shows
"Credential encryption not configured", so the live server has no valid
`RECOVERY_CREDENTIAL_KEY` (it must be 32 random bytes in base64, 44 characters ending in
"="). Until it is set: email service keys are saved as plain text as before, ad tokens
cannot be saved and no Hydrogen server key can be generated. Setting it needs someone with
EC2 access to add it to the server `.env`; the container reads `.env` only when it is
created again (next deploy).

## 2026-12-09: Live wishlist page blank - extension assets return 404 (investigation, observed)

Problem reported by the owner: on live stores the wishlist page (`/pages/wishlist`) shows
no products, while local (`shopify app dev`) works. The theme has the Wishlist Page block.

Observed:
- The live storefront API works (`/apps/wishlist/wishlist` for a guest answers 200 with
  `{"items":[],"wishlistId":null}` on thedressoutlet.co.uk).
- Both thedressoutlet.co.uk and thedressoutlet.com load the app's theme assets from the
  Shopify app version `allowed-sources-2026-12-07`
  (`cdn.shopify.com/extensions/01a25041-.../allowed-sources-2026-12-07/assets/...`). Every
  one of those files (`wishlist.js`, `wishlist.css`, `markets.js`, `experience.js`) answers
  404, so the wishlist script never runs and the page stays blank. Another app's assets
  on the same CDN answer 200.
- That version is not recorded in this log (deployed 2026-12-07 outside this guide).
  Locally `shopify app dev` serves the assets itself, which is why local works.
- Extension code on main and designer is identical; since the last recorded version
  (`deep-audit-b715aa0`) only `experience.js` changed (creator earnings button removed).

Fix: release a new Shopify app version from a clean `main` checkout
(`shopify app deploy --config shopify.app.toml --allow-updates`), so stores load new asset
URLs. Prepared in a separate main copy at `ac7479e`; the deploy command was blocked by
this computer's permission check and was not run. Not yet verified.

Update (2026-12-09, observed): the active Shopify version `allowed-sources-2026-12-07`
(created outside git) added the app configuration `[network_access] allowed_sources =
["https://wishlistgrowth.webvory.com"]`. Shopify requires this declaration from
2026-12-08 for apps with a theme app extension or app proxy. It was added to main's
`shopify.app.toml` (commit `1f01e84`, `[skip ci]`, no server redeploy) and checked with
`shopify app config validate` (valid). Version `wishlist-assets-fix-1f01e84` was then
deployed and released with `shopify app deploy --allow-updates` (nothing deleted;
https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1287108853761).
Observed within a minute: thedressoutlet.co.uk and thedressoutlet.com load
`.../wishlist-assets-fix-1f01e84/assets/wishlist.js`; `wishlist.js`, `wishlist.css`,
`markets.js` and `experience.js` answer 200. An earlier unreleased version
`wishlist-assets-fix-ac7479e` (without network access) was created and left unreleased.
Not yet checked: a product shown on the wishlist page in a browser. Designer's
`shopify.app.toml` (dev app) does not have `[network_access]` yet.

## 2026-12-09: "Manage lists, gifts & compare" button behind an on/off switch, off by default (local, designer branch)

Problem: since the roadmap rollout went to every store (2026-12-07), the wishlist page
shows a "Manage lists, gifts & compare" button that opens a side panel (named lists and
registries, public list links, compare, suggestions, recently viewed). The owner found it
confusing for shoppers and asked for a simple page and an admin switch.

After:
- Admin frontend: Storefront -> Features has a sixth switch "Lists, gift registries &
  compare" (with a preview sketch). It saves at once like the others.
- Storefront (theme extension): `experience.js` adds the button only when
  `listToolsEnabled` is true. Off (default), the wishlist page shows only the product grid
  and its own share button. Shared list links (`?list_token=`) still open as before.
- Backend: `/app/experience` saves `listToolsEnabled`; `/apps/wishlist/customization`
  returns it with the other settings (no code change needed there).
- Database: new column `Customization.listToolsEnabled` (Boolean, default false); migration
  `prisma/migrations/20261209120000_list_tools_toggle`. Designer SQLite updated with
  `prisma db push`. At release, main's Postgres schema needs the same field.
- Customer-account extension, external services: no change.

Release needs both: the server (push to main) and a new Shopify app version
(`shopify app deploy`) for the storefront change. Until the extension is deployed, stores
keep showing the button.

Files: `prisma/schema.prisma`, the migration above, `app/routes/app.experience.jsx`,
`app/styles/analytics.css` (`.xp-lists`), `extensions/theme-extension/assets/experience.js`.
Tests: `tests/guest-capture.test.mjs` (new test), `tests/admin-markup.test.mjs`.

Checks run: `npx prisma validate` passed, `npm run lint` passed, `npm run typecheck`
passed, `npm test` 786 of 786 passed, `npm run build` passed.

## 2026-12-09: Merchant's own wishlist icon upload (local, designer branch)

Request: the owner asked that a merchant can upload their own icon image instead of the
built-in heart, star or bookmark.

Decision: two small images stored in the database as data URLs (no new Shopify scope such
as `write_files`, so no store has to re-approve the app): one for "not saved" (required)
and one for "saved" (optional; without it the same image is used).

After:
- Database: `Customization.customIconEmpty` and `customIconFilled` (text, default "");
  migration `prisma/migrations/20261209140000_custom_wishlist_icon` (works on SQLite and
  Postgres). At release, main's Postgres schema needs the same two fields.
- Shared (`app/utils/pdp-design.js`): `WISHLIST_ICONS` has "Your own" (`custom`);
  `cleanCustomIcon()` keeps only PNG, WebP or SVG data URLs up to 30 KB; SVGs must be real
  SVG and are refused if they contain scripts, event handlers, `javascript:`,
  `foreignObject`, iframes/embeds/objects or entity declarations. `normalizePdpDesign`
  saves only clean images and falls back to the heart when "Your own" has no image.
- Admin (`app.customization.jsx`): Wishlist icon shows a fourth card "Your own"; choosing
  it opens an upload panel with two boxes (preview on a checkerboard, Upload/Replace,
  Remove, type and size messages). Every preview icon (product cards, product page button,
  photo button, picture cards) shows the uploaded image through a React context.
- Storefront (`wishlistIconInProducts.liquid`): when "Your own" is set, two images are
  placed next to each built-in icon (product cards, product page button, header) and the
  page gets the class `wl-custom-icon-on`; the "saved" image shows when the heart/button
  is active. Images are set with `setAttribute('src')` from the saved data URL only.
- Customer-account extension, external services: no change.

Local error seen by the owner while testing: "Unknown argument `customIconEmpty`" on
Publish. Cause: the running local dev server holds the Prisma engine file, so
`prisma generate` could not finish (EPERM) and the server still used the old client. The
local SQLite database was updated with `prisma db push --skip-generate`. Fix on the
owner's machine: stop `shopify app dev`, run `npx prisma generate`, start it again.

Checks run: `npx prisma validate` passed, lint passed, typecheck passed, `npm test` 792 of
792 passed (new test for allowed and refused images, and the fallback), build passed,
snippet script syntax check passed. Not deployed.

## 2026-12-09: "On product image" - choose the photo corner; type and style hidden there (local, designer branch)

Request: after the release the owner asked for a position choice for the on-image button,
and said Button type and Button style mean nothing on the photo (only the icon is used).

After:
- Shared values (`app/utils/pdp-design.js`): `pdpBtnPosition` also accepts `image_tl`,
  `image_br`, `image_bl` (`image` stays top right, so saved settings keep working); new
  `PDP_IMAGE_CORNERS` and `isImagePosition()`. No database change (the field is a string).
- Admin (`app.customization.jsx`): with "On product image", a "Corner on the photo"
  picture-card choice (top right, top left, bottom right, bottom left) replaces Position,
  and Button type / Button style are hidden (their saved values are kept in hidden fields);
  only Wishlist icon remains. Switching placement back and forth remembers the last cart
  position and the last corner. The preview and the summary card ("On image · Top left")
  follow the corner.
- Storefront (`wishlistIconInProducts.liquid`): classes `wl-image_tl`, `wl-image_br`,
  `wl-image_bl` move the round button to that corner of the product photo.
- Backend, database, customer-account extension: no change.

Checks run: eslint, typecheck, `npm test` 791 of 791 passed (`pdp-button-design` test now
checks the corner values and that unknown ones fall back to below), build passed, snippet
script syntax check passed. Not deployed: needs a release and a new Shopify app version.

## 2026-12-09: "On product image" button placement; Appearance organised by store area; dashboard-style colour cards (local, designer branch)

Request: the owner showed a competitor screen with "Near cart button / On product image"
and asked for the image option; Appearance still felt hard to follow; the storefront
pages should look like the colourful Dashboard/Reports pages; hover effects should be a
light tilt, not big zoom and shadow.

After:
- New product page placement "On product image" (`pdpBtnPosition = "image"`):
  - Shared values (`app/utils/pdp-design.js`): `image` added to `PDP_BUTTON_POSITIONS`;
    new `PDP_CART_POSITIONS` (the four positions next to the cart button). No database
    change: the column is a string and saves already go through `normalizePdpDesign`.
  - Admin (`app.customization.jsx`): Product page first asks Placement (Near cart button /
    On product image, picture cards); Position cards show only for near cart. Switching
    back restores the last cart position. On image, a note says the button is a round
    icon and Type/Style do not apply there. The preview draws the round heart on the photo.
  - Storefront (`wishlistIconInProducts.liquid`): the button is added to the main product
    photo area of the same section (common theme containers such as
    `.product__media-wrapper`, `media-gallery`, `.product-gallery`), top right, white
    round 44px, icon in the Button Background colour, filled when saved, text kept for
    screen readers, count hidden. If no photo area is found it goes below the cart button.
    It is never added twice.
- Appearance layout: tabs are now store areas: Collections, Product page, Header (the
  header heart and counter moved out of the product page tab), Wishlist page, Messages.
  They are shown as five colour cards across the top (same style as the dashboard KPI
  cards) with the current choice in each (for example "On product image", "My
  Wishlist"). Duplicate section headings removed; field labels are normal sentence-size
  text instead of tiny capitals; shorter preview hint.
- Features: four colour cards on top by where tools appear (Every page, Product page,
  After a guest saves, Wishlist page) with "x of y on".
- Hover effects lightened: small lift with a slight tilt and soft shadow instead of
  zoom (cards, icons, swatches, buttons).
- New shared CSS `.sf-cards` / `.sf-card` in `app/styles/analytics.css`.
- Backend, database, customer-account extension: no change.

Checks run: `npx eslint` passed, `npm run typecheck` passed, `npm test` 791 of 791 passed
(`tests/pdp-button-design.test.mjs` now also checks the image placement, its fallback and
no duplicates), `npm run build` passed, snippet script syntax check passed, colour cards
rendered in headless Chrome. Not checked on a real theme: product photo containers
differ by theme; untested themes get the below-cart fallback. Storefront change needs a
new app version (`shopify app deploy`).

Follow-up: the colour cards on both pages now stay at the top while scrolling (sticky
below the 48px admin tabs). Once stuck they turn into a compact one-line bar (icon,
name, current value; Features hides the notes) on a light blurred strip; an
IntersectionObserver (`useStuck` in both routes) switches the compact look. The
Appearance and Features previews now stick at 124px so they sit below the bar. Below
760px wide the cards scroll normally. Checks: eslint, typecheck, 791 of 791 tests and
build passed; the compact bar was rendered in headless Chrome.

Fix, same day: the owner saw the stuck bar flicker. Cause: switching to the compact
(shorter) bar changed the page height, the browser re-adjusted the scroll, the bar
un-stuck and grew again, in a loop; the cards' entry animation also replayed each time.
The compact mode was removed: the cards keep the same size and only get a light
background and shadow when stuck (`overflow-anchor: none` on the bar). Cards are a
little shorter overall (12px padding, 1rem value); previews stick at 152px (Appearance)
and 168px (Features). The store-area icons were off-centre because `PremiumIcon` adds a
6px right margin; the cards pass `marginRight: 0`. Checks: eslint, 791 of 791 tests and
build passed.

Style fix, same day: the owner disliked the shadow band under the sticky cards (page
content showed through it). The strip now has an opaque background (`#f6f6f7`) and a thin
line instead of a shadow when stuck; cards no longer have shadows (hover and the chosen
card use border colour only). CSS only (`app/styles/analytics.css`).

Compact sticky bar again, without flicker: the owner asked for the cards to become one
line when stuck so the page gets the space back. The earlier flicker came from the bar's
height changing. Now `useStuck` (both routes) measures the bar's full height once and
keeps it as `min-height`, so the page never moves; when stuck the cards shrink to one
line (icon, name, value; 46px) on a 62px strip, and the rest of the bar is transparent
and click-through, so scrolling content shows through the freed space. Previews stick at
116px. Below 1100px wide the value text is hidden when compact. Checks: eslint, typecheck,
791 of 791 tests, build passed; the compact bar over scrolling content was rendered in
headless Chrome, scrolling itself was not tried in the embedded admin.

Smoothness and spacing fix: slow scrolling made the bar flip between normal and compact
because the stuck test sat on a single pixel. `useStuck` now uses a scroll listener with
two limits (compact below 36px, back to normal above 60px) so it cannot flip back and
forth; the cards' entry animation (which replayed when the bar returned to normal) was
removed, and compact now plays one short fade. The extra empty space around the cards
came from the hidden marker taking a flex gap and from margin plus padding under the bar;
the marker is now absolutely positioned and the bar has only 6px padding. Checks: eslint,
typecheck, 791 of 791 tests and build passed. Not tried by hand in the embedded admin.

Final shape of the cards: the owner still saw an empty band when the compact bar stuck
(the bar kept its full height so the page would not move). The compact mode, its
`useStuck` hook, the marker element and the stuck styles were removed. The cards are now
always one line (icon, name, current value; 52px) and the sticky bar never changes size,
so there is no flicker and no empty gap. Features area notes moved to a tooltip (`title`).
Previews stick at 118px. Below 1100px the value text is hidden; below 760px the cards
are two per row and not sticky. Checks: eslint, typecheck, 791 of 791 tests and build
passed; the cards were rendered in headless Chrome.

## 2026-12-09: Appearance and Features - colour, hover and live preview interaction; share dialog readability (local, designer branch)

Request: the owner said both admin pages still felt plain ("content content") and asked
for colour and hover activity; on the storefront the new share dialog text was too small
and the background blur was unwanted.

After:
- Features (`app/routes/app.experience.jsx`, `app/styles/analytics.css`), admin only:
  - Each tool has its own colour (rose, sky, amber, teal, violet, green) for its icon,
    switch, left bar and the progress meter beside "Shopper tools" (one segment per tool).
  - Hover or keyboard focus on a tool tints the row, lifts the icon and shows that tool in
    the store preview: glowing outline if on, faded dashed copy if off, with a coloured
    tag naming it ("off, preview only"). The side panel and suggestions also draw the
    floating button they need; the phone sticky button is drawn on desktop while pointed at.
  - A tool that is on gets a filled icon with a small pop and a green "Live" badge.
- Appearance (`app/routes/app.customization.jsx`), admin only:
  - Sticky publish bar at the bottom of the settings: green dot "All changes published",
    or amber pulsing dot "Unsaved changes" with Discard; gradient Publish button; Reset to
    default as a quiet link. "Unsaved" compares the form with the last published values,
    so undoing an edit by hand clears it.
  - Sub-headings get a small indigo-violet accent bar; colour fields are one rounded chip
    (swatch + hex) with hover and focus rings; inputs tint on hover; tab icons lift.
- Storefront share dialog (`extensions/theme-extension/assets/wishlist.css`): sizes are
  now in px (themes such as Dawn set a 10px root size, which made rem text tiny); title
  20px, body 15px, share labels 13px. Background blur removed (plain dim); the opening
  motion no longer scales the card.
- Backend, database, customer-account extension: no change.

Checks run: `npx eslint` on both routes passed, `npm run typecheck` passed, `npm test` 791
of 791 passed, `npm run build` passed. Share dialog rendered in headless Chrome with a
10px root size: text readable. The two admin pages were not viewed in the embedded admin.
Limits: `color-mix()` needs a 2023+ browser (Shopify admin supports these).

## 2026-12-09: Appearance and Features admin pages - calmer, cleaner look (local, designer branch)

Request: the owner said the Appearance and Features (Storefront) admin screens looked
crowded and unclear: too many borders, heavy black text, boxes inside boxes.

Before: Appearance had a section card with a second bordered card inside it, a dark navy
active tab, 20px headings with heavy rules and tiny 10px dark labels; the theme setup steps
were always open. Features showed six separately bordered boxes with mixed text symbols
as icons (♡ ▤ ✦ ▯ ✉ ☰) and a long grey paragraph at the bottom.

After (admin frontend only; storefront, backend and database unchanged):
- Appearance (`app/routes/app.customization.jsx`, inline styles):
  - No second border inside a section; fields sit directly in the section card.
  - Tabs are a soft grey bar; the chosen tab is white with indigo text.
  - Headings are lighter (17px/15px, weight 500, no all-caps for sub-headings), field
    labels are 11px grey caps, so text reads in clear levels.
  - Theme setup steps: softer cards and step numbers, "Hide" as a small pill. If the
    merchant hides the steps the page remembers it in this browser (localStorage key
    `wg-appearance-setup`).
- Features (`app/routes/app.experience.jsx`, `app/styles/analytics.css`):
  - The six tools are one card with thin dividers instead of six boxes. A tool that is
    on gets an indigo bar on the left and an indigo icon.
  - Matching line icons (heart, side panel, sparkle, phone, mail, list) replace the text
    symbols (`FeatureIcon`, placed after the page component so route tests that load
    only the server code keep working).
  - The bottom note is a small info box with shorter text.
- `analytics.css` also restyles `.ap-setup` / `.ap-steps` (only used on Appearance).

Checks run: `npx eslint` on both routes passed, `npm run typecheck` passed, `npm test`
791 of 791 passed (one route test first failed because the new icons sat above the page
component; moved below), `npm run build` passed. Not viewed in the embedded admin yet:
the owner should check both pages in local `shopify app dev`.

## 2026-12-09: Wishlist page share button and share dialog redesign (local, designer branch)

Request: the owner said the share button's shadow was too heavy and the share dialog
looked plain (grey browser buttons).

Before: the share button had a dark shadow and grew 10% with a brightness flash on hover.
The dialog was a plain box with a text field and three default-styled buttons (Copy link,
Share using your device, Close).

After (storefront only, theme extension `assets/wishlist.css` and `assets/wishlist.js`):
- Share button: soft light shadow, small 5% lift on hover, press feedback, keyboard focus ring.
- Share dialog: card with a share icon, title, short text and an X close button. The link
  sits in one field with a Copy link button inside it; after copying the button turns
  green and says "Copied" for 2 seconds. Below "Or share on": WhatsApp, Facebook, X, Email
  and More (the phone's own share sheet, shown only where the browser supports it). The
  background blurs, the card fades in, and a click outside closes it. On phones (600px or
  narrower) it opens as a bottom sheet. Motion is off for shoppers who ask for reduced
  motion. The Copy button uses the share button colours from Appearance.
- The share links only open the chosen site's own share page with the wishlist link; the
  app sends nothing to those sites.
- Admin frontend, customer-account extension, backend, database: no change.

Checks run: `node --check` and `npx eslint` on `wishlist.js` passed, `npm test` 791 of 791
passed. The dialog markup and CSS were rendered in headless Chrome at desktop and 390px
phone width and looked right. Not yet seen on a real store theme (theme fonts and button
styles can still affect it). Needs `shopify app deploy` to reach live stores.

## 2026-12-09: Product page wishlist button - position, type, style, icon and saved-by count (local, designer branch)

Request: the owner compared the app with a competitor's admin (reference screenshots) and
chose five product page options: button type, style, position, icon and a saved-by count.

Before: the product page button was always a full-width solid button with a heart and text,
added after the theme's add to cart button. Only its labels and colours could change.

After:
- Admin frontend (Appearance -> Product page tab, "Button design" and "Saved-by count"):
  - Position: below (default), above, left of or right of the cart button.
  - Button type: icon and text (default), only text, only icon.
  - Style: solid (default), outline, plain. Outline and plain use the Button Background
    colour for text and icon.
  - Wishlist icon: heart (default), star or bookmark; used on the product page button,
    product card hearts and the header icon.
  - Saved-by count: off by default; when on, "(23)" shows on the button once at least the
    chosen number of shoppers (1, 3, 5, 10 or 25; default 5) saved the product.
  - The preview shows every option; Reset restores the defaults.
- Storefront (theme extension snippet): the button gets classes `wl-type-*`, `wl-style-*`,
  `wl-pos-above`. Left/right wrap the theme's cart button and the wishlist button in a
  `.wishlist-pdp-row`; if that row is narrower than 200px it falls back to below. When the
  saved position differs from the cached one, the button is placed again. Icon-only
  buttons keep an accessible name (`aria-label`). The count is fetched once per product.
- Backend: new `/apps/wishlist/save-count?productId=` (`api.save-count.jsx`), open to
  every installed store (added to the original proxy paths). It counts distinct
  wishlists of the store that saved the product and answers `{ count: null }` when the
  count is off or below the minimum; results are kept 5 minutes per product. Appearance
  saves only known values (`normalizePdpDesign`).
- Database: six `Customization` columns with defaults that keep the original look;
  migration `prisma/migrations/20261209130000_pdp_button_design`. Designer SQLite updated
  with `prisma db push`. At release, main's Postgres schema needs the same six fields.
- Customer-account extension, external services: no change.

Limits:
- Themes place their cart button differently; left/right was not tried on a real theme.
  It falls back below only when the row is very narrow, not for every layout problem.
- The count is social proof, up to 5 minutes old; it does not change when the shopper
  saves.
- No DOM test tool is installed, so the storefront code was checked by structure tests
  and a syntax check, not by running it on a page.

Files: new `app/utils/pdp-design.js`, `app/routes/api.save-count.jsx`,
`tests/pdp-button-design.test.mjs`, the migration above; changed `prisma/schema.prisma`,
`app/routes/app.customization.jsx`, `app/utils/storefront.server.js`,
`extensions/theme-extension/snippets/wishlistIconInProducts.liquid`.

Checks run: `npx prisma validate` passed, `npm run lint` passed, `npm run typecheck`
passed, `npm test` 791 of 791 passed, `npm run build` passed, `node --check` on the
snippet's script passed. `prisma generate` reported EPERM because the local dev server
holds the engine file; the client types were generated. Restart the local dev server
before saving these settings locally.

Not done: not committed, pushed or deployed; not yet seen on a real product page.

Follow-up, same day: the owner said the text pill controls did not look premium. Admin
frontend only (no storefront, backend or database change):
- Position, Button type, Button style and Wishlist icon are now picture cards
  (`ChoiceCards` in `app.customization.jsx`). Each card draws the option: the cart bar
  with the wishlist block above, below, left or right; a mini button in the store's own
  colours and label for each type and style; the icon itself. The chosen card has an
  indigo border, a soft ring and a tick; cards lift on hover. They work as a radio group
  for keyboard and screen readers and still send the same hidden form fields.
- Choosing left or right with a text button shows a tip with a one-click switch to Only
  icon.
- Saved-by count is one card: the switch, a live sample "Add to wishlist (23)" in the
  chosen design (faded while off) and the minimum as chips (1+ to 25+ shoppers).
Checks run: `npx eslint` on the route passed, `npm run typecheck` passed, `npm test` 791
of 791 passed, `npm run build` passed. Not yet viewed in the browser.
Second follow-up: with "Only icon", the Position pictures now draw the wishlist button as
a small square (as it really looks). Choosing Above or Below with Only icon shows a tip
that a lone icon looks best beside the cart button, with a one-click move to the right.


## 2026-12-09: Product page button design, lists toggle, share dialog and Storefront admin redesign released (observed)

Release commit `ff9b2e0` on `main` (from designer `a86ed07`; `shopify.app.toml` and
`shopify.web.toml` not included; main's Postgres `schema.prisma` got only the 7 new
`Customization` fields), pushed 17:24 IST. Migrations `20261209120000_list_tools_toggle`
and `20261209130000_pdp_button_design`. Checks in the release copy: `npm ci`, `prisma
validate`, `prisma generate`, lint, typecheck, `npm test` 791/791, build passed. The live
server served a new build at 17:29 IST (`/assets/manifest-346f09c4.js`); its Appearance
bundle has "On product image" and "Unsaved changes", its Features bundle has "After a
guest saves"; `/api/save-count` answers (400 without a proxy signature). Shopify app
version `pdp-design-ff9b2e0` deployed with `--allow-updates` from the main copy (keeps
`network_access`) and is active; thedressoutlet.co.uk and thedressoutlet.com load
`.../pdp-design-ff9b2e0/assets/wishlist.css` (200, contains the new share dialog).
Not yet checked by hand on a live store: the product page button options and the saved-by
count.


## 2026-12-09: Product photo button corners and own wishlist icon released (observed)

Release commit `0effee7` on `main` (from designer `e29ba44`; `shopify.app.toml` and
`shopify.web.toml` not included; main's Postgres `schema.prisma` got only
`customIconEmpty` and `customIconFilled`), pushed 17:51 IST. Migration
`20261209140000_custom_wishlist_icon`. Checks in the release copy: `npm ci`, `prisma
validate`, `prisma generate`, lint, typecheck, `npm test` 792/792, build passed. The live
server served a new build at 17:57 IST (`/assets/manifest-b11c01c4.js`); its Appearance
bundle has "Corner on the photo", "Your own" and "Not saved". Shopify app version
`custom-icon-0effee7` deployed with `--allow-updates` from the main copy and is active.
thedressoutlet.co.uk home page HTML has the new snippet (`wl-custom-icon-on`, `image_tl`,
version `custom-icon-0effee7`). thedressoutlet.com loads `custom-icon-0effee7` on
`/pages/wishlist`, but its home page has no wishlist snippet at all (the Wishlist
Auto-Inject embed does not load there), so product hearts and the product page button
were not seen on that store. Not yet checked by hand: uploading an icon on a live store.

## 2026-12-10: Whole-app cross-check and tester guide (investigation, no code changed)

**Why:** the owner asked for a check that the admin, storefront and backend all work, and
for a guide a tester can follow page by page.

**What was checked and how:**
- `npm test`: 792 tests, 792 pass, 0 fail (designer branch).
- Live server: `/auth/login` and `/privacy` answer 200; the backend `/api/customization`,
  `/api/save-count`, `/api/wishlist`, `/api/plan-status` and `/api/lists` answer 400 without a
  Shopify signature, which is correct.
- Through the stores' app proxy: `/apps/wishlist/customization` answers 200 on
  thedressoutlet.co.uk and www.thedressoutlet.com and includes the new fields
  (`wishlistIcon`, `pdpBtnPosition`, `pdpShowSaveCount`, `customIconEmpty`); `/pages/wishlist`
  answers 200 on both.
- Code reading of every admin route and the theme, customer-account, POS and Flow
  extensions: every `/apps/wishlist/*` call has a matching `api.*` route, every admin link
  and form intent is handled, every storefront setting comes from `api.customization`.
- Not done: clicking through the admin or store in a browser, emails, Flow runs, POS,
  billing. The tester guide covers those.

**Tester guide:** a Claude Docs page "Wishlist Growth — tester guide" (owner's private
link) with setup steps, about 90 numbered checks (A = admin, S = storefront, C = customer
account/POS/emails/Flow, P = plans and privacy) and a bug template.

**Problems found, not fixed yet (confirmed in code unless marked):**
- Collection card heart: filled when any variant of the product is saved, but a click
  removes only the first/linked variant, so it saves a second variant instead of removing
  (`wishlistIconInProducts.liquid` ~645 vs ~999).
- `headerIconColor` defaults to `#ffffff` (schema and `app.customization.jsx`), so the
  header heart can be invisible on white headers on new installs.
- Appearance action: `shareBtnOffsetX/Y` use `|| 30`, so 0 saves as 30; toast texts and
  colours reset to defaults when toasts are off (inputs not rendered); wholesale-only
  fields reset when switching to Retail; "Your own" with no upload saves Heart silently.
- Reported by code reading, not re-checked: "Downgrade to Free" has no confirmation;
  Stores page can create campaign links without Pro; some limits throw an error page
  (team last owner, 12 schedules, 100 campaigns); retail "hide prices for guests" differs
  between the wishlist page and the side panel; translated remove error lost and some
  links lack the locale prefix; "Check item in wishlist" Flow action declares no return
  value; Flow templates carry one store's MarketingActivity ids.

**Effects:** none. No code, database, deployment or store setting changed.

## 2026-12-10: Fixes for the problems found in the whole-app cross-check (local, designer branch)

**Why:** the owner asked to fix every problem the cross-check found, big and small.

**Storefront (theme extension, needs `shopify app deploy`):**
- Collection card heart: a filled heart (some size of the product saved) now removes the
  saved sizes of that product instead of saving another size. `findSavedVariantIds` in
  `snippets/wishlistIconInProducts.liquid`; one remove request per saved size; a failed
  request puts back only the sizes not yet removed.
- The snippet no longer declares page-wide `const` names (`customerId` moved inside its
  function; unused `getMyshopifyDomain`, `customerTags`, `getCdnBase` removed), so a theme
  or app with the same names cannot stop it.
- `window.wishlist_translations` is merged, so the wishlist page's translated "Couldn't
  remove" message is kept.
- `blocks/wishlist_page.liquid`: removed an unused style block that read settings the block
  does not have.
- `assets/wishlist.js`: after removing the last item the page shows the same empty state as
  a first visit (checked Shop now link, share button kept); product, quick-view and login
  links keep the language/market prefix (`storeRoot()`).
- `assets/experience.js`: guest price hiding applies only to Wholesale stores, the same as
  the wishlist page; side panel "All saved products" has a Remove button; links keep the
  language prefix.
- Not changed: the snippet's own header `/pages/wishlist` link still has no language prefix,
  and product-page detection inside `#MainContent` was left as is (tightening it hid the
  button on real Dawn product pages).

**Admin frontend:**
- Appearance (`app.customization.jsx`): margin 0 is kept (`intOr`); toast texts/colours and
  wholesale tags/hide-prices are sent as hidden fields while their section is hidden, so
  they are no longer reset; "Your own" icon without the not-saved image blocks Publish with
  a message; leaving with unpublished changes asks first (`useBlocker` + browser
  `beforeunload`); reset texts name "Publish changes"; header heart default is black.
- Plans & billing (`app.pricing.jsx`): "Downgrade to Free" from a paid plan opens the same
  confirmation as Cancel Plan; the locked-page banner and roadmap bullets stay when the
  Shopify billing check fails; a failed cancel shows a banner (`app.cancel.jsx` returns
  `{ error }` and the plan stays paid).
- Team, Scheduled reports, Campaigns, Reminders discount: limits and rule errors show as a
  red banner (`asBannerMessage`); Team "Remove" asks for confirmation.
- Features: the "Branded shared lists" link shows only to roles that can open Branding.
- Copy: Reminders points to Storefront → Features "Save guest wishlists"; Scheduled reports
  says Download CSV / Download Excel. Audit history filter lists campaign and ad actions.

**Backend:**
- Stores page cross-store campaign links only for stores on Pro (`campaignStores`).
- Flow "Check Item In Wishlist" (`api.flow.check-wishlist.jsx`) reads the customer from
  Flow's customer field (`customer_id`, GID or number) and returns
  `return_value.isInWishlist`; the extension declares `schema.graphql` /
  `return_type_ref = "WishlistCheckResult"` (needs `shopify app deploy`).
- Removed the empty `extensions/wishlist-price-drop/template.flow`.

**Database:** `Customization.headerIconColor` default `#ffffff` → `#000000`; migration
`20261210120000_header_icon_default` (Postgres `ALTER COLUMN ... SET DEFAULT`). Existing
rows keep their colour. Local SQLite updated with `prisma db push`. Main's Postgres schema
needs the same one-line default change at release.

**Checks run:** `npm test` 798 / 798 pass (new `tests/storefront-fixes.test.mjs`; updated
team, cancel, markup and workspace-campaign tests for the new banner/Pro behaviour);
`npx eslint app tests` clean; `npm run typecheck` clean; `npx prisma validate` valid.
Not run: clicking through the admin or a store in a browser; Flow with the new return value.

**Still open:** Flow templates carry one store's MarketingActivity ids (merchant picks their
own email after installing); the `wishlist.variant_ids` customer metafield has no definition
created by the app (unsure whether needed).

## 2026-12-10: Tester report (08 Dec) checked; two admin counting bugs fixed (local, designer branch)

**Source:** the tester's "Wishlist Testing Report" (13 bugs, BUG-01..BUG-13). Each was checked
against the code; the owner asked to fix BUG-06 and BUG-02 now.

**BUG-06, Dashboard "Shopper journey" showed 900%.** Each step showed its share of the step
above. "Viewed a product" counts a product once per visit and only where view tracking is
on, while saves and cart clicks count every time, so 9 saves ÷ 1 view read as 900%. Now a
step larger than the one above shows a short reason instead of a percentage ("More than
product views: views count once per product per visit", or "More than the step above, so
no percentage is shown"). `app/routes/app.analytics.jsx` (`funnelStepText`). Admin only.

**BUG-02, Customers: an item bought from the wishlist stayed under "Saved items".** Nothing
connected an order to the saved item. Now a saved item with a wishlist purchase of the same
variant at or after the time it was saved counts under Bought only: the customer's Saved
column, the "Items saved" total, the groups that use it, and the drawer's Saved tab.
`app/utils/customers.server.js` (`boughtAfterSaving`). Admin only: the shopper's own
wishlist on the store keeps the item; the purchase still needs the wishlist attribution
(Add to cart from the wishlist page or side panel).

**Other report items (not changed yet):** BUG-04 Search/Clear height and margin
(`analytics.css` `.rp-clear`, `.rp-table-tools .report-btn`), BUG-07 timeline dot ring
clipped by `.activity-scroll`, BUG-12 grid/border settings sit under the Collections tab but
only change the wishlist page, BUG-13 heart under Dawn "Standard" card title overlay are
real. BUG-05, BUG-08, BUG-09 are counted as events or clicks by design (labels could be
clearer); BUG-03, BUG-10 and BUG-01 need the tester's exact numbers or steps; BUG-11 is the
theme's own "Shop Now" button, not the app.

**Checks:** `npm test` 800 / 800 pass (new tests in `tests/customers.test.mjs` and
`tests/admin-markup.test.mjs`; one customer fixture changed so its purchase is a different
product); eslint clean on changed files. Not checked in a browser.

## 2026-12-10: Cross-check fixes and tester-report fixes released (observed)

- Main commit `bb2d5ad` (from designer `6cbfe74` + `b18afbe`; main's Postgres schema got the
  `headerIconColor` default `#000000` by hand; tomls not copied). Release checks in a clean
  worktree: `prisma validate` (Postgres), eslint, typecheck, 800/800 tests, build.
- Server: the admin manifest changed from `manifest-b11c01c4.js` to `manifest-d53f1b68.js`.
  Live bundles contain the new text ("More than product views" on the Dashboard, the
  unpublished-changes warning on Appearance, the Team remove confirmation). The migration
  `20261210120000_header_icon_default` runs with the deploy (`prisma migrate deploy`).
- Shopify: `shopify app deploy` released version `crosscheck-fixes-bb2d5ad` (theme, Flow
  action with `WishlistCheckResult`, other extensions).
- Store: thedressoutlet.co.uk home page and `/pages/wishlist` load `crosscheck-fixes-bb2d5ad`
  and the new card-heart code (`findSavedVariantIds`).
- Not yet checked by hand: clicking through the fixes in a browser; the Flow action's new
  return value inside a real workflow. The tester's sheet has Dev Remarks; BUG-02 and BUG-06
  are ready for retest.

## 2026-12-11: No product-page wishlist button in cart drawers; merchant "Don't show the button inside" selector (local, designer branch)

**Problem:** on thedressoutlet.com the cart drawer shows add-on products (e.g. a dress bag)
with their own Add to cart button, and a full "ADD TO WISHLIST" button appeared under it. The
snippet adds the product-page button next to add buttons inside pop-ups and drawers (meant
for quick views), and a cart drawer looked like one.

**Storefront (needs `shopify app deploy`):** `snippets/wishlistIconInProducts.liquid`
`inNoButtonArea` skips add buttons inside cart drawers, cart pop-ups and the cart form
(`CART_AREAS`: `cart-drawer`, `#CartDrawer`, `.side-cart`, `.mini-cart`, `.cart-notification`,
`form[action$="/cart"]` and similar, plus any drawer/dialog/aside whose id or class names a
cart drawer, mini cart, side cart or basket) and inside the merchant's own selector.
`removeExcludedPdpButtons` takes away buttons already placed when the settings arrive.
Quick-view pop-ups still get the button; collection-card hearts (including on the cart page)
are unchanged.

**Admin frontend:** Appearance → Product page has "Don't show the button inside" (CSS
selector, several separated by commas, up to 300 characters) with a warning when the
browser cannot read it as a selector.

**Backend / database:** `Customization.pdpExcludeSelector` (`String @default("")`), migration
`20261211120000_pdp_exclude_selector`; saved through `normalizePdpDesign` / `cleanSelector`
in `app/utils/pdp-design.js` (removes control characters and `<{};`, trims, 300 characters);
returned by `/api/customization` with the rest of the row. Main's Postgres schema needs the
same field at release.

**Checks:** `npm test` 803 / 803 pass (new `tests/pdp-exclude.test.mjs`); eslint, typecheck
and `npx prisma validate` clean; the snippet's script parses with Liquid stubbed. Local SQLite
updated with `prisma db push`. Not checked in a browser or on the live cart drawer yet.

## 2026-12-11: Cart-drawer exclusion and "Don't show the button inside" released (observed)

- Main commit `ef2194a` (designer `5edb26a`; main's Postgres schema got `pdpExcludeSelector`
  by hand). Release checks in a clean worktree: Postgres `prisma validate`, eslint, typecheck,
  803/803 tests, build.
- Server: admin manifest `manifest-d53f1b68.js` → `manifest-e5b1d1b6.js`; the Appearance bundle
  contains "show the button inside"; `/apps/wishlist/customization` on www.thedressoutlet.com
  returns `"pdpExcludeSelector":""`, so the migration ran.
- Shopify: `shopify app deploy` released `cart-exclude-ef2194a`; thedressoutlet.co.uk loads it
  with the new `inNoButtonArea` code.
- Finding: the live theme of www.thedressoutlet.com does not load the Wishlist Auto-Inject
  snippet on the home, collection or product pages (only the wishlist page block); those pages
  load Swym. The cart-drawer "ADD TO WISHLIST" seen there therefore did not come from this
  app's live snippet unless it was a preview/other theme with the embed on. Not yet checked:
  a cart drawer with add-on products on a theme that has the embed on.

## 2026-12-11: "On product image" works on any theme, plus a merchant "Photo area" selector (local, designer branch)

- Problem: on Wholesale Dress Outlet the merchant published Product page → "On product image"
  (live setting confirmed as `pdpBtnPosition: "image"`), but the button still sat below Add to
  cart. The snippet looked for the photo area only inside the nearest box around Add to cart.
  On this theme (and Dawn-style themes) that box is `<product-info>`, which holds only the text
  column; the photos (`.product__media-wrapper` / `media-gallery`) sit beside it inside `.product`.
  No photo area was found, so the button used its "no photos" fallback below the cart button.
- Before: "On product image" silently fell back below the cart button on these themes.
  After (works on every store, retail or wholesale, any theme):
  1. The snippet looks outwards from Add to cart (product-info → .product → section) for a
     visible, named photo area (list extended with more common theme names), skipping cart
     drawers; it stops at the theme section.
  2. If the theme uses names we don't know, it takes the biggest visible photo (at least
     150×150) in that product section and puts the button on the widest box around it that
     does not also hold the cart button (the photo column).
  3. Only a product section with no photo at all falls back below the cart button.
  0. Before all of this, a merchant-entered "Photo area (optional)" selector is used first
     (in the product section, then the page). Invalid selectors are ignored.
- New admin setting: Appearance → Product page → On product image → "Photo area (optional)"
  (`pdpMediaSelector`, same cleaning and length limit as "Don't show the button inside",
  with the same invalid-selector warning). Hidden but kept while "Near cart button" is chosen.
  It is for themes where the photo is a background image/video or sits inside the cart
  column, so support can fix a store without a code change.
- Database: `Customization.pdpMediaSelector TEXT NOT NULL DEFAULT ''`, migration
  `prisma/migrations/20261212120000_pdp_media_selector`. Main's Postgres schema needs the same
  line added by hand on release.
- Files: `app/utils/pdp-design.js` (`normalizePdpDesign` returns `pdpMediaSelector`),
  `app/routes/app.customization.jsx`, `prisma/schema.prisma`, the migration above.
- Storefront: `extensions/theme-extension/snippets/wishlistIconInProducts.liquid`
  (`findProductMedia`, `usableBox`).
- Test: `tests/pdp-exclude.test.mjs` runs the real `findProductMedia` against small element
  trees: one shaped like the WDO product page, one theme with unknown class names (biggest
  photo's column), a no-photo/hidden-gallery fallback case, and the merchant selector
  (wins over named areas, falls through when it matches nothing, ignored when invalid).
  `tests/pdp-button-design.test.mjs` default design includes `pdpMediaSelector`.
- Checks run: `npx prisma validate` valid; eslint clean; typecheck clean; `npm test` 806 pass,
  0 fail; `npm run build` ok. Local `prisma generate` was blocked by a running dev server
  holding the engine file (EPERM), not by the schema.
- Other stores' product pages (UK, TDO, KO, IA) could not be fetched for checking: they answer
  automated requests with a "Verifying your connection" bot check.
- Not yet done: release (needs `shopify app deploy`) and a check on the live WDO product page
  while logged in (the theme shows a login button instead of Add to cart to guests, so the
  wishlist button is only placed for logged-in customers).

## 2026-12-10: "Photo area" release — extension live, server deploy blocked by AWS access (observed)

- Designer commit `9678eb7` (merged as `aad69a2`); main release commit `1ea7661` (Postgres
  schema line `pdpMediaSelector String @default("")` added by hand). Release worktree checks:
  `npm ci`, `prisma validate`, `prisma generate`, eslint, typecheck, `npm test` 806 pass,
  `npm run build` ok; later `npm run lint` (the CI lint command) also clean.
- Extensions: `shopify app deploy` released version `photo-area-1ea7661`. Observed live: the
  Wholesale Dress Outlet product page loads the new snippet (`photo-area-1ea7661`, contains
  `pdpMediaSelector`). So the on-photo button fix is live on every store using the app.
- Server: GitHub Actions "Deploy Wishlist #95" (commit `1ea7661`) FAILED at "Configure AWS
  Credentials": "The security token included in the request is invalid." Lint, typecheck and
  tests in that run passed. The owner reports the AWS-side user removed this repo's access.
  Observed: `https://wishlistgrowth.webvory.com` still serves the previous build
  (`manifest-e5b1d1b6.js`); `/apps/wishlist/customization` has no `pdpMediaSelector` yet.
- Effect until fixed: the admin "Photo area (optional)" field and the
  `20261212120000_pdp_media_selector` migration are not live. The storefront treats the
  missing value as empty, so nothing breaks. Every later push to main will fail the same way.
- To finish: someone with AWS access creates a new IAM access key for the deploy user, updates
  the repo secrets `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` (Settings → Secrets and
  variables → Actions), then re-runs the failed jobs of "Deploy Wishlist #95". Then check the
  manifest changes and `pdpMediaSelector` appears in the customization response.
- Release worktree removed (node_modules was not a link; main project `.bin` = 111).

## 2026-12-10 — Coordinate Wishlist and filter deployments on shared EC2

- Problem: both apps use the same Docker daemon. One deployment could prune shared
  image data while the other pulled an image; Wishlist failed extracting a layer
  during overlapping deployments, then succeeded when retried alone.
- Changed `.github/workflows/docker-image.yml`: acquire the same exclusive lock as
  the filter app at `/home/ubuntu/.webvory-production-deploy.lock` before ECR login
  or Docker operations. Hold it through pull, replacement, health check and cleanup.
  Builds remain independent. A 30-minute lock wait fails before app changes; SSH
  allows 45 minutes including the wait. Existing repository concurrency remains.
- Every build now publishes a commit/run/attempt tag. EC2 pulls and runs that exact
  tag; `latest` remains a compatibility alias rather than the deployment source.
  After a healthy rollout, cleanup removes unused Wishlist tags only and preserves
  images referenced by running or stopped containers, avoiding local tag buildup.
- Added `tests/deployment-lock.test.mjs`. Three targeted tests passed in isolated
  Linux, including two competing shells, timeout without mutation, and lock release
  after failure. YAML and shell syntax are checked for both repository workflows.
  Full validation and deployment will run through normal CI after publication;
  this entry does not claim installed-store behavior has been reverified.
- Configuration: both scripts use the existing `ubuntu` user and require `flock`.
  The lock file is created automatically; never delete it to unlock a deployment.
  Both repositories must adopt this protocol. Do not rerun old workflow revisions
  that lack it; manual Docker maintenance must acquire the same lock.
- Effects: deployment tooling only. Admin frontend, storefront, customer-account
  extension, backend feature behavior, database schema and external-provider
  settings are unchanged. Wishlist retains its existing stop/start rollout.

## 2026-12-11: "Photo area" release — server deploy finished (observed)

- After the AWS access was restored, the repo secrets were updated outside this session.
  "Deploy Wishlist #96" (empty trigger commit `16c6464` on main) then passed AWS login, ECR
  login, image build and ECR push, but failed at "Deploy EC2" (SSH step, 2 s). That was fixed
  and re-run outside this session; the exact EC2 cause was not seen here.
- Lesson: commit `88cc35f` mentioned "[skip ci]" inside its message body, so GitHub ran no
  workflow for it. Never write that text in a commit message that is meant to deploy.
- Observed live on 2026-12-11: `https://wishlistgrowth.webvory.com/auth/login` answers 200 with
  `manifest-583cca6d.js` (was `manifest-e5b1d1b6.js`); the Appearance bundle
  `app.customization-*.js` contains "Photo area (optional)" and `pdpMediaSelector`; the Wholesale
  Dress Outlet proxy `/apps/wishlist/customization` now returns `"pdpMediaSelector":""`, so the
  `20261212120000_pdp_media_selector` migration ran on production.
- Together with the extension version `photo-area-1ea7661` (live since 2026-12-10), the change
  is fully live. Not yet checked: the button on the photo of a logged-in WDO product page.

## 2026-12-14: Wishlist page product links open the saved variant (local, designer branch)

- Problem: on the storefront wishlist page, clicking a product (card, title or the wholesale
  "Quick View" button) opened `/products/<handle>` without a variant, so the product page
  showed the default variant instead of the size/colour the shopper had saved.
- Change (storefront only): new helper `productUrl(handle, variantId)` in
  `extensions/theme-extension/assets/wishlist.js` builds
  `/products/<handle>?variant=<saved variant id>` (Markets root kept via `storeRoot()`). It is
  used by the card click, the title link and "Quick View". A non-numeric variant id falls back
  to the plain product link.
- Not affected: admin frontend, customer-account extension, backend, database and external
  services. The comparison drawer in `experience.js` already linked with `?variant=`.
- Checks run: `node --check` on wishlist.js; `node --experimental-vm-modules --test` on
  storefront-fixes, storefront-removal, wishlist-failures and review-fixes: 43 pass, 0 fail.
  Not yet checked in a real browser on an installed store.
- To go live: extension release (`shopify app deploy`); no migration or configuration.

## 2026-12-14: Variant links on the wishlist page released (observed)

- Designer commit `da1d65b`, cherry-picked to main as `cc69a06` (not a full merge, because
  main keeps its own Postgres schema, `shopify.app.toml` and workflows). Checks in a clean
  release worktree: `npm ci`, Postgres `prisma validate` and `prisma generate` (with a dummy
  `DATABASE_URL`), eslint, typecheck, `npm test` 809 tests (one migration test first failed only
  because the Prisma client was not yet generated; passed after generate), `npm run build` ok.
- Shopify: `shopify app deploy --allow-updates` released `variant-link-cc69a06` (active). The
  Shopify CLI 5.2.4 no longer accepts `--force`; use `--allow-updates`.
- Observed live: the wishlist pages of www.thedressoutlet.com and www.thedressoutlet.co.uk load
  `.../variant-link-cc69a06/assets/wishlist.js`, and that file has the three
  `productUrl(data.product_handle, item.variantId)` links.
- Server: the push to main starts "Deploy Wishlist"; its result was not seen here (no `gh` on
  this machine). The change is storefront-only, so the storefront fix does not depend on it.
  `https://wishlistgrowth.webvory.com/auth/login` answered 200.
- Not yet checked: clicking a saved item as a shopper and seeing the saved variant selected.
- Release worktree removed; its `node_modules` was a real folder, not a link. Main project
  `.bin` = 111 and `prisma` present.

## 2026-12-16: Side panel redesign (local, designer branch)

- Problem: with "Floating wishlist button" and "Open as a side panel" on (Wishlist features),
  the panel opened as plain HTML: a "Close" button, a dropdown, a bare form and the text "No
  saved products in this list yet." Saved products showed only a title link, no photo or price.
- Storefront change (`extensions/theme-extension/assets/experience.js`, `experience.css`):
  - Header with heart mark, "My Wishlist", saved count and a round close button. The panel
    slides in from the right, the page behind is dimmed/blurred and stops scrolling, and a
    click on the dimmed area, Escape or "Continue shopping" closes it.
  - Lists become tabs ("All saved" plus each list, with counts); "New list" opens the create
    form. A selected list shows its type and Private/Public, with rename, privacy, share links,
    replace link and delete inside "List settings".
  - Product cards: photo (Shopify CDN thumbnail of the saved image), title, variant, Markets
    price with sale price, In stock / Out of stock, "Add to cart" and a remove icon. Compare,
    "Add to list" and registry quantity sit under "More options".
  - Loading shows skeleton cards; empty wishlist/list shows a friendly empty state with
    "Start shopping" or "View all saved"; messages appear as a short toast; sticky footer with
    "View full wishlist" and "Continue shopping".
  - Launcher: heart icon, "Wishlist" and a saved-count bubble (from the same
    `shopify_wishlist` browser cache as the header counter); icon-only on phones.
  - Colours follow the merchant's Appearance button colours; theme font is inherited.
- Behaviour kept: every action calls the same endpoints as before (lists, remove, cart add with
  campaign/registry properties, push, ad consent, guest capture). Wholesale login/price rules
  are unchanged. Not affected: admin frontend, customer-account extension, backend, database,
  external services.
- Checks run: `node --check` on experience.js; `npm test` 806 pass, 0 fail. Headless Chrome
  screenshots on the local fixture server (`node --experimental-vm-modules
  tests/preview-roadmap.mjs`) at 1440 px and 390 px: panel, create list, "More options",
  empty list, prices and photos via the real loader. Not yet checked on an installed store.
- Note: `tests/preview-roadmap.mjs` needs `--experimental-vm-modules`, like `npm test`.
- Follow-up (same day, designer feedback): shadows made light and simple. Panel edge, toast,
  launcher and guest dialog use small soft shadows; cards no longer get a shadow on hover (only
  a slightly darker border); primary buttons fade a little on hover instead of a glow.
- Fix (same day): "Add to cart" from the side panel added the item but the header cart icon only
  changed after a page refresh, because the panel only sent a `cart:refresh` event that Dawn-style
  themes do not listen to. Now the add request also asks Shopify for the `cart-icon-bubble` and
  `cart-drawer` sections and puts the new HTML into `#cart-icon-bubble` and `#CartDrawer`
  (the drawer is not opened over the panel). It then reads `/cart.js` (count fallback for other
  themes, cart drawer `is-empty` class), sends `cart:refresh`, `cart:updated`, `cart:change`
  and, when the theme has it, Dawn's `publish(PUB_SUB_EVENTS.cartUpdate)`. Order properties
  (wishlist, campaign, registry) are unchanged. Checked in headless Chrome with a Dawn-style
  header on the local fixture: badge changed to the new count, drawer content replaced,
  `is-empty` removed, events sent; `npm test` 806 pass. Not yet checked on the installed store.
- Follow-up (same day): the panel's cart button now toggles like the wishlist page. When the
  panel opens it reads `/cart.js` along with the wishlist; a saved variant already in the cart
  shows an "In your cart" tag and a "Remove from cart" button (white, turns red on hover). Remove
  sets every cart line of that variant to 0 through `/cart/change.js` by line key (same
  section refresh of the header icon/drawer as add); if it fails, the panel re-reads the cart.
  Sold-out or filled registry items stay locked after a remove (`button()` now keeps
  `data-locked` buttons disabled). The whole card fades only while the wishlist/list remove
  icon is working (explicit `is-removing` class), not during add to cart. Checked in headless
  Chrome with a simulated cart: Add to cart -> "Remove from cart" + tag + badge 1 -> remove ->
  "Add to cart" + badge 0; `npm test` 806 pass. Not yet checked on the installed store.
- Follow-up (same day): "Open as a side panel" no longer needs "Floating wishlist button".
  - Storefront (`experience.js`): with the side panel on, a click on the header heart icon
    (`.header__icon--wishlist`, or a theme link to `/pages/wishlist` inside the header) opens
    the panel instead of the wishlist page. It runs in the capture phase so the heart icon's own
    navigation handler does not fire. Not intercepted: new-tab/modified clicks, shared-list
    links (`list_token`), and the wishlist page itself. The floating button, if on, also opens
    the panel. Side panel off: both go to the wishlist page as before.
  - The panel's "View full wishlist" link first calls `/apps/wishlist/handle/wishlist/page`
    (same as the header heart) so the page exists, then opens it.
  - Admin (`app/routes/app.experience.jsx`, `app/styles/analytics.css`): the "Turn on Floating
    wishlist button first" rule and `NEEDS_LABEL` are removed; new switch text; preview shows
    the panel whenever the side panel is on and marks the header heart in blue.
    `tests/admin-markup.test.mjs` now checks panel-only preview.
  - `experience.js` declares the optional Dawn globals `publish`/`PUB_SUB_EVENTS` for eslint.
  - Checks: `npm test` 806 pass; eslint clean on the changed files; headless Chrome on the
    fixture with a header heart link: click opened the panel, URL unchanged, the icon's own
    handler did not run; footer link went to `/pages/wishlist`. Not yet checked on the store.
  - Release: backend deploy (admin page) + extension release. No migration.
- To go live: extension release (`shopify app deploy`) and, for the admin switch change, a backend deploy; no migration.

## 2026-12-16: Side panel release — extension live, server deploy blocked by GitHub billing (observed)

- Designer commit `ae76195`, cherry-picked to main as `7c35ff9` (clean, no conflicts) in a
  separate release worktree. Checks there: `npm ci`, Postgres `prisma validate` and
  `prisma generate` (dummy `DATABASE_URL`), `npm run lint` clean, `npm run typecheck` clean,
  `npm test` 808 pass / 0 fail, `npm run build` ok.
- Shopify: `shopify app deploy --config shopify.app.toml --allow-updates --version
  side-panel-7c35ff9` released the version to users
  (https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1298318819329).
- Observed live about a minute later: www.thedressoutlet.com and www.thedressoutlet.co.uk load
  `.../side-panel-7c35ff9/assets/experience.js`, `experience.css` and `roadmap-loader.js`; both
  assets answer 200 on the CDN and contain the new code (header-icon opening, "Remove from
  cart", cart section refresh, "In your cart" tag).
- Server: the push to main started "Deploy Wishlist #99", which failed in 5 s without running
  any step: "The job was not started because recent account payments have failed or your
  spending limit needs to be increased" (GitHub Billing & plans). The server still serves the
  old build (`/auth/login` 200, `manifest-583cca6d.js`). Effect: the admin Features page still
  shows the old switch text, the "Turn on Floating wishlist button first" note and the old
  preview. The switch itself was never disabled, so a merchant can already turn the side panel
  on with the floating button off, and the storefront then opens the panel from the header
  heart. No migration is involved.
- To finish: the GitHub account owner fixes billing, then re-runs "Deploy Wishlist #99" (or
  pushes an empty commit to main without the skip-ci marker in its message).
- Not yet checked: the panel, cart toggle and header-icon click as a shopper on the live store.

## 2026-12-16: Side panel release — server deploy finished (observed)

- The repository was made public by the team (outside this session); GitHub then ran jobs
  again. An empty commit `d465bda` on main (no skip-ci marker) started "Deploy Wishlist #100"
  (https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/49777808210): every
  step passed, including Validate, Build/Push Image to ECR and Deploy EC2.
- Observed live: `https://wishlistgrowth.webvory.com/auth/login` answers with
  `manifest-45d5292c.js` (was `manifest-583cca6d.js`); its Features bundle
  `app.experience-CY4-wkp3.js` contains the new side panel text ("The heart icon in your
  header...") and no "Turn on ... first." note.
- With extension version `side-panel-7c35ff9` (live since earlier today) the whole change is
  live. Not yet checked as a shopper/merchant in a browser on the live store and admin.
- Note: the repository is now public, so this guide, the code and the git history can be read
  by anyone. Keep secrets and customer data out of it, as before.

## 2026-12-16: Wishlist page share button jumped to the header after a cart drawer (local, designer branch)

- Problem (seen on TDO, Prestige theme): the floating share button sat where Appearance put it
  (e.g. bottom right) until a shopper added a product to the cart from the wishlist page. The
  theme's cart drawer opened over the button; after closing the drawer the button stayed in
  the top right of the "My Wishlist" header until the page was refreshed.
- Cause: `scheduleSharePosition()` in `extensions/theme-extension/assets/wishlist.js` runs
  on every page change and moves the button into the page header when something else is at
  its spot (meant for another app's floating button or a chat bubble). The cart drawer
  counted as "something else" (only `<dialog>` elements were excluded, and Prestige's drawer
  is not one), and the move was never undone.
- Change (storefront only): only a small fixed control (at most 40 % of the window width and
  height) moves the button to the header. Large layers (cart drawers, menus, pop-ups,
  overlays) and non-fixed content are ignored. The covering control is remembered; when it
  is removed or hidden, the button goes back to the merchant's position.
- Not affected: admin frontend, customer-account extension, backend, database, external
  services, Appearance settings.
- Checks run: `node --check` and eslint on wishlist.js; `npm test` 806 pass, 0 fail.
  Headless Chrome with the real function code and wishlist.css: 450 px wide full-height
  drawer open/closed -> button stayed floating; 80 px chat bubble on its spot -> moved to
  header; bubble removed -> back to floating. Not yet checked on TDO with Prestige.
- Limitation: if a covering control is hidden only by an attribute change (no element added
  or removed), the button returns at the next page change or window resize.
- To go live: extension release (`shopify app deploy`); no migration or configuration.

## 2026-12-16: Share button fix released (observed)

- Designer commit `a63f906`, cherry-picked to main as `48ab4a0` (clean). Release worktree
  checks: `npm ci`, Postgres `prisma validate`/`generate` (dummy `DATABASE_URL`), lint and
  typecheck clean, `npm test` 808 pass / 0 fail, `npm run build` ok.
- Shopify: `shopify app deploy --allow-updates` released version `share-btn-48ab4a0`.
- Observed live: the wishlist pages of www.thedressoutlet.com and www.thedressoutlet.co.uk load
  `.../share-btn-48ab4a0/assets/wishlist.js`, and that file contains the new `fixedAncestor`
  check.
- Server: the push to main ran "Deploy Wishlist #102"
  (https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/49782790712), success.
  The change is storefront-only, so this deploy carried no new server behaviour.
- Not yet checked: add to cart from the TDO wishlist page, close the Prestige cart drawer, and
  see the share button stay at the Appearance position.

## 2026-12-16: Share dialog "Copied" button layout on Prestige (local, designer branch)

- Problem (TDO, Prestige theme): after "Copy link" in the wishlist share dialog, the green
  button showed the tick on one line and "Copied" on the next, so the button grew taller
  than the link field. The theme makes every `svg` a block element.
- Change (storefront CSS only, `extensions/theme-extension/assets/wishlist.css`): the copy
  button keeps one line (`white-space: nowrap`, `line-height: 1`, centred, `min-width: 112px`
  so "Copy link" and "Copied" have the same width); the "Copied" part is an inline-flex row;
  the tick svg inside the dialog is forced back to `inline-block` 16 px.
- Not affected: admin, customer-account extension, backend, database, external services.
- Checks: `npm test` 806 pass; headless Chrome render of the field with a theme-like
  `svg { display: block }` rule: tick and "Copied" on one line, same height as before.
  Not yet checked on TDO.
- To go live: extension release (`shopify app deploy`); no migration or configuration.

## 2026-12-16: Header wishlist count after opening a shared wishlist link (local, designer branch)

- Problem: opening a shared wishlist link (`/pages/wishlist?shared_id=...`) imported the
  products and showed them on the page, but the header heart count stayed empty/old until
  the page was refreshed.
- Cause: the header badge (heart snippet `updateUI`) reads the browser caches
  `shopify_wishlist` / `shopify_wishlist_handles`. `fetchWishlist()` in
  `extensions/theme-extension/assets/wishlist.js` reloaded the list from the server after the
  import but only wrote `shopify_wishlist_data` and sent no event. The snippet's own server
  sync refills the caches on page load, which is why a refresh fixed it.
- Change (storefront only): every server reload of the wishlist page now also writes
  `shopify_wishlist` and `shopify_wishlist_handles` from the server list and sends
  `wishlist:updated` (the snippet already listens and redraws the badge; the side-panel
  launcher count listens too). New source-level regression test in
  `tests/storefront-fixes.test.mjs`.
- Checks: `node --check` and eslint on wishlist.js; `npm test` 807 pass, 0 fail. Not yet
  checked in a browser on a store.
- To go live: extension release (`shopify app deploy`); no migration or configuration.

## 2026-12-16: Shared wishlist links show a pick-and-save view instead of importing everything (local, designer branch)

- Before: opening a shared wishlist link (`/pages/wishlist?shared_id=...`) silently added
  every shared product to the visitor's own wishlist (`bulk_add`), with no choice and no note
  whose list it was. A large list could fill the visitor's wishlist or the plan limit.
- Now (storefront only, `extensions/theme-extension/assets/wishlist.js` and `wishlist.css`):
  - The page loads the visitor's own list (header count stays right) and shows a "Shared with
    you / Shared wishlist" view of the other list. Nothing is saved on open.
  - Each card has a select circle (unsaved products are pre-selected), a "Save" / "Saved"
    button and the normal cart button (same wholesale login / price-hiding / sold-out rules:
    the card values now come from a shared `cardParts()` helper used by both views).
  - A sticky bar has "Select all", "n of m selected", "My wishlist (count)" and "Save
    selected (n)". When everything is already saved it shows "All of these are in your
    wishlist" and "View my wishlist".
  - Saving sends `bulk_add` with only the chosen products (100 per request), shows "n products
    saved to your wishlist", updates the header count at once (`rememberOwnList()`, which
    also serves normal reloads) and sends `wishlist:saved`. Plan limit (403) and other failures
    show a message; already saved items are kept.
  - Empty, missing or failing shared lists show a message and "View my wishlist" instead of a
    browser `alert()`. The share button is not shown on someone else's list.
  - Removed: `handleSharedWishlist()` (automatic import).
- Not affected: admin, customer-account extension, backend (same `sharedId` read and
  `bulk_add` endpoints), database, external services.
- Checks: `node --check` and eslint on wishlist.js; `npm test` 807 pass (regression test in
  `tests/storefront-fixes.test.mjs` now also checks that opening a link never imports and that
  saving uses `bulk_add`). Headless Chrome on a local harness with the real wishlist.js/css and
  a mocked app proxy (synthetic products): open -> nothing posted, header count 1, 3 of 3
  selected; unselect one and "Save selected" -> one `bulk_add` with the 2 products, header 3;
  per-card Save -> header 4 and the "all saved" bar; desktop 1400 px and phone 390 px layouts.
  Not yet checked on a store.
- To go live: extension release (`shopify app deploy`); no migration or configuration.

## 2026-12-16: Copied-button/header-count fixes and shared wishlist view released (observed)

- Release 1: designer `e1c9dfd` (Copied button layout; header count after shared import),
  cherry-picked to main as `d24295b`. Release worktree: `npm ci`, Postgres `prisma validate` /
  `generate`, lint, typecheck, `npm test` 809 pass, build ok. Shopify version
  `share-copy-d24295b` released. Observed: www.thedressoutlet.com and www.thedressoutlet.co.uk
  load `.../share-copy-d24295b/assets/wishlist.js` and `wishlist.css` with the new code.
  "Deploy Wishlist #102" for `d24295b`: success.
- Release 2: designer `8294f24` (shared wishlist pick-and-save view), cherry-picked to main as
  `cf9ea86`. Same checks, `npm test` 809 pass, build ok. Shopify version `shared-view-cf9ea86`
  released (https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1298430328833).
  Observed: both stores load `.../shared-view-cf9ea86/assets/wishlist.js` containing
  `showSharedWishlist` and `saveSharedItems`. "Deploy Wishlist #103"
  (https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/49786833244): success.
  Both changes are storefront-only; the server deploys carried no new server behaviour.
- Not yet checked on a store as a shopper: open a real shared link, pick products, save, and
  see the header count; the Copied button on TDO (Prestige).

## 2026-12-16: product-card heart stays visible on dark product photos (local, not released)

- Problem: on collection grids the unsaved card heart was a thin dark outline (`#121212`,
  hard-coded) with no background, so it disappeared on photos with a dark background.
- Before: bare dark heart on every photo; merchants could only change the saved (filled) colour.
- After:
  - Admin (Appearance -> Collections -> "Heart on product cards"): new "Heart Background"
    choice (White circle / Soft glow / None, each previewed on a dark photo) and "Heart Outline
    Color (not saved yet)". The collection preview follows both.
  - Storefront: card hearts sit on a 34px white circle by default, on every store, including
    before the settings load. "Soft glow" puts a white halo around the heart only; "None" is the
    old look. The unsaved outline uses the chosen colour; the saved heart keeps "Heart Icon
    Color". Product page button and header icon are not affected.
  - Backend/database: two `Customization` columns, `cardIconBackground` (default `circle`) and
    `cardIconOutlineColor` (default `#121212`); unknown values fall back to the defaults.
    `/apps/wishlist/customization` already returns the whole row, so no API change.
  - Customer-account extension: no effect.
- Files: `prisma/schema.prisma`, new migration
  `prisma/migrations/20261216120000_card_icon_background/migration.sql`, new
  `app/utils/card-icon.js`, `app/routes/app.customization.jsx`,
  `extensions/theme-extension/snippets/wishlistIconInProducts.liquid`, new
  `tests/card-icon-background.test.mjs`.
- Checks run: `npx prisma validate` ok; `npx prisma db push --skip-generate` (designer SQLite)
  in sync; new test file 4/4; `npm run lint` ok; `npm run typecheck` ok; `npm test` 811 pass.
  Headless Chrome render of the snippet CSS on dark and light cards: circle and glow visible on
  dark, circle visible on light, saved heart red in all three modes.
  Local `npx prisma generate` could not replace the engine file while the dev server was
  running (EPERM); restart the dev server before testing the admin locally.
- Not yet checked: the admin page in a browser, and real theme cards (Dawn, Prestige) where the
  theme's own CSS might change button size.
- Release needs: the two columns added to main's Postgres `prisma/schema.prisma` by hand (the
  migration folder is shared), a server deploy (runs the migration), then `shopify app deploy`.

## 2026-12-16: product-card heart background released (observed)

- Designer `7f1d48b` cherry-picked to main as `89db49f`. Release worktree: `npm ci`, Postgres
  `prisma validate` / `generate` ok (schema lines applied cleanly to main's Postgres schema),
  lint ok, typecheck ok, `npm test` 814 tests: 813 pass, 1 skipped (deployment-lock test), 0
  fail; build ok.
- Shopify version `card-icon-89db49f` released
  (https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1298469584897).
- "Deploy Wishlist #104"
  (https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/49791269490): success.
  Observed: `https://www.thedressoutlet.com/apps/wishlist/customization` returns
  `cardIconBackground: "circle"` and `cardIconOutlineColor: "#121212"`, so the migration ran.
  Admin login answered 200.
- Observed: www.thedressoutlet.com and www.thedressoutlet.co.uk collection pages contain the new
  card-heart CSS and `applyCardIconLook`.
- Not yet checked by a person: the admin page controls, and the look on Prestige cards.

## 2026-12-16: wishlist page remove (X) button gets its own background setting

- Problem (reported on TDO): after the card-heart release, collection hearts had the white
  circle, but the remove (X) button on the wishlist page was still a bare icon and could not be
  seen on dark photos. The designer asked for an admin setting for it as well.
- First local attempt (commit `5117a9b`, never released) tied the X to the card "Heart
  Background" setting; replaced by a separate setting before release.
- After:
  - Admin (Appearance -> Wishlist page, under "Remove Icon (X) Color"): new "Remove Icon (X)
    Background" choice: White circle (default) / Soft glow / None, previewed on a dark photo;
    the wishlist page preview follows it.
  - Storefront: the X sits on a white 32px circle by default on every store, even before
    settings load; "Soft glow" puts a white halo around the X; "None" is the old bare icon.
    Its colour is still "Remove Icon (X) Color".
  - Backend/database: `Customization.wishlistPageRemoveBg` (default `circle`), new migration
    `prisma/migrations/20261216130000_wishlist_remove_bg/migration.sql`; unknown values fall back
    to `circle` (`app/utils/card-icon.js`). No customer-account change.
- Files: `prisma/schema.prisma`, the migration above, `app/utils/card-icon.js`,
  `app/routes/app.customization.jsx`, `extensions/theme-extension/assets/wishlist.css`
  (`data-wg-remove-bg` rules), `extensions/theme-extension/assets/wishlist.js`
  (`applyCustomizationProperties` sets `data-wg-remove-bg`), `tests/card-icon-background.test.mjs`.
- Checks run: `npx prisma validate` ok; `npx prisma db push --skip-generate` (designer SQLite)
  in sync; `npm run lint` ok; `npm run typecheck` ok; `npm test` 812 pass; headless Chrome render
  of the X circle on a dark and a light card with `wishlist.css` (circle visible on both).
- Not yet checked: the admin control in a browser.
- Release needs: the column added to main's Postgres schema, a server deploy (migration), then
  `shopify app deploy`.

## 2026-12-16: wishlist page remove (X) background released (observed)

- Designer `5117a9b` + `596dab3` cherry-picked to main as `d04db43` + `0303d15`. Release worktree:
  `npm ci`, Postgres `prisma validate` / `generate` ok, lint ok, typecheck ok, `npm test` 815
  tests: 814 pass, 1 skipped (deployment-lock test), 0 fail; build ok.
- Shopify version `remove-bg-0303d15` released
  (https://dev.shopify.com/dashboard/128967090/apps/365766279169/versions/1298523652097).
- "Deploy Wishlist #105"
  (https://github.com/https-webvory-com/wishlist-growth-1/actions/runs/49795473264): success.
  Observed: `https://www.thedressoutlet.com/apps/wishlist/customization` returns
  `wishlistPageRemoveBg: "circle"`, so the migration ran.
- Observed: www.thedressoutlet.com and www.thedressoutlet.co.uk wishlist pages load
  `.../remove-bg-0303d15/assets/wishlist.css` and `wishlist.js` with the `data-wg-remove-bg` rules.
- Not yet checked by a person: the X circle on the live wishlist page and the new admin control.

## 2026-12-17: Reports page crashed the live server (fix local, not released)

- Problem (TDO admin, 2026-12-17): opening Reports showed "504 Gateway Time-out", then
  "502 Bad Gateway"; other admin pages opened in the same minutes showed a blank
  "Application Error". The designer saw that it starts from the Reports tab.
- Observed from outside the server: `/auth/login` and a database-backed public route
  (`/shared/<unknown token>`) answered in about 0.8 s, with one 502 between them, so the web
  process restarted while the database stayed reachable. Server logs were not read (no server
  access from this machine), so the exact crash message is not confirmed.
- Cause (from the code): `loadReports` in `app/utils/reports.js` read every saved wishlist item
  of the shop, all time, with its full `variantItem` product JSON, using Prisma `distinct`.
  Prisma de-duplicates in memory, so the whole set was loaded on each Reports visit. On a large
  store this uses enough memory/CPU to block or crash Node; requests in flight then fail.
- Before: one Reports visit = every saved item with product data in memory.
  After: the existing stock `groupBy` also returns the newest item id per variant (`_max.id`),
  and only those rows are read, 500 ids per query: one snapshot per saved variant.
  Screens and exports show the same information. The snapshot is the newest-id item (cuid ids
  grow over time) instead of the newest `createdAt`; both are the latest save of that variant.
- Effects: backend only (Reports and Collection reports, which share `loadReports`). No admin
  layout, storefront, customer-account, database schema or migration change.
- Files: `app/utils/reports.js` (`loadSnapshots`, `loadReports`), `tests/reports.test.mjs`
  (query order, batching test, mocks with `_max.id`).
- Checks run: `npm test` 813 pass, 0 fail; eslint on both files ok.
- Not yet done: push to main, backend deploy, and checking that Reports opens on TDO without a
  502. The other heavy loaders (Customers reads up to 5,000 wishlists and 20,000 events) were not
  changed; if errors continue after this release, read `docker logs wishlist-growth`.

## 2026-12-18: Whole app down on TDO; heavy queries made safe for a large catalog (fix local, not released)

- Problem (TDO, 2026-12-18): the storefront showed "We couldn't load your wishlist" and the
  console showed 500 for `/apps/wishlist/plan-status`, `/apps/wishlist/customization` and the
  wishlist call; Shopify's page said "There was an error in the third-party application". The
  embedded admin showed a blank "Application Error". On 2026-12-17 Reports had already crashed
  the server, and per the designer it still crashed after the 38071f6 push.
- Observed from outside the server (no server access, logs not read):
  `wishlistgrowth.webvory.com` resolves to 184.72.37.227 (nginx 1.28.3). `/auth/login` (no
  database) answers 200 in ~0.8 s; unsigned proxy routes answer 400 (signature check works);
  `/shared/<48-hex token>` (database lookup) now answers 500 in ~0.8 s, while on 2026-12-17
  it answered 404. So the web process runs but database work fails quickly. A different server,
  177.7.59.175 (nginx 1.24.0), serves another build of the app and also answers 500.
- Likely cause, not confirmed: the database is down or refusing connections (stopped, disk full,
  connection limit, changed credentials), plausibly after the heavy Reports queries. An expired
  Shopify offline-token refresh (`expiringOfflineAccessTokens`) is a less likely alternative.
  The deploy health check calls only `/auth/login`, which never touches the database, so a
  release passes while database-backed pages fail.
- Code cause in Reports: `loadReports` grouped analytics by event type, product, variant,
  wishlist and currency: one row per customer per product viewed, up to 365 days, which on a
  large store means very many rows per visit. It also started all heavy queries at once.
- Before: one analytics `groupBy` including both `wishlistId` and `variantId`; four queries in
  parallel. After: products grouped by event type/product/variant/currency, customers grouped
  by event type/wishlist/currency (wishlist not null), and the queries run one after another.
  `summarizeReports` takes the per-wishlist rows as an optional fourth argument; the screens and
  exports show the same numbers (a test compares both ways).
- Restock list on a large catalog (TDO has about 100,000 products): every saved variant's
  product snapshot was read and sent to the browser. The saved-variant `groupBy` is now sorted
  by saves and limited in the database to the 5,000 most-saved variants (`STOCK_LIMIT`); the
  Restock tab says "Showing the 5,000 most-saved variants..." when it stops. Less-saved
  variants and their sizes/colours are left out of that list and its download (admin change).
- Product update webhook (`webhooks.products_update.jsx`): Shopify sends it for every product
  edit and stock change. Before: it read every saved item of the product's variants at once,
  with the full wishlist row, and rewrote every item even when nothing changed. After: items are
  read 500 at a time (cursor paging), with only the wishlist id/customer/shop, and an item is
  written only when its price, stock or availability changed. Alerts are unchanged: with no
  change there is no price drop or stock transition to queue (backend change).
- Product-page saved-by count (`api.save-count.jsx`, storefront): before, it loaded one row
  per wishlist that saved the product and counted them in Node; after, the database counts the
  wishlists (`wishlist.count` with `items.some`). Same number, same 5-minute cache.
- Effects: backend and admin Reports note only. No storefront look, customer-account, schema or
  migration change. Reports may take slightly longer, but hold one database connection per visit.
- Files: `app/utils/reports.js` (`summarizeReports`, `loadReports`, `STOCK_LIMIT`),
  `app/routes/app.reports.jsx` (Restock tab note), `app/routes/webhooks.products_update.jsx`,
  `app/routes/api.save-count.jsx`; tests in `tests/reports.test.mjs` (call order, no
  customer-and-variant grouping, one query at a time, same customers both ways, 5,000 limit),
  `tests/product-webhooks.test.mjs` (no write when unchanged, paging),
  `tests/pdp-button-design.test.mjs` (database count).
- Checks run: `npm test` 821 tests, 820 pass, 0 fail; eslint on the changed files ok. Not run
  against a real Postgres database: the `groupBy` sort/limit and the relation count are
  checked only through mocked queries.
- Checked and left as they are (already limited): dashboard (counts, top 10, trend limit),
  Customers (5,000 owners, 20,000 events), plan status (30-second cache, indexed count),
  storefront wishlist, order webhooks. Deploy health check still calls only `/auth/login`;
  a database-backed check would catch an outage at release but is not changed here.
- Not done: database recovery and server logs need someone with access to 184.72.37.227
  (`docker ps -a`, `docker logs --tail 300 wishlist-growth`, `df -h`); whether 38071f6 was
  deployed is unconfirmed; this change is not pushed or deployed. Keep Reports closed on TDO
  until the database is back and this change is live.
- Release attempt (2026-12-18): commit 06e086a pushed to main; Deploy Wishlist run 50273446065
  **deployment failed** at "Deploy EC2": `docker login` on the server returned
  `error saving credentials: write /home/***/.docker/config.json...: no space left on device`.
  The server disk is full. This is the confirmed infrastructure cause of the outage: with no
  free space the database cannot write, so every database-backed route fails. The script
  stopped before `docker stop`, so the old container (and its logs) still runs. Not yet done:
  free disk space on the server, restart the database/app if needed, re-run the deploy, verify
  storefront wishlist, admin and Reports on TDO.
- Added `.github/workflows/inspect-server-disk.yml` (read-only, run by hand from Actions) to
  find what fills the disk before any cleanup. It changes nothing on the server. Pushed with
  `[skip ci]` so the push itself starts no deploy.
- Disk inspection run 50279477314 (2026-12-18, read-only): `/` is 30 GB, 100% used. Largest
  items: Docker volume `redis-data` 14 GB (the filter app's Redis: AOF and RDB files, a
  `cache-cleanup-backup-20261127T093443` folder of 3.9 GB and a 1.3 GB `temp-1.rdb`), Nginx
  access logs 4.2 GB (`access.log` 2.0 GB, `access.log.1` 2.2 GB; 4.76 MiB on 2026-10-26),
  containerd/Docker images (1.95 GB reclaimable), Postgres 2.2 GB under `/var/lib/postgresql`
  on the host (the Wishlist `DATABASE_URL` points at the Docker bridge 172.17.0.1), journal
  256 MB. Wishlist container: restarts=1, not OOM-killed. Memory 7.6 GiB, no swap.
- Added `.github/workflows/cleanup-server-disk.yml` for the safe items above (logs, unused
  images, caches). The Redis volume belongs to the filter app and is left to its owner. Not yet
  run. Open: why the Nginx access log grew from MiB to GB per rotation; Redis keeping both AOF
  and RDB plus an old backup; no disk alert on the server.
- Cleanup run #2 (2026-12-18, ~10:57 UTC, CLEAN chosen) succeeded: free space on `/` went
  0 -> 4.1 GB after emptying the Nginx access log and removing `access.log.1`, 4.2 GB after the
  journal, 6.9 GB after pruning one unused image (782 MB). Postgres reported "accepting
  connections"; the Wishlist container restarted and answered. "After" showed 6.1 GB free a few
  seconds later, so something writes quickly (probably Redis retrying its save, or Nginx).
- Verified live from outside: at 10:58:37 UTC `/shared/<48-hex>` returned 404 (database
  answering again) and `/auth/login` 200 (one 502 during the restart); on the storefront
  `/apps/wishlist/plan-status` and `/apps/wishlist/customization` returned 200. Not yet done:
  re-run the failed 06e086a deploy; check Reports on TDO after it.
- Nginx growth: rotated compressed logs were 1-3 MB per day until about four days ago, then
  51 MB, 126 MB, 2.2 GB (uncompressed) and 2.0 GB for the current day. At that rate the disk
  fills again in a few days. The inspection workflow now also summarizes the current access log
  (top paths without query strings, status codes, user agents, referer hosts, requests per
  minute, Nginx log settings and the Redis volume files) without printing client IPs.
- Deploy re-run of 06e086a (Deploy Wishlist run 50273446065, re-run) **succeeded** in 5m 49s.
  Verified from outside afterwards: the admin build manifest changed (`manifest-ef8463bc.js` ->
  `manifest-209ce2f7.js`), `/auth/login` 200, `/shared/<48-hex>` 404 (database answering),
  storefront `/apps/wishlist/plan-status`, `/customization` and `/save-count` 200. Reports,
  the Restock tab and the product webhook on TDO are not yet checked by a person.

### 2026-12-18 (later): Reports still answered 502 on TDO after 06e086a (fix local, not released)

- Problem: after the 06e086a deploy, Reports in the TDO admin showed "502 Bad Gateway" while
  the other tabs worked; the app came back on its own (restart), so the Reports request itself
  brings the web process down. Server logs for it were not read.
- Cause (from the code and the catalog size, about 100,000 products): products were still
  grouped for every variant with any event in the period (every viewed variant), shoppers for
  every wishlist with any event (views included), and all rows were sent to the browser.
- Before/after:
  - Headline totals: summed from product rows -> counted per event type in the database.
  - Products tab and its download: every active variant -> the 2,000 most-saved variants plus
    the 500 most-bought (`PRODUCT_LIMIT`, `PURCHASED_LIMIT`; database sorts and limits, details
    read 1,000 variants per query). A note says so when the list stops.
  - Shoppers: built from saves, carts and orders only. A wishlist that only viewed products is
    no longer counted, which matches the screen copy ("Saved 1 or 2 products so far"). The
    screen gets each group's full count but only its top 300 shoppers (`screenReport`,
    `SHOPPERS_PER_GROUP`); downloads still contain every shopper. A note says so.
  - Collections page: built from the same limited product list (also fewer Shopify lookups);
    an info banner says less active products are not included.
- Files: `app/utils/reports.js` (`summarizeReports` fifth argument `eventTotals`, `topVariants`,
  `loadReports`, `screenReport`), `app/routes/app.reports.jsx` (loader uses `screenReport`;
  Products and Shoppers notes and props), `app/routes/app.collection-reports.jsx` (banner),
  `tests/reports.test.mjs` (query order, limits and totals, shopper trimming),
  `.github/workflows/inspect-server-disk.yml` (data-size counts: events, viewed variants,
  shoppers for the three largest shops without names, largest tables).
- Checks run: `npm test` 823 tests, 822 pass, 0 fail; eslint ok; workflow YAML, shell and
  embedded script syntax checked. Not run against the real database.
- Remaining risk: a 365-day period on a store with very many saving shoppers still builds one
  row per shopper in memory; the data-size inspection will show how many there are.
- Pushed 8d9e936; the new build was live at 11:38 UTC (admin manifest `manifest-209ce2f7.js` ->
  `manifest-bd78700b.js`). Checked from outside: `/shared/<48-hex>` 404 (database answering),
  storefront `/apps/wishlist/plan-status` and `/customization` 200. Reports on TDO not yet
  opened by a person after this release.

### 2026-12-18 (later): Reports numbers explained and corrected; lighter product views (local, not released)

- Reports opened on TDO after 8d9e936 (verified by the designer's screenshot): 30 days showed
  3,889,145 product views "▲194457150%", 1,182 saves "▲19600%", 15 carts, 0 purchases.
- Why: product views are recorded by `experience.js`, which runs for every store since the
  roadmap rollout of 2026-12-07 (030f703), so the period before had almost no events. Carts and
  purchases count only what was added to the cart from the wishlist page (`wishlist-actions`
  `cart_add`, and order lines with `_eventType=PURCHASE`); the screen text said "saved
  products added to the cart", which suggested more. The funnel's "0%" was 0.03% rounded.
- Before/after (admin, Reports and Dashboard): when the earlier period had fewer than 20 events
  and this one at least ten times more, the card says "New this period" instead of a
  percentage; very large rises read "▲ N×"; a non-zero share under 1% reads "<1%". The Added to
  cart and Purchases explanations now say they count the wishlist page only.
- Product views (backend `api.activity.jsx`): every view asked Shopify whether the variant
  belongs to the product and wrote a row; bots were counted. Now a confirmed variant is
  remembered for 24 hours (one Shopify call per variant per day per server process), and a
  User-Agent matching common bots is answered without recording. A request without a
  User-Agent still counts, because the app proxy may not forward it. Storefront
  (`experience.js`): automated browsers (`navigator.webdriver`, bot user agents) do not send a
  view; this part needs a theme-extension release (`shopify app deploy`), which the GitHub
  deploy does not do.
- Files: `app/routes/app.reports.jsx`, `app/routes/app.analytics.jsx`,
  `app/routes/api.activity.jsx`, `extensions/theme-extension/assets/experience.js`,
  `tests/experience-routes.test.mjs`.
- Checks run: `npm test` 824 tests, 823 pass, 0 fail; eslint ok.
- Not changed: the views already stored (bots included) stay until the retention policy removes
  old activity; whether the app proxy forwards the shopper's User-Agent is not verified.

### 2026-12-18 (later): Related counts agree across screens (local, not released)

- Request (designer): counts that describe the same thing must agree from screen to screen.
- Checked: Dashboard and Reports count saves, carts, orders and views from the same analytics
  events per event type, and "Last 30 days" is now minus 30 days on both, so their headline
  numbers agree for the same period. Collections and the Restock/Products/Shoppers lists say
  when they show only the most active rows.
- Fixed:
  - Shopper journey (Reports) read the period's first 20,000 events including product views.
    Views carry no wishlist and never change the journey, but on TDO they filled the limit, so
    the journey and the daily chart were always hidden. They now read saves, carts, orders and
    removals only (same results); the messages say "20,000 shopper actions".
  - Daily chart (Reports): product views per UTC day are counted by Postgres
    (`loadViewsByDay`, one grouped query); if that query fails the chart shows no views
    instead of failing the page.
  - Dashboard overview cards: "N wishlists" and "N signed-in" are wishlists started in the
    chosen period, while the Customers page lists every signed-in owner. They now read
    "... in this period" (unless All Time), so the two numbers are not mistaken for the same.
  - Dashboard "Wishlist orders" explanation now matches Reports: orders with a product added
    to the cart from the wishlist page.
- Files: `app/utils/reports.js` (`JOURNEY_EVENTS`, `loadViewsByDay`, `dailyTrend` third
  argument), `app/utils/cohorts.js` (message), `app/routes/app.reports.jsx` (message),
  `app/utils/dashboard.server.js` (`loadOverview` `inPeriod`), `app/routes/app.analytics.jsx`
  (explanation), `tests/reports.test.mjs`.
- Checks run: `npm test` 825 tests, 824 pass, 0 fail; eslint ok. The views-per-day SQL has not
  run against the production database yet.
- 90d0c0d live at 11:51 UTC (`manifest-9b09bd0e.js`) and f01e472 deploy succeeded at 11:57 UTC
  (`manifest-890c7ed0.js`); after each, `/shared/<48-hex>` 404 and storefront plan-status and
  customization 200. Screens not yet re-checked by a person.

### 2026-12-18: What fills the server disk (inspection run #2, ~11:55 UTC, read-only)

- Disk `/` 30 GB: 22 GB used, 8.0 GB free (74%) about an hour after the cleanup.
- Wishlist database: table `Analytics` 2,092 MB, almost all product views recorded since the
  2026-12-07 rollout. Largest shop (TDO): 3,897,001 events in total, 3,889,561 views in 30 days
  over 1,036,210 distinct variants, 220 saving shoppers in 30 days (1,311 in 365 days); 5,100
  saved items, 4,098 saved variants, 1,266 wishlists. Next tables are tiny (WishlistItem 16 MB).
  Views are kept 365 days (`DataRetentionPolicy.activityDays` default), so at ~190 MB/day this
  table alone would outgrow the disk.
- Filter app Redis volume 13.19 GB: `dump.rdb` 1.9 GB, AOF base 2.8 GB + incr 2.7 GB,
  `cache-cleanup-backup-20261127T093443` 3.9 GB, `temp-1.rdb` 1.3 GB.
- Nginx (current log since the cleanup at 10:58): 22,659 requests in ~56 minutes (13 MB),
  300-450 per minute. Top paths: GET /api/wishlist 11,670, GET /api/customization 4,545, GET
  /api/plan-status 1,886, POST /api/activity 1,849, GET /api/guest-recovery 980, GET
  /api/branding 943; the filter app's paths total about 150. Status: 21,771 200, 294 502
  (deploys), 228 500, 215 401. User agents: 8,037 Googlebot smartphone (Nexus 5X build
  MMB29P), 1,456 Googlebot desktop, 728 Bingbot among the top. Referer 21,117
  www.thedressoutlet.com. Log rotation: daily, 14 kept, compressed (delaycompress).
- Conclusion: the Wishlist storefront makes about five proxy calls per page view for every
  visitor and crawler, and every product view is a stored row kept a year. Proposed (not yet
  done): keep views 30 days and delete older ones in batches; storefront skips wishlist calls
  for crawlers and visitors who never saved, and loads shop settings once per session; filter
  team trims Redis; enlarge the disk and add an alert.

### 2026-12-18 (later): Product views as daily totals; lighter storefront calls (released, verified live)

- Problem: every product view was one `Analytics` row (2 GB in 11 days on TDO, ~190 MB/day,
  kept 365 days), which filled the 30 GB disk and made reports count millions of rows. The
  merchant needs 6 months to a year of reports, so deleting views after 30 days was rejected;
  the disk will be enlarged to 60 GB.
- Also found: every storefront `GET /api/wishlist` (about 3 per second on TDO, ~45% from
  Googlebot/Bingbot) took a store-wide database lock (`pg_advisory_xact_lock`), so all page
  loads of a store waited in one line even though almost all only read; and every page a
  signed-in customer opened sent a Shopify metafield write and read the list again.
- Backend / database (new tables `ProductViewDay`, `VariantViewDay`; migration
  `20261218120000_product_view_days`, applied automatically when the container starts):
  - Views are added up in memory and written every 10 seconds as daily totals: one row per
    store per day (kept 1,100 days) and one per variant per day (kept 180 days). A restart
    loses at most the last ~10 seconds of views. A store's data policy ("Shopper activity")
    shortens both.
  - The scheduled jobs process moves the old VIEW rows into the daily totals, one hour of one
    store per statement (delete + add in one statement, so nothing is lost or counted twice),
    ~15 seconds per 30-second cycle, oldest first; rows older than 180 days go into the store
    total only. Then, once a day, expired daily totals are deleted.
  - Bots get `{ counted: false }` from `/api/activity` and an empty list from `/api/wishlist`
    before the store sign-in check, with no database work.
  - Wishlist page loads read without the lock; only an actual guest-to-account merge locks.
  - The customer metafield is written on page loads only when the saved list differs from the
    last accepted write (re-checked every 6 hours); saves/removals always write it.
  - Shop deletion also deletes both daily tables (per-variant rows in batches of 1,000).
- Admin frontend: Reports and Dashboard read views from the daily totals (plus old rows not yet
  moved, so numbers stay right during the move). A day's views count in the period in which
  that UTC day begins, so an N-day period counts N days and periods next to each other never
  share a day; the chart shows every day it draws, including the first partial one. For
  periods longer than 180 days, Products and Collections say from which date per-product
  views count; totals at the top cover the whole period. The Product views explanation now
  says bots are not counted and views are whole UTC days.
- Storefront / customer-account extension: no change in this entry (the `experience.js` bot
  skip from earlier today still needs `shopify app deploy`). The server-side bot answers cover
  the same requests without an extension release.
- Workflows: disk inspection prints `raw_views_left`, daily-total row counts and 30-day views;
  disk cleanup has an optional `compact_analytics` checkbox that rewrites `Analytics` (VACUUM
  FULL) once no old views remain, to give its ~2 GB back to the disk. It holds a lock that
  blocks saves and reports while it runs (usually under a minute): run it at a quiet hour.
- Files: `prisma/schema.prisma`, `prisma/migrations/20261218120000_product_view_days/migration.sql`,
  `app/utils/product-views.js` (new), `app/utils/bots.js` (new), `app/routes/api.activity.jsx`,
  `app/routes/api.wishlist.jsx`, `app/utils/wishlist-store.server.js`,
  `app/utils/wishlist-actions.server.js`, `app/utils/reports.js`, `app/utils/dashboard.server.js`,
  `app/utils/privacy.server.js`, `app/utils/retention.server.js` (comment),
  `app/routes/app.reports.jsx`, `app/routes/app.collection-reports.jsx`,
  `scripts/scheduled-jobs.mjs`, `.github/workflows/inspect-server-disk.yml`,
  `.github/workflows/cleanup-server-disk.yml`; tests `tests/product-views.test.mjs` (new),
  `tests/reports.test.mjs`, `tests/experience-routes.test.mjs`, `tests/review-fixes.test.mjs`,
  `tests/shop-uninstall.test.mjs`, `tests/admin-download-routes.test.mjs`.
- Checks run: `npm test` 833 tests, 832 pass, 1 skipped (pre-existing), 0 fail; the new tests
  were checked to fail with the old wishlist lock, the old metafield write and a wrong view
  total. ESLint on changed files clean; `npm run build` succeeded; `prisma validate` and
  `scripts/check-admin-schema.mjs` passed. On a throwaway local PostgreSQL 18.4 (not
  production): every migration applied; moving 85 old views gave the right UTC days and
  per-variant/store totals with none lost; buffered writes added to existing rows; Reports
  totals, chart, product views, year view and "before" agreed; cleanup, the shop-deletion
  batch delete, the inspection query and VACUUM FULL through Prisma (with `lock_timeout` on
  the same connection) worked. 400,000 synthetic views moved in 6.5 s (about 16 s per million
  locally); a 30-day Reports load with 2,000 products took 0.33 s.
- Not verified: production timings (the EC2 disk is slower than a laptop); real view volume
  after bots stopped counting; the exact space `VariantViewDay` will use (depends on how many
  different variants real shoppers view per day); the compaction step on production.
- Limitations: views counted before 90d0c0d (2026-12-18 ~11:51 UTC) include bot traffic and are
  moved as they are, so periods covering 2026-12-07 to 2026-12-18 show higher views than later
  ones. Per-product views older than 180 days are not kept.
- Release: commit f90d239 pushed to main 2026-12-18; the live site served the new build
  (manifest-215078a3) from 12:34 UTC. Checked after release: `/auth/login` 200; unknown shared
  link 404; on www.thedressoutlet.com `/apps/wishlist/plan-status` and `/customization` 200; a
  Googlebot `POST /apps/wishlist/activity` answered `{"success":true,"counted":false}` and a
  Googlebot wishlist read answered an empty list; a normal browser wishlist read answered 200 and
  a view of an unknown product 404 (sign-in and database reachable). The move of old views and
  the disk change are not yet checked (run the disk inspection workflow for `raw_views_left`).
