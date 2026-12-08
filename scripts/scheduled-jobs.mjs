import { PrismaClient } from "@prisma/client";
import { setTimeout as delay } from "node:timers/promises";
import { roadmapAllShops, roadmapShopFilter } from "../app/utils/launch-mode.js";
import { encryptSavedKeys } from "../app/utils/settings-secrets.server.js";
const db = new PrismaClient();
const base = process.env.INTERNAL_APP_URL;
const secret = process.env.RECOVERY_CRON_SECRET;
if (!base || !secret || secret.length < 32) throw new Error("Internal scheduler configuration is missing.");
let stopped = false, offset = 0;
const shutdown = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => { stopped = true; shutdown.abort(); });
while (!stopped) {
  try {
    const ready = await fetch(new URL("/auth/login", base), { signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(5000)]), redirect: "error" });
    await ready.body?.cancel();
    if (ready.ok) {
      await db.adOAuthAttempt.deleteMany({ where: { expiresAt: { lte: new Date() } } });
      // Sales forecasts were removed (2026-12-04); clear leftover jobs (and their order
      // IDs) a week after they were requested.
      await db.forecastJob.deleteMany({ where: { requestedAt: { lt: new Date(Date.now() - 7 * 86400000) } } });
      // Email service keys saved before encryption are encrypted a few at a time.
      await encryptSavedKeys(db).catch(error => console.error("Saved key encryption failed:", error?.message || error));
      const enabledShops = roadmapShopFilter(process.env);
      const allShops = roadmapAllShops(process.env);
      const [recovery, reports, retention, alerts, audiences, campaignStops, rollbackCampaigns, digests, stockAlerts] = await Promise.all([
        db.settings.findMany({ where: { shop: enabledShops, recoveryEnabled: true }, select: { shop: true } }),
        db.reportSchedule.findMany({ where: { shop: enabledShops, enabled: true }, distinct: ["shop"], select: { shop: true } }),
        db.dataPolicy.findMany({ where: { shop: enabledShops, enabled: true }, select: { shop: true } }),
        db.productAlertJob.findMany({ where: { shop: enabledShops, status: { in: ["pending", "sending"] } }, distinct: ["shop"], select: { shop: true } }),
        db.adConnection.findMany({ where: { OR: [{ eraseRequestedAt: { not: null } }, { shop: enabledShops, enabled: true, lastRunAt: null }, { shop: enabledShops, enabled: true, lastRunAt: { lte: new Date(Date.now() - 3600000) } }, { shop: enabledShops, members: { some: { desired: false, nextAttemptAt: { lte: new Date() } } } }] }, distinct: ["shop"], select: { shop: true } }),
        db.metaCampaignStop.findMany({ where: { nextAttemptAt: { lte: new Date() } }, distinct: ["shop"], select: { shop: true } }),
        // Stores taken out of the rollout get their running Meta campaigns stopped; with APP_ROADMAP_ALL_SHOPS=true no store is outside.
        allShops ? [] : db.adCampaignDraft.findMany({ where: { shop: { notIn: enabledShops.in }, provider: "meta", status: { in: ["active", "controlling", "control_uncertain"] } }, distinct: ["shop"], select: { shop: true } }),
        // Stock alerts and price drop digests are the original email alerts, so every store, not only the rollout.
        db.priceDropDigestItem.findMany({ where: { queuedAt: { lte: new Date(Date.now() - 3600000) } }, distinct: ["shop"], select: { shop: true } }),
        db.stockAlertJob.findMany({ where: { nextAttemptAt: { lte: new Date() } }, distinct: ["shop"], select: { shop: true } }),
      ]);
      const tasks = [...[...new Set([...campaignStops, ...rollbackCampaigns].map(row => row.shop))].map(shop => ({ shop, task: "campaign-stops" })), ...recovery.map(row => ({ shop: row.shop, task: "recovery" })), ...alerts.map(row => ({ shop: row.shop, task: "alerts" })), ...[...new Set([...stockAlerts, ...digests].map(row => row.shop))].map(shop => ({ shop, task: "email-alerts" })), ...audiences.map(row => ({ shop: row.shop, task: "audiences" })), ...reports.map(row => ({ shop: row.shop, task: "reports" })), ...retention.map(row => ({ shop: row.shop, task: "retention" }))];
      const batch = Array.from({ length: Math.min(20, tasks.length) }, (_, i) => tasks[(offset + i) % tasks.length]);
      offset = tasks.length ? (offset + batch.length) % tasks.length : 0;
      for (const task of batch) {
        if (stopped) break;
        const response = await fetch(new URL("/internal/jobs", base), { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify(task), signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(120000)]), redirect: "error" });
        await response.arrayBuffer();
        if (!response.ok) console.warn(`Scheduled ${task.task} job returned HTTP ${response.status}.`);
      }
    }
  } catch { if (!stopped) console.warn("Scheduled job cycle failed; it will retry."); }
  if (!stopped) await delay(30000, undefined, { signal: shutdown.signal }).catch(() => {});
}
await db.$disconnect();
