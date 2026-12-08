/* global process */
import db from "../db.server";
import { validJobAuthorization } from "../utils/job-auth.server";
import { runRecovery } from "../utils/recovery.server";
import { runReportSchedules } from "../utils/report-schedules.server";
import { applyRetention } from "../utils/retention.server";
import { runProductAlerts } from "../utils/product-alerts.server";
import { runPriceDropDigests } from "../utils/price-drop-digest.server";
import { runStockAlerts } from "../utils/stock-alerts.server";
import { redactShop } from "../utils/privacy.server";
import { runAudienceSync } from "../utils/ad-sync.server";
import { runMetaCampaignStops } from "../utils/meta-campaign-stops.server";
import { roadmapEnabledForShop } from "../utils/launch-mode";
const SHOP_CLEANUP_AFTER_MS = 7 * 86400000;
export async function action({ request }) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!validJobAuthorization(request.headers.get("Authorization"), process.env.RECOVERY_CRON_SECRET)) return new Response("Unauthorized", { status: 401 });
  let body; try { body = await request.json(); } catch { return new Response("Invalid JSON", { status: 400 }); }
  const { shop, task } = body || {};
  if (typeof shop !== "string" || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) || !["recovery", "reports", "retention", "alerts", "audiences", "campaign-stops", "email-alerts", "shop-cleanup"].includes(task)) return new Response("Invalid job", { status: 400 });
  const enabled = roadmapEnabledForShop(shop, process.env);
  if (task === "campaign-stops") {
    const pending = await db.metaCampaignStop.findFirst({ where: { shop }, select: { id: true } });
    const existing = await db.adCampaignDraft.findFirst({ where: { shop, provider: "meta", status: { in: ["active", "controlling", "control_uncertain"] } }, select: { id: true } });
    if (!pending && (enabled || !existing)) return new Response("No stop-only cleanup", { status: 404 });
    return Response.json(await runMetaCampaignStops(shop), { headers: { "Cache-Control": "private, no-store" } });
  }
  // Fallback for stores uninstalled at least 7 days ago whose shop/redact never arrived:
  // delete their data. A store that installed the app again only loses the marker.
  if (task === "shop-cleanup") {
    const marker = await db.uninstalledShop.findUnique({ where: { shop } });
    if (!marker || new Date(marker.uninstalledAt) > new Date(Date.now() - SHOP_CLEANUP_AFTER_MS)) return new Response("No cleanup due", { status: 404 });
    if (await db.session.findFirst({ where: { shop }, select: { id: true } })) {
      await db.uninstalledShop.deleteMany({ where: { shop } });
      return Response.json({ reinstalled: true }, { headers: { "Cache-Control": "private, no-store" } });
    }
    await redactShop(shop);
    return Response.json({ redacted: true }, { headers: { "Cache-Control": "private, no-store" } });
  }
  // Stock and price drop email alerts are an original feature: they run for every installed
  // store. Stock alerts go first; the digest then waits if a Flow alert was just sent.
  if (task === "email-alerts") {
    if (!await db.session.findFirst({ where: { shop, isOnline: false }, select: { id: true } })) return new Response("Shop not installed", { status: 404 });
    const stock = await runStockAlerts(shop);
    const priceDrops = await runPriceDropDigests(shop);
    return Response.json({ stock, priceDrops }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (!enabled && !(task === "audiences" && await db.adConnection.findFirst({ where: { shop, enabled: false, eraseRequestedAt: { not: null } }, select: { id: true } }))) return new Response("Roadmap not enabled for this shop", { status: 404 });
  if (!await db.session.findFirst({ where: { shop, isOnline: false }, select: { id: true } }) && !(task === "audiences" && await db.adConnection.findFirst({ where: { shop, enabled: false, eraseRequestedAt: { not: null } }, select: { id: true } }))) return new Response("Shop not installed", { status: 404 });
  const result = task === "recovery" ? await runRecovery(shop) : task === "audiences" ? await runAudienceSync(shop, new Date(), { cleanupOnly: !enabled }) : task === "alerts" ? await runProductAlerts(shop) : task === "reports" ? await runReportSchedules(shop) : await applyRetention(shop);
  return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
