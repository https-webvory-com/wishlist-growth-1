import { checkPlanLimit } from "../utils/planLimit.server";
import { roadmapForShop } from "../utils/rollout.server";
import { TIER_LABELS } from "../utils/plan-tiers";
import { isTestBilling } from "../utils/billing.server";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { planData } from "../billingPlanText/text";
import { getPlanDetails, getBillingReturnUrl } from "../billingPlanText/planDetails";
import { APP_SUBSCRIPTION_CREATE } from "../graphQl/mutations";
import { useState, useEffect, useRef } from "react";
import db from "../db.server";
import styles from "../styles/analytics.css?url";
import { Notes, formatCount } from "../components/ReportKit";

export const links = () => [
  { rel: "stylesheet", href: styles },
];

// ─── Loader: check current active subscription + sync to DB ───────────────────
export const loader = async ({ request }) => {
  const { billing, session } = await authenticate.admin(request);
  const shop = session.shop;

  try {
    const billingCheck = await billing.check();
    const activeSubscription = billingCheck.appSubscriptions[0];
    const currentPlan = activeSubscription ? activeSubscription.name : null;

    // If a paid subscription is active, sync it to DB
    if (currentPlan) {
      await db.plan.upsert({
        where: { shop },
        update: { planName: currentPlan, status: "ACTIVE", subscriptionId: activeSubscription.id, currentPeriodEnd: activeSubscription.currentPeriodEnd ? new Date(activeSubscription.currentPeriodEnd) : null },
        create: { shop, planName: currentPlan, status: "ACTIVE", subscriptionId: activeSubscription.id, currentPeriodEnd: activeSubscription.currentPeriodEnd ? new Date(activeSubscription.currentPeriodEnd) : null },
      });
    }

    if (!activeSubscription) {
      await db.plan.updateMany({ where: { shop, planName: { notIn: ["Free", "Custom Free"] } }, data: { planName: "Free", status: "ACTIVE", subscriptionId: null, currentPeriodEnd: null } });
    }
    // Read plan from DB (source of truth)
    let dbPlan = await db.plan.findUnique({ where: { shop } });
    if (!dbPlan) {
      dbPlan = await db.plan.upsert({
        where: { shop },
        update: {},
        create: { shop, planName: "Free", status: "ACTIVE" }
      });
    }

    // Calculate Limit Status
    let limitStatus = null;
    if (dbPlan) {
      limitStatus = await checkPlanLimit(shop);
    }

    return {
      currentPlan: limitStatus?.isVip ? limitStatus.planName : (dbPlan?.planName || "Free"),
      hasPlan: true,
      shop,
      limitStatus,
      roadmapFeaturesEnabled: roadmapForShop(shop),
      // Set when a page the plan does not include sent the merchant here (access.server.js).
      locked: TIER_LABELS[new URL(request.url).searchParams.get("locked")] || null,
    };
  } catch (e) {
    console.error("[Billing] Check failed:", e);
    let dbPlan = await db.plan.findUnique({ where: { shop } });
    if (!dbPlan) {
      dbPlan = await db.plan.upsert({
        where: { shop },
        update: {},
        create: { shop, planName: "Free", status: "ACTIVE" }
      });
    }
    let limitStatus = null;
    if (dbPlan) {
      limitStatus = await checkPlanLimit(shop);
    }
    return {
      currentPlan: dbPlan?.planName || "Free",
      hasPlan: !!dbPlan,
      shop,
      limitStatus,
      roadmapFeaturesEnabled: roadmapForShop(shop),
      locked: TIER_LABELS[new URL(request.url).searchParams.get("locked")] || null,
    };
  }
};

