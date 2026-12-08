# Backend plan

Step-by-step list of the backend work for Wishlist Growth: what is already done, what is
left, and in which order. The admin screens were redesigned up to 2026-12-07; this plan
covers the server side (APIs, webhooks, background jobs, database, integrations).

How to use this file:

- Work top to bottom. A later step may depend on an earlier one.
- Mark a task `[x]` only when the code is merged **and** its tests pass. If a step also
  needs a live check, mark the "Live check" line only after you observed it on a store.
- When a step is finished, add a dated entry to `WORK_LOG.md` (what changed, files,
  checks run) and update the "Status" line of the step here.
- Never put secrets, API keys, tokens or customer data in this file.

Status legend: **Not started** · **In progress** · **Done (local)** · **Live**

Source of this plan: backend audit of 2026-12-07 (code and `WORK_LOG.md` were read; the
items marked "confirmed" were checked directly in the code).

---

## Before starting any backend step

- [ ] **Database file for production.** On the `designer` branch `prisma/schema.prisma`
  uses `sqlite` for local development; production (`main`) uses `postgresql`. Releases
  leave this file out on purpose. Any step that changes the database must write its
  migration for **Postgres** and change the schema on `main` (or a branch from `main`),
  otherwise `prisma migrate deploy` fails in production. Postgres-only code such as
  `createMany({ skipDuplicates: true })` fails locally on SQLite (2026-12-08: a move to a
  local Postgres was tried and undone, because no local Postgres password or Docker was
  available).
- [ ] Decide where backend work happens: a branch from `main` (recommended for database
  changes) or `designer` with the file-level release method in `WORK_LOG.md`.
- [ ] Optional safety check: a test or CI step that fails if the schema on `main` is not
  `postgresql`.

---

## What already works (done)

These parts are built and covered by tests. "Live" means it was seen working on a store.

| Part | Main files | Status |
| --- | --- | --- |
| Save / remove products, guest list joined to account on login | `app/utils/wishlist-actions.server.js`, `app/utils/wishlist-store.server.js`, `app/routes/api.wishlist.jsx` | Live (guest save, reload, share, remove and account Profile block checked 2026-12-01/02) |
| Activity events (view, add, remove, add to cart) | `app/routes/api.activity.jsx` | Live with the core wishlist |
| Sales from the wishlist (order webhooks, refunds) | `app/routes/webhooks.order_create.jsx`, `app/routes/webhooks.orders_updated.jsx`, `app/utils/revenue.server.js` | Webhooks run live; report totals not yet compared with real paid/refunded orders |
| Plan limit (server refuses saves over the limit, storefront hides the wishlist) | `app/utils/planLimit.server.js`, `app/utils/wishlist-actions.server.js` | Done (local), consistent between server and storefront |
| Storefront API security (app proxy signature, POS/account session tokens, headless signature + single-use nonce, internal jobs secret) | `app/routes/api.*.jsx`, `app/utils/headless-auth.server.js`, `app/routes/internal.jobs.jsx` | Done (local) |
| Webhook subscriptions | `shopify.app.toml` | All 9 subscriptions have a handler and no handler is missing a subscription |
| Background worker (reminders, report schedules, retention, ad sync) | `scripts/start-services.mjs`, `scripts/scheduled-jobs.mjs` | Worker confirmed running in production; rows are claimed with a lease so two workers do not send twice |
| Shopify Flow triggers and templates | `extensions/` (8 triggers + `check-item-in-wishlist` action) | Extensions deployed; not yet installed/tested in a merchant's Flow |

---

## Step 1 - Respect marketing consent in product alerts

**Status:** Code done 2026-12-08 (not yet released; live check pending) · **Size:** Small-Medium · **Priority:** Highest

**Problem (confirmed):** price drop, low stock, sold out and back-in-stock alerts sent
through Klaviyo or Shopify Flow from `app/routes/webhooks.products_update.jsx` do not
check the shopper's email marketing consent or the app's own unsubscribe flag
(`EmailPreference`). Reminders already check both (`app/utils/recovery.server.js`) and
the SMS/push alert path checks SMS consent (`app/utils/product-alerts.server.js`). The
"Added to Wishlist" Klaviyo event in `app/utils/wishlist-actions.server.js` has no check
either.

**Decision needed first:** when a shopper has not agreed to marketing, should the app
(a) not send the alert at all (recommended, matches reminders), or (b) still send the
event to Klaviyo and let the merchant filter there?

Tasks:

- [x] Reuse the consent check from `recovery.server.js` (Shopify `emailMarketingConsent`
  = subscribed, and not unsubscribed in `EmailPreference`).
- [x] Apply it before every Klaviyo event and Flow trigger in `webhooks.products_update.jsx`
  (helper `app/utils/email-consent.server.js`, `marketingEmail`).
- [x] Decision (owner, 2026-12-08): option (a), only subscribed shoppers. Applied to the
  "Added to Wishlist", "Removed from Wishlist" and "Wishlist Item to Cart" Klaviyo events
  and Flow triggers too.
