import { checkPlanLimit } from "../utils/planLimit.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { useLoaderData, Link, useRevalidator, Form } from "react-router";
import db from "../db.server";
import { GET_VARIANT_DETAILS } from "../graphQl/query";
import styles from "../styles/analytics.css?url";
import { revenueSummary } from "../utils/revenue.server";
import { roadmapForShop } from "../utils/rollout.server";
import { useEffect, useState } from "react";

export const links = () => [
  { rel: "stylesheet", href: styles },
];

const PERIOD_DAYS = new Map([["7", 7], ["30", 30], ["90", 90]]);

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;
  const rawDays = new URL(request.url).searchParams.get("days") || "all";
  const periodDays = PERIOD_DAYS.get(rawDays) || null;
  const days = periodDays ? String(periodDays) : "all";
  const since = periodDays ? new Date(Date.now() - periodDays * 86400000) : null;
  const createdFilter = since ? { createdAt: { gte: since } } : {};

  // 1. Fetch High-Level Stats & Integration Status
  const [totalWishlists, totalItems, guestSessions, totalPurchases, totalAdds, appSettings] = await Promise.all([
    db.wishlist.count({ where: { shop, ...createdFilter } }),
    db.wishlistItem.count({ where: { wishlist: { shop }, ...createdFilter } }),
    db.wishlist.count({ where: { shop, customerId: null, ...createdFilter } }),
    db.analytics.count({ where: { shop, eventType: 'PURCHASE', ...createdFilter } }),
    db.analytics.count({ where: { shop, eventType: 'ADD', ...createdFilter } }),
    db.settings?.findUnique ? db.settings.findUnique({
      where: { shop },
      select: { klaviyoPrivateKey: true, shopifyFlowEnabled: true, recoveryEnabled: true },
    }) : Promise.resolve(null),
  ]);

  // 2. Fetch Top Products by Variant ID from Analytics
  const topAnalytics = await db.analytics.groupBy({
    by: ['variantId'],
    where: { shop, eventType: 'ADD', ...createdFilter },
    _count: { variantId: true },
    orderBy: { _count: { variantId: 'desc' } },
    take: 5
  });

  // 3. Fetch Recent Activity
  const recentActivity = await db.analytics.findMany({
    where: { shop, ...createdFilter },
    orderBy: { createdAt: 'desc' },
    take: 6,
  });

  // 4. Enrich Variant Data with Shopify Admin API
  const enrichedVariants = await Promise.all(topAnalytics.map(async (item) => {
    try {
      const gid = item.variantId.startsWith('gid://') ? item.variantId : `gid://shopify/ProductVariant/${item.variantId}`;
      const response = await admin.graphql(GET_VARIANT_DETAILS, { variables: { id: gid } });
      const { data: { productVariant: variant } } = await response.json();

      if (!variant) throw new Error("Variant not found");

      return {
        id: item.variantId,
        title: `${variant.product.title} ${variant.title !== 'Default Title' ? `- ${variant.title}` : ''}`,
        image: variant.image?.url || variant.product.featuredImage?.url || "https://cdn.shopify.com/s/assets/no-image-2048-5e88c1b20e087fb7bbe9a3771824e743c244f437e4f8ba93bbf7b11b53f7824c_thumb.gif",
        price: variant.price,
        count: item._count.variantId
      };
    } catch (e) {
      console.error(`Error fetching variant ${item.variantId}:`, e);
      return { id: item.variantId, title: "Deleted or Missing Variant", count: item._count.variantId, price: "0.00" };
    }
  }));

  // 5. Check Limit Status
  const limitStatus = await checkPlanLimit(shop);
  const roadmapFeaturesEnabled = roadmapForShop(shop);
  const revenue = roadmapFeaturesEnabled ? await revenueSummary(db, shop) : null;

  return {
    days,
    stats: {
      totalWishlists,
      totalItems,
      guestSessions,
      totalPurchases,
      totalAdds,
      conversion: totalAdds > 0 ? Math.round((totalPurchases / totalAdds) * 100) : 0
    },
    topProducts: enrichedVariants,
    recentActivity,
    revenue,
    roadmapFeaturesEnabled,
    limitStatus,
    integrations: {
      klaviyoConnected: Boolean(appSettings?.klaviyoPrivateKey),
      flowEnabled: Boolean(appSettings?.shopifyFlowEnabled),
      recoveryEnabled: Boolean(appSettings?.recoveryEnabled),
    },
  };
};