// ─── Action: handle Free plan selection OR paid billing ────────────────────────
export const action = async ({ request }) => {
  const { admin, session, billing } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");
  const planName = formData.get("plan");
  const shop = session.shop;

  // Handle Free plan selection — cancel active paid plan if exists, save to DB and reload pricing
  if (intent === "select_free") {
    try {
      const billingCheck = await billing.check();
      const activeSubscription = billingCheck.appSubscriptions[0];
      if (activeSubscription) {
        console.log("[Billing] Downgrading: Cancelling active paid subscription:", activeSubscription.id);
        await billing.cancel({
          subscriptionId: activeSubscription.id,
          isTest: isTestBilling(),
          prorate: true,
        });
      }
    } catch (e) {
      console.error("[Billing] Failed to cancel paid subscription during downgrade:", e);
      return { error: "Unable to cancel your subscription. Your plan has not changed." };
    }

    await db.plan.upsert({
      where: { shop },
      update: { planName: "Free", status: "ACTIVE", subscriptionId: null, currentPeriodEnd: null },
      create: { shop, planName: "Free", status: "ACTIVE" },
    });
    console.log("[Billing] Free plan selected/downgraded for:", shop);
    const { redirect } = await import("react-router");
    return redirect("/app/pricing");
  }

  if (!planName) return null;

  // Build returnUrl: after merchant approves, they land on the app home page
  const returnUrl = getBillingReturnUrl(shop);
  console.log("[Billing] returnUrl:", returnUrl);

  const response = await admin.graphql(APP_SUBSCRIPTION_CREATE, {
    variables: {
      name: planName,
      returnUrl,
      test: isTestBilling(),
      trialDays: 7,
      lineItems: [
        { plan: { appRecurringPricingDetails: getPlanDetails(planName) } },
      ],
    },
  });

  const { data } = await response.json();
  const { confirmationUrl, userErrors } = data.appSubscriptionCreate;

  console.log("[Billing] confirmationUrl:", confirmationUrl);

  if (userErrors?.length > 0) {
    console.error("[Billing] userErrors:", userErrors);
    return { error: userErrors[0].message };
  }

  return { confirmationUrl };
};

