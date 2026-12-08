import db from "../db.server";
import { env } from "node:process";
import { PLAN_LIMITS } from "../billingPlanText/planLimits";
import { tierAllows, tierForPlan, TIER_LABELS } from "./plan-tiers";

// A paid plan with saves left this month. tier "pro" also needs the Pro plan (or Custom
// Free, or one of the owner's own stores): ads and scheduled reports.
export async function hasIntegrationAccess(shop, tier = "starter") {
  const status = await checkPlanLimit(shop);
  return status.planName !== "Free" && !status.isExceeded && tierAllows(tierForPlan(status.planName), tier);
}

// Alerts and reminders to shoppers who already saved products keep running on a paid plan
// even when the month's save limit is reached; only new saves stop then (owner's decision,
// 2026-12-08). Free plans have no alerts.
export async function hasAlertAccess(shop, client = db) {
  // Only the plan matters here, so the saves are not counted.
  return (await currentPlanName(shop, client)) !== "Free";
}

// The shop's active plan name ("Free" without an active paid plan), without counting saves.
export async function currentPlanName(shop, client = db) {
  if (isFullAccessStore(shop)) return "Pro Monthly";
  const plan = await client.plan.findUnique({ where: { shop } });
  return plan?.status === "ACTIVE" && Object.hasOwn(PLAN_LIMITS, plan.planName) ? plan.planName : "Free";
}

// The storefront asks for the plan status on page loads. A copy up to 30 seconds old is
// used there; saving an item always counts exactly (checkPlanLimit inside the save).
const PLAN_STATUS_TTL_MS = 30000;
const planStatusCache = new Map();
export async function cachedPlanLimit(shop, now = Date.now()) {
  const hit = planStatusCache.get(shop);
  if (hit && hit.expires > now) return hit.value;
  const value = await checkPlanLimit(shop);
  if (planStatusCache.size > 5000) planStatusCache.clear();
  planStatusCache.set(shop, { value, expires: now + PLAN_STATUS_TTL_MS });
  return value;
}

export async function requireAlertAccess(shop) {
  if (!(await hasAlertAccess(shop))) throw new Response("A paid plan is required for alerts and reminders", { status: 403 });
}

export async function requireIntegrationAccess(shop, tier = "starter") {
  if (!(await hasIntegrationAccess(shop, tier))) throw new Response(tier === "pro" ? `The ${TIER_LABELS.pro} plan is required` : "An active paid plan with remaining usage is required", { status: 403 });
}

// The app owner's own stores: full Pro access without a Shopify subscription. More stores
// can be added on the server without a code change: env FULL_ACCESS_STORES, a comma-separated
// list of .myshopify.com domains (added to these, never replacing them).
const FULL_ACCESS_STORES = [
  "thedressoutlet.myshopify.com", // TDO
  "thedressoutletuk.myshopify.com", // TDO UK
  "wholesaledressoutlet.myshopify.com", // Wholesale Dress Outlet
  "discountdresses.myshopify.com", // KO Couture (KOS)
  "immediateapparel.myshopify.com", // Immediate Apparel
  "collection-filter-pro.myshopify.com", // Collection Filter (owner's store)
];

export function isFullAccessStore(shop, environment = env) {
  const domain = String(shop || "").trim().toLowerCase();
  if (!domain) return false;
  const extra = String(environment?.FULL_ACCESS_STORES || "").split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  return FULL_ACCESS_STORES.includes(domain) || extra.includes(domain);
}

// Free, Starter or Pro: which admin pages the shop can open (see plan-tiers.js).
export async function shopPlanTier(shop, client = db) {
  return tierForPlan(await currentPlanName(shop, client));
}

/**
 * Calculates the current wishlist usage for a shop based on its plan.
 * @param {string} shop - The shop domain
 */
export async function checkPlanLimit(shop, client = db) {
  // Check if shop is in full access override list
  if (isFullAccessStore(shop)) {
    return {
      planName: "Pro Monthly",
      limit: 9999999,
      used: 0,
      remaining: 9999999,
      isExceeded: false,
      type: "monthly",
      resetDate: null,
      isVip: true,
    };
  }

  // 1. Get shop's current plan from DB
  const plan = await client.plan.findUnique({ where: { shop } });
  
  const planName = plan?.status === "ACTIVE" && Object.hasOwn(PLAN_LIMITS, plan.planName) ? plan.planName : "Free";
  const limitConfig = PLAN_LIMITS[planName] || PLAN_LIMITS["Free"];
  
  let usageCount = 0;
  let lastResetDate = null;

  if (limitConfig.type === "lifetime") {
    // Free Plan: Count all ADD events ever
    usageCount = await client.analytics.count({
      where: { 
        shop, 
        eventType: "ADD" 
      }
    });
  } else {
    // Paid Plans: Count ADD events in current billing cycle
    // If we don't have a currentPeriodEnd, fallback to start of current month
    if (plan?.currentPeriodEnd && !planName.includes("Annual")) {
      // Shopify's currentPeriodEnd is the NEXT billing date.
      // Monthly subscriptions use Shopify's 30-day interval.
      const resetDate = new Date(plan.currentPeriodEnd);
      resetDate.setUTCDate(resetDate.getUTCDate() - 30);
      lastResetDate = resetDate;
    } else {
      const fallbackDate = new Date();
      fallbackDate.setUTCDate(1);
      fallbackDate.setUTCHours(0, 0, 0, 0);
      lastResetDate = fallbackDate;
    }

    usageCount = await client.analytics.count({
      where: {
        shop,
        eventType: "ADD",
        createdAt: { gte: lastResetDate }
      }
    });
  }

  const isExceeded = usageCount >= limitConfig.limit;

  return {
    planName,
    limit: limitConfig.limit,
    used: usageCount,
    remaining: Math.max(0, limitConfig.limit - usageCount),
    isExceeded,
    type: limitConfig.type,
    resetDate: plan?.currentPeriodEnd || null,
  };
}