export default function Analytics() {
  const { days = "all", stats, topProducts, recentActivity, limitStatus, revenue, roadmapFeaturesEnabled, integrations = {} } = useLoaderData();
  const shopify = useAppBridge();
  const revalidator = useRevalidator();
  // The server and the first browser render must agree before React hydrates.
  // Use UTC initially, then show dates in the merchant's browser locale.
  const [localizeDates, setLocalizeDates] = useState(false);
  useEffect(() => setLocalizeDates(true), []);
  const formatDate = (value, dateOnly = false) => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Unavailable";
    if (localizeDates) return dateOnly ? date.toLocaleDateString() : date.toLocaleTimeString();
    return dateOnly ? date.toISOString().slice(0, 10) : `${date.toISOString().slice(11, 19)} UTC`;
  };


  const statCards = [
    {
      label: "Total Wishlists",
      value: stats.totalWishlists,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
        </svg>
      )
    },
    {
      label: "Wishlist Adds",
      value: stats.totalAdds ?? 0,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14"></path>
        </svg>
      )
    },
    {
      label: "Wishlist Orders",
      value: stats.totalPurchases ?? 0,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <path d="M16 10a4 4 0 0 1-8 0"></path>
        </svg>
      )
    },
    {
      label: "Conversions",
      value: `${stats.conversion}%`,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
        </svg>
      )
    },
    {
      label: "Guest Sessions",
      value: stats.guestSessions,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
        </svg>
      )
    },
    {
      label: limitStatus.type === "lifetime" ? "Lifetime Actions" : "Current-cycle Actions",
      value: `${limitStatus.used} / ${limitStatus.limit >= 999999 ? "Unlimited" : limitStatus.limit}`,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
      )
    },
  ];

  return (
    <s-page heading="Dashboard" inlineSize="large">
      <s-button slot="primary-action" onClick={() => {
        revalidator.revalidate();
        shopify.toast.show("Data is live!");
      }}>
        Refresh Data
      </s-button>

      {/* ── Plan Limit Warnings ── */}
      {limitStatus?.isExceeded && (
        <s-section>
          <s-banner
            heading="Wishlist Actions Paused"
            tone="warning"
          >
            {limitStatus.planName === "Free" ? (
              <s-text>
                You&#39;ve reached the lifetime limit of <b>{limitStatus.limit}</b> wishlist actions for the Free plan.
                Wishlist additions on your store are currently paused.
              </s-text>
            ) : (
              <s-text>
                You&#39;ve reached your monthly limit of <b>{limitStatus.limit}</b> wishlist actions on the <b>{limitStatus.planName}</b> plan.
                Wishlist additions are paused until your cycle resets on <b>{formatDate(limitStatus.resetDate, true)}</b>.
              </s-text>
            )}

            <Link
              slot="secondary-actions"
              className="quick-link-btn"
              to="/app/pricing"
            >
              Upgrade Plan
            </Link>
          </s-banner>
        </s-section>
      )}

      <div className="analytics-dashboard">
        {/* Header Row: Title + Swym-style Time-Frame Filter + Plan Pill */}
        <div className="dashboard-header-row">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Wishlist Dashboard</h1>
            <p className="dashboard-subtitle">Monitor shopper intent, engagement, and wishlist-driven sales.</p>
          </div>
          <div className="dashboard-header-controls">
            <Form method="get" className="period-segmented" role="group" aria-label="Dashboard timeframe">
              {[
                ["7", "7D"],
                ["30", "30D"],
                ["90", "90D"],
                ["all", "All Time"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="submit"
                  name="days"
                  value={value}
                  className={`period-seg-btn${days === value ? " is-active" : ""}`}
                >
                  {label}
                </button>
              ))}
            </Form>
            {limitStatus && (
              <div className="quota-inline-pill">
                <div className="quota-inline-meta">
                  <div className="quota-inline-top">
                    <span className="quota-plan-badge">{limitStatus.planName || "Free"} Plan</span>
                    <span className="quota-usage-text">
                      {limitStatus.used} / {limitStatus.limit >= 999999 ? "Unlimited" : limitStatus.limit}{" "}
                      {limitStatus.type === "lifetime" ? "lifetime" : "monthly"}
                    </span>
                  </div>
                  {limitStatus.limit < 999999 && (
                    <div className="quota-progress-track" aria-hidden="true">
                      <div
                        className={`quota-progress-fill${limitStatus.isExceeded ? " is-exceeded" : ""}`}
                        style={{ width: `${Math.min(100, Math.round((limitStatus.used / Math.max(1, limitStatus.limit)) * 100))}%` }}
                      />
                    </div>
                  )}
                </div>
                <Link to="/app/pricing" className="quota-manage-btn">
                  {limitStatus.isExceeded ? "Upgrade Plan" : "Plans & Billing →"}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Storefront Setup Highlight for new stores */}
        {stats.totalWishlists === 0 && (
          <section className="setup-checklist-card" aria-label="Storefront setup">
            <div className="setup-checklist-head">
              <div>
                <h2 className="setup-checklist-title">Storefront Setup</h2>
                <p className="setup-checklist-sub">Enable these three blocks in your Shopify theme to start collecting wishlists.</p>
              </div>
              <Link to="/app/customization" className="setup-checklist-btn">
                Open Appearance →
              </Link>
            </div>
            <div className="setup-steps-grid">
              <Link to="/app/customization" className="setup-step-card">
                <span className="setup-step-kicker">Step 01</span>
                <strong className="setup-step-name">Enable Wishlist App Embed</strong>
              </Link>
              <Link to="/app/customization" className="setup-step-card">
                <span className="setup-step-kicker">Step 02</span>
                <strong className="setup-step-name">Add Wishlist Page Block</strong>
              </Link>
              <Link to="/app/customization" className="setup-step-card">
                <span className="setup-step-kicker">Step 03</span>
                <strong className="setup-step-name">Add Customer Profile Block</strong>
              </Link>
            </div>
          </section>
        )}

        {/* Stats Grid (Swym-style 3x2 / 6-tile clean strip) */}
        <div className="stats-grid stats-grid--swym">
          {statCards.map((stat, index) => (
            <div key={index} className={`stat-card stat-card--tone-${index}`}>
              <div className="stat-icon-wrapper">
                {stat.icon}
              </div>
              <div className="stat-info">
                <span className="stat-label">{stat.label}</span>
                <span className="stat-value">{stat.value}</span>
              </div>
            </div>
          ))}
        </div>

        {roadmapFeaturesEnabled && (
          <section className="revenue-summary-grid" aria-label="Wishlist attributed order value">
            <div className="revenue-summary-card">
              <div className="revenue-summary-header">
                <h2>Wishlist attributed order value</h2>
                <span className="revenue-badge">At Order Creation</span>
              </div>
              <div className="revenue-amounts">
                {revenue.totals.length ? revenue.totals.map((total) => (
                  <p className="revenue-amount-value" key={total.currency}>{total.currency} {total.amount}</p>
                )) : <p className="revenue-empty">No priced wishlist purchases recorded yet.</p>}
              </div>
              <details className="revenue-details">
                <summary>How this is calculated</summary>
                <p className="revenue-note">
                  Value of marked wishlist items when an order is created, after allocated discounts.
                  Excludes shipping and added taxes; tax-inclusive prices retain included tax.
                  Includes unpaid orders and does not subtract later refunds or cancellations.
                  Each currency is shown separately.
                </p>
                {revenue.unpricedPurchases > 0 && (
                  <p className="revenue-note">{revenue.unpricedPurchases} purchase events have no recorded amount and are excluded.</p>
                )}
              </details>
            </div>

            <div className="revenue-summary-card">
              <div className="revenue-summary-header">
                <h3>Paid item value after recorded refunds</h3>
                <span className="revenue-badge revenue-badge--paid">Reconciled</span>
              </div>
              <div className="revenue-amounts">
                {(revenue.reconciled || []).map((total) => (
                  <p className="revenue-amount-value" key={total.currency}>{total.currency} {total.amount}</p>
                ))}
                {!revenue.reconciled?.length && <p className="revenue-empty">No reconciled paid item values yet.</p>}
              </div>
              <details className="revenue-details">
                <summary>How this is calculated</summary>
                <p className="revenue-note">
                  Uses the latest observed Shopify payment and refund state. Excludes cancelled and unpaid orders.
                  Partial payments, ambiguous edits, and conflicting updates are excluded. This is item attribution, not a cash settlement report.
                </p>
                {revenue.unreconciledPurchases > 0 && (
                  <p className="revenue-note">{revenue.unreconciledPurchases} purchase events need reconciliation and are excluded from paid totals.</p>
                )}
              </details>
            </div>
          </section>
        )}

        {/* Two-Column Layout */}
        <div className="dashboard-layout">
          {/* Main Content Area */}
          <div className="main-content-panel">
            <div className="table-card">
              <div className="card-title-bar">
                <h2 className="panel-title">Top Wishlisted Products</h2>
                <span className="panel-badge">Popular Items</span>
              </div>
              {topProducts.length > 0 ? (
                <div className="table-responsive">
                  <table className="luxury-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left" }}>Product</th>
                        <th style={{ textAlign: "left" }}>Price</th>
                        <th style={{ textAlign: "right" }}>Wishlist Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((product) => (
                        <tr key={product.id}>
                          <td>
                            <div className="product-cell">
                              <img src={product.image} alt={product.title} className="product-thumbnail" />
                              <span className="product-title">{product.title}</span>
                            </div>
                          </td>
                          <td className="product-price">${product.price}</td>
                          <td style={{ textAlign: "right" }}>
                            <span className="count-badge">{product.count}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </div>
                  <p className="empty-state-title">No products wishlisted yet</p>
                  <p className="empty-state-desc">Once shoppers save products to their wishlist, your top-performing items will show up here.</p>
                  <Link to="/app/customization" className="empty-state-cta">Customize Storefront →</Link>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Area */}
          <div className="sidebar-panel">
            <div className="sidebar-card">
              <h2 className="panel-title">Recent Activity</h2>
              <div className="activity-timeline">
                {recentActivity.length > 0 ? recentActivity.map((activity) => (
                  <div key={activity.id} className="timeline-item">
                    <div className="timeline-dot"></div>
                    <div className="timeline-content">
                      <p className="timeline-text">
                        Product <span className="highlight-id">#{activity.productId.slice(-4)}</span> was <span className="highlight-event">{activity.eventType.toLowerCase()}ed</span>.
                      </p>
                      <span className="timeline-time">
                        {formatDate(activity.createdAt)}
                      </span>
                    </div>
                  </div>
                )) : (
                  <p className="empty-timeline">No recent activity.</p>
                )}
              </div>
            </div>

            <div className="sidebar-card quick-links-card">
              <h2 className="panel-title">Quick Links</h2>
              <div className="quick-links-list">
                <Link to="/app/customization" className="quick-link-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                  <span>Customize Wishlist UI</span>
                </Link>
                <Link to="/app/customers" className="quick-link-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Customers Growth</span>
                </Link>
                <Link to="/app/settings" className="quick-link-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                  <span className="quick-link-label">App Settings &amp; Alerts</span>
                  <span className={`quick-status-pill${integrations?.klaviyoConnected || integrations?.flowEnabled ? " is-active" : ""}`}>
                    {integrations?.klaviyoConnected ? "Klaviyo" : integrations?.flowEnabled ? "Flow" : "Setup"}
                  </span>
                </Link>
                <Link to="/app/template_customize" className="quick-link-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <span>Email Templates</span>
                </Link>
                {roadmapFeaturesEnabled && (
                  <>
                    <Link to="/app/reports" className="quick-link-btn">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                      <span>Export Reports</span>
                    </Link>
                    <Link to="/app/recovery" className="quick-link-btn">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                      <span className="quick-link-label">Recovery Campaigns</span>
                      <span className={`quick-status-pill${integrations?.recoveryEnabled ? " is-active" : ""}`}>
                        {integrations?.recoveryEnabled ? "Active" : "Paused"}
                      </span>
                    </Link>
                    <Link to="/app/insights" className="quick-link-btn">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                      <span>Intent Insights</span>
                    </Link>
                    <Link to="/app/forecasts" className="quick-link-btn">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                        <polyline points="17 6 23 6 23 12" />
                      </svg>
                      <span>Sales Forecasts</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};