- [x] Tests in `tests/product-webhooks.test.mjs`: subscribed shopper gets the alert;
  not subscribed, unsubscribed and guest shoppers do not.
- [x] Update the Alerts & integrations page text and the Help & FAQ answer
  (`app/utils/faq-content.js`, "What alerts can shoppers get?").
- [ ] Live check: one subscribed and one not-subscribed test customer save the same
  product; lower its price; only the subscribed one gets the alert.

---

## Step 2 - Database speed (indexes and plan-limit count)

**Status:** Done in code 2026-12-08 (not released) · **Size:** Small · **Priority:** High

**Problem (confirmed):** the `Analytics` table has no index on `(shop, eventType,
createdAt)`. The plan limit counts saves with that filter on every storefront plan-status
request and every save, and the dashboard uses it too. Purchase checks by wishlist
(`wishlistId`) have no index either.

Tasks:

- [x] Postgres migration adding `@@index([shop, eventType, createdAt])` to `Analytics`.
- [x] Postgres migration adding an index for wishlist purchase checks
  (`wishlistId`, `variantId`, `eventType`), after confirming the exact query.
- [x] Make `checkPlanLimit` cheaper (`cachedPlanLimit`; alert checks read only the plan): short in-memory cache per shop (for example 30-60
  seconds) for the storefront plan-status call; the save path keeps the exact count.
- [x] Run the migration test (PGlite) and the full test suite.
- [ ] Live check: migration applied on deploy; storefront plan-status still correct.

---

## Step 3 - Make the product-update webhook fast and reliable

**Status:** Mostly done in code 2026-12-08 (not released; inventory webhook check left) · **Size:** Medium-Large · **Priority:** High

**Done (price drops, 2026-12-08, local):** price drops are no longer sent from the webhook.
They are queued (`PriceDropDigestItem`) and the worker sends one grouped email per shopper
(1 hour wait, once a day, up to 6 products, "N more"). See
`app/utils/price-drop-digest.server.js` and the WORK_LOG entry of that date.

**Done (stock alerts, 2026-12-08, local):** sold out, low stock and back in stock are queued
(`StockAlertJob`) and sent by the worker (`app/utils/stock-alerts.server.js`). The webhook
now only queues and saves the baseline in one transaction.

**Problem:** `webhooks.products_update.jsx` does all the work inside the webhook request:
queries per variant and per saved item, a customer email lookup, and for each event two
metafield writes (28 fields). With many savers this can exceed Shopify's webhook time
limit, causing retries, missed or double alerts. Two events at the same time can
overwrite the same customer metafields. Inventory-only changes may not send
`products/update`, so some stock alerts can be missed (needs checking).

Tasks:

- [x] Webhook only records what changed (price/stock transitions) as queued jobs and
  answers Shopify at once; reuse the `ProductAlertJob` pattern and the worker lease.
- [x] Worker sends the Klaviyo events / Flow triggers in batches, with retry and a
  "sent" marker so a retry never sends twice.
- [x] Remove the shared metafield race: Flow alerts for one shopper are kept 2 minutes
  apart, because the merchant's Flow email templates read the customer metafields.
- [ ] (Partly 2026-12-08: payloads without `inventory_management` handled by `stockTracked`; order-driven stock changes still to be seen on a store.) Check whether stock changes arrive via `products/update`; if not, add the
  `inventory_levels/update` webhook and the needed scope (this needs a Shopify app
  deploy and merchants to approve the new scope).
- [x] Tests: large number of savers, retry without double send, concurrent events.
- [ ] Live check: change price and stock of a saved product on a test store; alerts
  arrive once.

---

## Step 4 - Uninstall and privacy deletion that always finishes

**Status:** Done in code 2026-12-08 (not released; live check pending) · **Size:** Medium · **Priority:** Medium-High

**Problem:** `app/utils/privacy.server.js` deletes all of a store's data in one database
transaction with the default timeout and loads all event IDs at once. For a large store
this can time out, so Shopify retries a compliance webhook that must succeed.
Uninstall also deletes the plan and activity history, so reinstalling resets the Free
plan's lifetime limit of 500 saves.

Tasks:

- [x] Delete in batches (like retention does, 1,000 rows at a time) or with a longer,
  explicit transaction timeout.
- [x] Decision (owner, 2026-12-08): uninstall keeps the data until `shop/redact` (48 hours), with a 7-day worker fallback. On uninstall, keep a minimal record of Free-plan usage so reinstalling
  does not reset the limit? (Check Shopify's data rules for `shop/redact` first: after
  `shop/redact`, store data must be removed.)
- [x] Tests with many rows; redaction completes and is safe to run twice.
- [ ] Live check: a real customer data request and a test uninstall on a test store.

---

## Step 5 - Encrypt saved API keys

**Status:** Done in code 2026-12-08 (not released; live check pending) · **Size:** Medium · **Priority:** Medium

