import assert from "node:assert/strict";
import test from "node:test";
import { load } from "./helpers/modules.mjs";

test("scheduled worker dispatches through the private installed-shop gate and only clears old forecast jobs", async () => {
  const handlers = {}, requests = [], markersRemoved = [], empty = { findMany: async () => [] };
  let disconnected = false, purged = false;
  const db = { metaCampaignStop: { findMany: async query => { assert.ok(query.where.nextAttemptAt.lte); return [{ shop: "uninstalled.myshopify.com" }]; } }, adCampaignDraft: { findMany: async query => { assert.deepEqual(Array.from(query.where.shop.notIn), ["fixture.myshopify.com"]); return [{ shop: "rollback.myshopify.com" }]; } }, settings: empty, reportSchedule: empty, dataPolicy: empty, productAlertJob: empty, adConnection: empty, adOAuthAttempt: { deleteMany: async () => {} },
    priceDropDigestItem: { findMany: async query => { assert.ok(new Date(query.where.queuedAt.lte) <= new Date(Date.now() - 3599000)); assert.equal(query.where.shop, undefined); return [{ shop: "digest.myshopify.com" }, { shop: "both.myshopify.com" }]; } },
    // "back" installed the app again: its marker is removed and its emails run.
    session: { findMany: async query => { assert.deepEqual(Array.from(query.where.shop.in), ["gone.myshopify.com", "both.myshopify.com", "back.myshopify.com"]); return [{ shop: "back.myshopify.com" }]; } },
    uninstalledShop: { deleteMany: async query => { markersRemoved.push(...query.where.shop.in); }, findMany: async query => { if (!query.where) return [{ shop: "gone.myshopify.com" }, { shop: "both.myshopify.com" }, { shop: "back.myshopify.com" }]; assert.ok(new Date(query.where.uninstalledAt.lte) <= new Date(Date.now() - 7 * 86400000 + 1000)); return [{ shop: "gone.myshopify.com" }]; } },
    stockAlertJob: { findMany: async query => { assert.ok(new Date(query.where.nextAttemptAt.lte) <= new Date()); assert.equal(query.where.shop, undefined); return [{ shop: "stock.myshopify.com" }, { shop: "both.myshopify.com" }, { shop: "back.myshopify.com" }]; } },
    forecastJob: {
      deleteMany: async query => { assert.ok(new Date(query.where.requestedAt.lt) < new Date()); purged = true; },
      findMany: async () => assert.fail("Sales forecasts were removed; no forecast work is dispatched"),
    }, $disconnect: async () => { disconnected = true; },
  };
  await load("scripts/scheduled-jobs.mjs", {
    "@prisma/client": { PrismaClient: class { constructor() { return db; } } },
    "node:timers/promises": { setTimeout: async () => handlers.SIGTERM() },
  }, { process: { env: { INTERNAL_APP_URL: "http://127.0.0.1:4181", RECOVERY_CRON_SECRET: "x".repeat(40), APP_ROADMAP_SHOPS: "fixture.myshopify.com" }, on: (name, callback) => { handlers[name] = callback; } }, AbortController, AbortSignal,
    fetch: async (url, options) => {
      if (url.pathname === "/auth/login") return new Response("ready");
      assert.equal(url.pathname, "/internal/jobs"); assert.equal(options.headers.Authorization, `Bearer ${"x".repeat(40)}`); requests.push(JSON.parse(options.body)); return new Response("{}");
    },
  });
  assert.deepEqual(requests, [{ shop: "gone.myshopify.com", task: "shop-cleanup" }, { shop: "uninstalled.myshopify.com", task: "campaign-stops" }, { shop: "rollback.myshopify.com", task: "campaign-stops" }, { shop: "stock.myshopify.com", task: "email-alerts" }, { shop: "back.myshopify.com", task: "email-alerts" }, { shop: "digest.myshopify.com", task: "email-alerts" }]); assert.ok(disconnected && purged);
  assert.deepEqual(markersRemoved, ["back.myshopify.com"]);
});