// ─── Component ───────────────────────────────────────────────────────────────
export default function Pricing() {
  const { currentPlan, hasPlan, limitStatus, roadmapFeaturesEnabled, locked } = useLoaderData();
  const upgradeFetcher = useFetcher();
  const cancelFetcher = useFetcher();

  // Pre-select Annual tab if current active plan is an Annual plan
  const isAnnualPlanActive = planData.some(plan => plan.annualName && plan.annualName === currentPlan);
  const [isAnnual, setIsAnnual] = useState(isAnnualPlanActive);
  const [loadingPlan, setLoadingPlan] = useState(null);
  const cancelModalRef = useRef(null);

  const handleUpgrade = (planName) => {
    setLoadingPlan(planName);
    upgradeFetcher.submit({ plan: planName }, { method: "POST" });
  };

  const handleSelectFree = () => {
    // Moving from a paid plan cancels it, so ask first (same confirmation as Cancel Plan).
    if (hasPlan && !["Free", "Custom Free"].includes(currentPlan)) {
      cancelModalRef.current?.showOverlay();
      return;
    }
    setLoadingPlan("Free");
    upgradeFetcher.submit({ intent: "select_free" }, { method: "POST" });
  };

  const handleCancel = () => {
    cancelModalRef.current?.showOverlay();
  };

  const confirmCancel = () => {
    cancelModalRef.current?.hideOverlay();
    cancelFetcher.submit({}, { method: "POST", action: "/app/cancel" });
  };

  useEffect(() => {
    if (upgradeFetcher.data?.confirmationUrl) {
      window.top.location.href = upgradeFetcher.data.confirmationUrl;
    }
    if (upgradeFetcher.data?.error) {
      console.error("[Billing] Error:", upgradeFetcher.data.error);
    }
    if (upgradeFetcher.state === "idle") {
      setLoadingPlan(null);
    }
  }, [upgradeFetcher.data, upgradeFetcher.state]);

  const isPlanLoading = (planName) => loadingPlan === planName && upgradeFetcher.state !== "idle";
  const isCancelling = cancelFetcher.state !== "idle";

  const unlimited = !limitStatus || limitStatus.limit >= 1000000;
  const used = Number(limitStatus?.used) || 0;
  const share = unlimited ? 0 : Math.min(100, Math.round(used / Math.max(1, limitStatus.limit) * 100));
  const tone = limitStatus?.isExceeded ? "is-bad" : share >= 80 ? "is-warn" : "is-ok";
  const currentInfo = planData.find(plan => plan.name === currentPlan || plan.annualName === currentPlan);
  const resetText = limitStatus?.type === "monthly" && limitStatus?.resetDate ? `Resets on ${new Date(limitStatus.resetDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.` : limitStatus?.type === "monthly" ? "Counts reset every billing month." : "Counted over the store's whole life on the Free plan.";
  const showPlans = () => document.getElementById("pr-plans")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <s-page inlineSize="large" heading="Plans & billing">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Plans &amp; billing</h1>
          <p className="dashboard-subtitle">See your plan and how much of it you have used. Change plan any time; billing goes through your Shopify invoice.</p>
        </div></div>
        {upgradeFetcher.data?.error && <s-banner tone="critical">{upgradeFetcher.data.error}</s-banner>}
        {cancelFetcher.data?.error && <s-banner tone="critical">{cancelFetcher.data.error}</s-banner>}
        {locked && <s-banner tone="info" heading={`That page is part of the ${locked} plan`}>Upgrade to {locked} or higher below to open it. Your current pages and data stay as they are.</s-banner>}

        <section className={`table-card rp-card pr-current ${tone}`}>
          <div className="pr-current-plan">
            <span className="report-filter-label">Current plan</span>
            <strong>{currentInfo?.title || currentPlan}{limitStatus?.isVip && <span className="st-chip is-ok">VIP full access</span>}</strong>
            <small>{limitStatus?.isVip ? "All features are unlocked for this store with no billing." : currentInfo?.description || ""}</small>
          </div>
          <div className="pr-usage">
            <div className="pr-usage-top">
              <span>Wishlist saves {limitStatus?.type === "monthly" ? "this month" : "used"}</span>
              <b>{unlimited ? `${formatCount(used)} · Unlimited` : `${formatCount(used)} of ${formatCount(limitStatus.limit)}`}</b>
            </div>
            <div className="pr-meter" role="meter" aria-label="Wishlist saves used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={unlimited ? 0 : share}><i style={{ width: `${unlimited ? 100 : share}%` }} className={unlimited ? "is-unlimited" : ""} /></div>
            <small>{limitStatus?.isExceeded ? (limitStatus.planName === "Free" ? `You've reached the lifetime limit of ${formatCount(limitStatus.limit)} saves. The wishlist on your store is paused until you upgrade.` : `Your monthly limit is reached: new saves are paused, alerts and reminders keep running. Upgrade or wait for the reset. ${resetText}`) : unlimited ? "No limit on your plan." : `${formatCount(Math.max(0, limitStatus.limit - used))} left. ${resetText}`}</small>
          </div>
          {limitStatus?.isExceeded && <button type="button" className="report-btn report-btn--primary pr-current-action" onClick={showPlans}>View plans</button>}
        </section>

        <div className="pr-head" id="pr-plans">
          <h2 className="panel-title">Choose a plan</h2>
          <div className="pr-toggle" role="group" aria-label="Billing period">
            <button type="button" aria-pressed={!isAnnual} className={!isAnnual ? "is-active" : ""} onClick={() => setIsAnnual(false)}>Monthly</button>
            <button type="button" aria-pressed={isAnnual} className={isAnnual ? "is-active" : ""} onClick={() => setIsAnnual(true)}>Annual <span className="pr-save">2 months free</span></button>
          </div>
        </div>

        <div className="pr-grid">
          {planData.map((plan, index) => {
            const planName = isAnnual ? (plan.annualName || plan.name) : plan.name;
            const isCurrent = currentPlan === planName;
            const displayPrice = isAnnual ? (plan.annualPrice || plan.price) : plan.price;
            const isFree = plan.title === "Free";
            const isPro = plan.title === "Pro";
            const perMonth = isAnnual && !isFree ? (Number(displayPrice) / 12).toFixed(2).replace(/\.00$/, "") : null;
            return (
              <div key={plan.title} className={`pr-card${isCurrent ? " is-current" : ""}${isPro ? " is-featured" : ""}`}>
                {isCurrent ? <span className="pr-ribbon is-current">Current plan</span> : isPro ? <span className="pr-ribbon">Most popular</span> : null}
                <div className="pr-card-head">
                  <h3>{plan.title}</h3>
                  <p>{plan.description}</p>
                </div>
                <div className="pr-price"><span className="pr-dollar">$</span><strong>{displayPrice}</strong><span>/ {isAnnual && !isFree ? "year" : "month"}</span></div>
                <p className="pr-price-note">{perMonth ? `$${perMonth} a month, billed yearly` : isFree ? "Free forever" : "Billed monthly"}</p>
                <div className="ag-tags pr-pills"><span className="st-chip">{plan.limit}</span>{plan.trialDays && <span className="st-chip is-ok">{plan.trialDays}</span>}</div>
                <ul className="pr-features">
                  {!isFree && <li className="pr-features-intro">Everything in {planData[index - 1]?.title}, plus:</li>}
                  {[...plan.features, ...(roadmapFeaturesEnabled ? plan.roadmapFeatures || [] : [])].map(feature => <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>)}
                </ul>
                <div className="pr-action">
                  {isCurrent && !isFree ? (
                    <button type="button" disabled={isCancelling} onClick={handleCancel} className="report-btn rp-btn-danger">{isCancelling ? "Cancelling..." : "Cancel Plan"}</button>
                  ) : isFree ? (
                    <button type="button" disabled={isCurrent || isPlanLoading("Free")} onClick={!isCurrent ? handleSelectFree : undefined} className="report-btn">{isPlanLoading("Free") ? "Saving..." : isCurrent ? "Active Plan" : !hasPlan ? "Get Started Free" : "Downgrade to Free"}</button>
                  ) : (
                    <button type="button" disabled={isPlanLoading(planName)} onClick={() => handleUpgrade(planName)} className="report-btn report-btn--primary">{isPlanLoading(planName) ? "Redirecting..." : plan.trialDays ? "Start free trial" : "Upgrade"}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <Notes summary="Billing questions">
          <p><b>How am I charged?</b> Through Shopify, on your normal Shopify invoice. Paid plans start with a 7-day free trial.</p>
          <p><b>What counts as a wishlist save?</b> Each time a shopper adds a product to a wishlist. Views, removals and purchases are not counted.</p>
          <p><b>Can I change later?</b> Yes. Upgrading takes you to Shopify to approve the charge. Cancelling moves you back to Free straight away.</p>
        </Notes>
      </div>

      <s-modal
        ref={cancelModalRef}
        id="cancel-subscription-modal"
        heading="Cancel your subscription?"
        accessibilityLabel="Cancel subscription confirmation"
      >
        <s-stack direction="block" gap="base">
          <s-text>
            Are you sure you want to cancel <s-text weight="bold">{currentPlan}</s-text>?
          </s-text>
          <s-text color="subdued">
            You will immediately lose access to all paid features. Your plan will be downgraded to the Free tier.
            This action cannot be undone.
          </s-text>
        </s-stack>

        <s-button
          slot="primary-action"
          variant="primary"
          tone="critical"
          disabled={isCancelling}
          onClick={confirmCancel}
        >
          {isCancelling ? "Cancelling..." : "Cancel Subscription"}
        </s-button>

        <s-button
          slot="secondary-actions"
          variant="secondary"
          onClick={() => cancelModalRef.current?.hideOverlay()}
        >
          Keep Plan
        </s-button>
      </s-modal>
    </s-page>
  );
}
