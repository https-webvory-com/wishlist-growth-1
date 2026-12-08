import { Link, Outlet, useLoaderData, useLocation, useNavigation, useRouteError } from "react-router";
import { useEffect, useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { adminNavigation, activeAdminGroup, adminGroupHref, menuPath } from "../utils/admin-navigation";
import { roadmapForShop } from "../utils/rollout.server";
import { shopPlanTier } from "../utils/planLimit.server";
import navigationStyles from "../styles/admin-navigation.css?url";

export const links = () => [{ rel: "stylesheet", href: navigationStyles }];

export const loader = async ({ request }) => {
  const { session, access } = await authenticate.admin(request);
  const shop = session.shop;

  // Subscription webhooks synchronize changes; the pricing route checks Shopify live.
  // Other admin pages can render from the stored plan without an API round trip.
  let dbPlan = await db.plan.findUnique({ where: { shop } });
  if (!dbPlan) {
    dbPlan = await db.plan.upsert({
      where: { shop },
      update: {},
      create: { shop, planName: "Free", status: "ACTIVE" },
    });
  }

  return {
    // eslint-disable-next-line no-undef
    apiKey: process.env.SHOPIFY_API_KEY || "",
    access,
    roadmapFeaturesEnabled: roadmapForShop(shop),
    hasPlan: !!dbPlan,
    currentPlan: dbPlan.planName,
    // Free, Starter or Pro (the owner's own stores count as Pro): marks locked menu pages.
    planTier: await shopPlanTier(shop),
  };
};

export default function App() {
  const { apiKey, hasPlan, access, roadmapFeaturesEnabled, planTier } = useLoaderData();
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/+$/, "") || "/";
  // Opening another page: its data loads before it can show. Until then a grey skeleton
  // takes the page's place (after a short pause, so quick pages do not flash it), and the
  // side panel already highlights the page that is opening.
  const routerNavigation = useNavigation();
  const nextPath = routerNavigation.state === "loading" && routerNavigation.location ? routerNavigation.location.pathname.replace(/\/+$/, "") || "/" : null;
  const openingPath = nextPath && nextPath !== currentPath ? nextPath : null;
  const [showSkeleton, setShowSkeleton] = useState(false);
  useEffect(() => {
    if (!openingPath) {
      setShowSkeleton(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowSkeleton(true), 150);
    return () => clearTimeout(timer);
  }, [openingPath]);
  const navigation = adminNavigation({ access, hasPlan, roadmapFeaturesEnabled, planTier });
  const activeGroup = activeAdminGroup(navigation, openingPath || pathname);
  const normalizedPath = openingPath || currentPath;
  const hasSectionPanel = Boolean(activeGroup && activeGroup.pages.length > 1);

  return (
    <AppProvider embedded apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app" rel="home">Home</s-link>
        {navigation.map((group) => (
          <s-link key={group.id} href={adminGroupHref(group, pathname)}>{group.label}</s-link>
        ))}
      </s-app-nav>

      {access?.configured && access.role === "unassigned" && (
        <s-banner tone="info">Ask the app owner to assign a role to Shopify staff ID {access.staffId || "unavailable"}.</s-banner>
      )}

      <div className="admin-section-layout">
        {hasSectionPanel && (
          <nav className="admin-tabs" aria-label={`${activeGroup.label} pages`}>
            <div className="admin-tabs__inner">
              {activeGroup.pages.map((item) => (
                <Link
                  key={item.href}
                  className="admin-tabs__link"
                  to={item.href}
                  aria-current={menuPath(normalizedPath) === item.href ? "page" : undefined}
                >{item.label}{item.locked && <span className="admin-tabs__lock" title={`Needs the ${item.locked} plan`}>{item.locked}</span>}</Link>
              ))}
            </div>
          </nav>
        )}

        <div className="admin-section-content">
          {showSkeleton && openingPath ? <PageSkeleton /> : <Outlet />}
        </div>
      </div>
    </AppProvider>
  );
}

// Grey placeholder shown while another admin page loads its data.
function PageSkeleton() {
  const bar = (width, height = 12, extra = "") => <span className={`app-skel ${extra}`} style={{ width, height }} />;
  return (
    <div className="app-page-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="app-skel-sr">Loading page…</span>
      <div aria-hidden="true">
        <div className="app-skel-head">{bar(260, 28)}{bar(380, 14)}</div>
        <div className="app-skel-card app-skel-toolbar">{bar(70, 12)}{bar(220, 30, "app-skel-pill")}{bar(180, 12)}</div>
        <div className="app-skel-grid">
          {[0, 1, 2, 3].map(index => <div key={index} className="app-skel-card">{bar("45%", 12)}{bar(80, 30)}{bar("70%", 10)}</div>)}
        </div>
        <div className="app-skel-card">
          {bar(200, 18)}
          {[0, 1, 2, 3, 4].map(index => <div key={index} className="app-skel-row">{bar(40, 40, "app-skel-thumb")}<span className="app-skel-row-text">{bar("55%", 12)}{bar("30%", 10)}</span>{bar(70, 12)}</div>)}
        </div>
      </div>
    </div>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