**Done:** `app/utils/settings-secrets.server.js` encrypts on save, decrypts where used, and the
worker encrypts old plain keys. Needs a fixed `RECOVERY_CREDENTIAL_KEY` in production; without
it keys stay plain text as before.

**Problem (confirmed):** the Klaviyo private key is saved as plain text
(`app/routes/app.settings.jsx`, schema field `klaviyoPrivateKey`), and so are the Brevo,
Mailchimp and Omnisend keys. Twilio, headless and ad tokens already use the credential
vault (`app/utils/credential-vault.server.js`).

Tasks:

- [x] Save these keys with `sealCredential` and read them with the vault.
- [x] Existing keys encrypted by the worker (no migration needed: same columns).
- [x] Keep working if the vault key is not configured (plain text as before, no crash).
- [x] Tests: saved value is not plain text; sending still works; disconnect clears it.
- [ ] Live check: an existing Klaviyo store still sends after the change.

---

## Step 6 - Monitoring, rate limits and safer deploys

**Status:** Not started · **Size:** Medium · **Priority:** Medium

**Problem:** only `console` logs exist; job failures are only warnings, so failures go
unnoticed. Public storefront APIs (`api/activity`, `api/wishlist`) have no general rate
limit, so activity numbers can be inflated. Deploys stop the old container before the
new one starts, which caused real 502 errors on 2026-10-30.

Tasks:

- [ ] Error tracking (choose a service) or at least structured error logs with an alert
  for job failures and webhook errors.
- [ ] Simple rate limit per shop + visitor for `api/activity` and `api/wishlist`.
- [ ] Deploy: start the new container, check health, then stop the old one.
- [ ] Live check: a deploy with no 502s; a forced job failure shows up in the alert.

---

## Step 7 - Live checks on a test store

**Status:** Not started · **Size:** Medium (developer + store owner) · **Priority:** Before
turning the new pages on for all stores

Most parts are tested only locally. Check each once on a test store and record the
result in `WORK_LOG.md`:

- [ ] Paid plan: upgrade, trial, cancel back to Free.
- [ ] Sales: wishlist report totals match real paid and refunded test orders.
- [ ] Shopify Flow: install the templates, receive a price drop / back-in-stock email.
- [ ] Klaviyo: alert events arrive and a Klaviyo flow sends.
- [ ] Reminders: one reminder email arrives at the right time (roadmap store).
- [ ] Scheduled reports: staff receive the report link.
- [ ] Privacy: a real customer data request and customer redact.
- [ ] POS: load a customer's wishlist on a POS device.
- [ ] Hydrogen: only if a headless store will use it.
- [ ] Brevo, Mailchimp, Omnisend, SMS (Twilio), push, ads: only for the ones that will
  be offered.

---

## Step 8 - Turn the new pages on for all stores

**Status:** In progress (on for every store from the deploy; watching) · **Size:** Small (setting) · **Priority:** The owner chose to turn it on for every store now (public app)

Many pages (Wishlist reports, Campaigns, Reminders, Features, Stores, Team, Scheduled
reports, POS & Hydrogen, Data retention, Audit history) and the background worker only run
for stores listed in the server setting `APP_ROADMAP_SHOPS`.

- [x] Code: `APP_ROADMAP_ALL_SHOPS=true` turns the rollout on for every installed store,
  including the background worker (2026-12-07, `app/utils/launch-mode.js`).
- [x] `APP_ROADMAP_ALL_SHOPS=true` is passed by the deploy workflow (`docker run -e`), so it
  no longer depends on the server `.env` (2026-12-07).
- [ ] Decide whether any page should stay hidden for everyone.
- [ ] Watch errors and job load for a few days after turning it on.

---

## Smaller items found in the audit (do when convenient)

- [x] (Done 2026-12-08: email now reads `defaultEmailAddress`; SMS unchanged until Shopify's replacement exists.) `Customer.emailMarketingConsent` is deprecated in Admin API 2026-10 (use
  `defaultEmailAddress.marketingState`). The app uses API 2026-04, where it still works;
  change `GET_CUSTOMER_EMAIL`, `app/utils/recovery.server.js` and the guest-recovery query
  when the app's API version is raised (found 2026-12-08).

- [ ] `FULL_ACCESS_STORES` (stores with free full access) is written in code
  (`app/utils/planLimit.server.js`); move it to a setting.
- [x] When a paid store goes over its monthly limit, all alerts and reminders stop
  (`hasIntegrationAccess`). Owner decided 2026-12-08: keep them running; only new saves stop
  (`hasAlertAccess`).
- [ ] Webhook API version in `shopify.app.toml` and the Admin API version in
  `app/shopify.server.js` differ; align them on the next Shopify version update.
- [ ] Add tests for modules without any: `app/utils/dashboard.server.js`,
  `app/utils/admin-export.server.js`, `api.plan-status`, `api.recommendations`,
  `api.customization`, `webhooks.app.scopes_update`.
- [ ] One store's storefront requests return 401 because it has no saved session; the
  merchant must open the app once (already listed in `WORK_LOG.md`).
