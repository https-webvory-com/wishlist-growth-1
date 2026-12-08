import db from "../db.server";
import { env } from "node:process";
import { canRole, isOpenPermission, permissionForPath } from "./roles.js";
import { isOriginalAdminPath, roadmapEnabledForShop } from "./launch-mode.js";
import { requiredTier, tierAllows, TIER_LABELS } from "./plan-tiers.js";
import { shopPlanTier } from "./planLimit.server.js";

// Ad pages stay usable for stopping and cleaning up after a plan ends: a store that still
// has a Meta campaign draft or an ad connection can open them, pause or refresh a campaign
// and delete a connection, but not create or start anything.
const STOP_INTENTS = { "/app/ad-campaigns": ["pause", "refresh"], "/app/advertising": ["disconnect"] };
async function adCleanupAllowed(page, request, client, shop) {
  if (!STOP_INTENTS[page] || !["GET", "HEAD", "POST"].includes(request.method)) return false;
  const draft = await client.adCampaignDraft.findFirst({ where: { shop, provider: "meta" }, select: { id: true } });
  if (!draft && !await client.adConnection.findFirst({ where: { shop }, select: { id: true } })) return false;
  if (request.method !== "POST") return true;
  try { return STOP_INTENTS[page].includes((await request.clone().formData()).get("intent")); } catch { return false; }
}

// A page the shop's plan does not include: opening it goes to Plans & billing (keeping the
// embedded-app query), and saving or downloading answers 403.
async function requirePlanTier(path, url, request, client, shop) {
  const needed = requiredTier(path);
  if (needed === "free") return;
  const tier = await shopPlanTier(shop, client);
  if (tierAllows(tier, needed)) return;
  const page = path.replace(/\/+$/, "");
  if (await adCleanupAllowed(page, request, client, shop)) return;
  const download = url.searchParams.has("download") || page.endsWith("/download");
  if (["GET", "HEAD"].includes(request.method) && !download) {
    const target = new URL("/app/pricing", url);
    for (const key of ["shop", "host", "embedded", "locale"]) if (url.searchParams.has(key)) target.searchParams.set(key, url.searchParams.get(key));
    target.searchParams.set("locked", needed);
    throw new Response(null, { status: 302, headers: { Location: `${target.pathname}${target.search}` } });
  }
  throw new Response(`This needs the ${TIER_LABELS[needed]} plan. Upgrade in Plans & billing.`, { status: 403 });
}

export function staffIdentity(context) {
  const value = context.sessionToken?.sub || (context.session?.isOnline ? context.session.onlineAccessInfo?.associated_user?.id : null);
  const id = String(value || "").split("/").pop();
  return /^\d+$/.test(id) ? id : null;
}

export async function authorizeAdminContext(context, request, client = db, environment = env) {
  const url = new URL(request.url);
  let path;
  try { path = decodeURIComponent(url.pathname).replace(/\/+/g, "/").toLowerCase(); } catch { throw new Response("Invalid path", { status: 400 }); }
  if (!/^\/app(?:\/|$)/.test(path)) return context;
  if (!roadmapEnabledForShop(context.session.shop, environment) && !isOriginalAdminPath(path)) {
    let stopOnly = false;
    if (path.replace(/\/+$/, "") === "/app/ad-campaigns" && ["GET", "HEAD", "POST"].includes(request.method)) {
      const exists = await client.adCampaignDraft.findFirst({ where: { shop: context.session.shop, provider: "meta" }, select: { id: true } });
      if (exists) {
        if (request.method !== "POST") stopOnly = true;
        else try { const intent = (await request.clone().formData()).get("intent"); stopOnly = ["pause", "refresh"].includes(intent); } catch { /* Invalid body never permits a financial action. */ }
      }
    }
    if (!stopOnly) throw new Response("Not found", { status: 404 });
  }
  const shop = context.session.shop, staffId = staffIdentity(context);
  let configured = await client.teamMember.count({ where: { shop, role: "owner" } }) > 0;
  // Operator-controlled bootstrap; no first-visitor or form-based owner assignment.
  if (!configured && staffId && environment.APP_TEAM_OWNER_SHOP === shop && environment.APP_TEAM_OWNER_STAFF_ID === staffId) {
    await client.teamMember.upsert({ where: { shop_staffId: { shop, staffId } }, create: { shop, staffId, role: "owner" }, update: { role: "owner" } });
    configured = true;
  }
  const member = configured && staffId ? await client.teamMember.findUnique({ where: { shop_staffId: { shop, staffId } } }) : null;
  const role = configured ? member?.role || "unassigned" : "legacy";
  const permission = permissionForPath(path, request.method === "HEAD" ? "GET" : request.method);
  const allowed = !configured || isOpenPermission(permission) || canRole(role, permission);
  const access = { configured, role, staffId };
  if (!allowed || !["GET", "HEAD"].includes(request.method) || url.searchParams.has("download")) await client.auditEntry.create({ data: { shop, actor: staffId || "shop-admin", action: allowed ? url.searchParams.has("download") ? "export_attempt" : "admin_request_attempt" : "access_denied", target: path.slice(0, 180), details: { method: request.method, permission, role } } });
  if (!allowed) throw new Response("Your app role does not allow this action.", { status: 403 });
  await requirePlanTier(path, url, request, client, shop);
  if (member && staffId && Number.isFinite(context.sessionToken?.exp)) {
    const verifiedUntil = new Date(Math.min(context.sessionToken.exp * 1000, Date.now() + 300000));
    await client.teamMember.updateMany({ where: { shop, staffId, role }, data: { verifiedUntil } });
  }
  return { ...context, access };
}
