import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { demandInsights, trainIntentModel } from "../utils/intent-model";
import styles from "../styles/analytics.css?url";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const { session } = await authenticate.admin(request); const now = new Date();
  const events = await db.analytics.findMany({ where: { shop: session.shop, createdAt: { gte: new Date(now.getTime() - 56 * 86400000), lte: now }, eventType: { in: ["ADD", "ADD_TO_CART", "PURCHASE"] } }, orderBy: { createdAt: "desc" }, take: 20001, select: { wishlistId: true, productId: true, variantId: true, eventType: true, createdAt: true, netRevenue: true } });
  const truncated = events.length > 20000, sample = events.slice(0, 20000);
  return { demand: demandInsights(sample, now), model: trainIntentModel(sample, now, truncated), truncated };
}
export default function Insights() {
  const { demand, model, truncated } = useLoaderData();
  return <s-page inlineSize="large" heading="Intent Insights"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Customer Intent Insights</h1><p className="dashboard-subtitle">Explore growth, demand signals, and evaluated purchase propensity.</p></div>
    <details className="report-methodology">
      <summary>How demand estimates work</summary>
      <p>Demand estimates forecast wishlist save events, not sales or inventory requirements. They use complete UTC days and a trailing 14-day mean, with a rolling holdout error. {truncated ? "The history sample reached its limit; predictions are disabled and trend counts may be incomplete." : ""}</p>
    </details>
    <div className="table-card" style={{ marginBottom: "16px" }}><div className="card-title-bar"><h2 className="panel-title">Trending products and save demand</h2></div>{demand.length > 0 ? <div className="table-responsive"><table className="luxury-table"><thead><tr><th>Product</th><th>Last 14 days</th><th>Previous 14 days</th><th>Growth</th><th>Estimated next 7 days</th><th>Backtest daily MAE</th><th>Last saved</th></tr></thead><tbody>{demand.slice(0, 100).map(row => <tr key={row.productId}><td>{row.productId}</td><td>{row.recent}</td><td>{row.prior}</td><td>{row.growth == null ? "New / no baseline" : `${row.growth}%`}</td><td>{row.next7SaveEvents}</td><td>{row.backtestDailyMAE}</td><td>{row.lastSaved}</td></tr>)}</tbody></table></div> : <EmptyState icon="sparkles" title="No saved-product history yet" description="Trending products and 7-day demand estimates will appear once customers start saving items." />}</div>
    <div className="report-section-card"><h2>Experimental retained-purchase model</h2><p>Estimates 14-day purchase likelihood from early wishlist activity. Only shown once enough mature history is collected.</p><details className="report-methodology"><summary>How the model works</summary><p>A shop-specific logistic model uses the first 24 hours of add/cart behavior to estimate an attributed paid purchase observed within 14 days. Unknown financial outcomes and already-converted cohorts are excluded. Later observations are held out for evaluation. This is an experimental app-attribution estimate, not a promise that a shopper will purchase.</p></details>{!model.available && <p className="report-cutoff-note">{model.reason}</p>}{model.samples != null && <p>Mature cohorts: {model.samples} · Holdout: {model.holdout || 0}</p>}{model.brier != null && <p>Holdout Brier score: {model.brier.toFixed(4)} (baseline {model.baselineBrier.toFixed(4)}) · AUC: {model.auc?.toFixed(3) || "Unavailable"}</p>}
    {model.available && <div className="table-responsive" style={{ marginTop: "12px" }}><table className="luxury-table"><thead><tr><th>Wishlist</th><th>Variant</th><th>Estimated retained-purchase propensity</th></tr></thead><tbody>{model.predictions.map(row => <tr key={`${row.wishlistId}-${row.variantId}`}><td>{row.wishlistId}</td><td>{row.variantId}</td><td>{row.probability}%</td></tr>)}</tbody></table></div>}</div>
  </div></s-page>;
}
