import { AdminDownload } from "../components/AdminDownload";
import { Form, Link, useActionData, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { loadWorkspace } from "../utils/workspace.server";
import { campaignStores } from "../utils/workspace-campaigns.server";
import { saveAgencyClient } from "../utils/agency.server";
import { canRole } from "../utils/roles";
import { csv } from "../utils/reports";
import styles from "../styles/analytics.css?url";
import { Notes, formatCount } from "../components/ReportKit";
export const links = () => [{ rel: "stylesheet", href: styles }];
export async function loader({ request }) {
  const context = await authenticate.admin(request), stores = await loadWorkspace(db, context), canBill = canRole(context.access?.role || "legacy", "billing.manage");
  const clients = await db.agencyClient.findMany({ where: { shop: context.session.shop, targetShop: { in: stores.map(row => row.shop) } }, orderBy: { label: "asc" }, take: 100, select: { id: true, targetShop: true, label: true, servicePlan: true, active: true, ...(canBill ? { fee: true, currency: true } : {}) } });
  const rows = clients.map(row => ({ ...row, ...(canBill ? { fee: row.fee == null ? null : String(row.fee) } : {}), store: stores.find(store => store.shop === row.targetShop) }));
  if (new URL(request.url).searchParams.has("download")) return new Response(csv([["Client", "Store", "Service plan", "Active", ...(canBill ? ["Recorded fee", "Currency"] : [])], ...rows.map(row => [row.label, row.targetShop, row.servicePlan, row.active, ...(canBill ? [row.fee ?? "", row.currency || ""] : [])])]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="agency-clients.csv"', "Cache-Control": "private, no-store" } });
  return { rows, writable: await campaignStores(db, context), canBill };
}
export async function action({ request }) { const context = await authenticate.admin(request); await saveAgencyClient(db, context, await request.formData()); return { success: true }; }
// Client records (/app/agency): for agencies and resellers, a note per client store.
// Not in the menu; opened from Stores. Records never grant access or bill anyone.
const shopLabel = shop => shop.replace(/\.myshopify\.com$/, "");
const money = ({ currency, amount }) => { const value = Number(amount); return `${currency} ${Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: 2 }) : amount}`; };

export default function Agency() {
  const { rows = [], writable = [], canBill } = useLoaderData(), result = useActionData();
  return (
    <s-page inlineSize="large" heading="Client records">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Client records</h1>
          <p className="dashboard-subtitle">For agencies and resellers: keep a short note for each client store you look after, next to its wishlist numbers.</p>
        </div></div>
        {result?.success && <s-banner tone="success">Client record saved.</s-banner>}
        <nav className="ag-links" aria-label="Related pages">
          <Link to="/app/organization">← Portfolio analytics and cross-store campaign links</Link>
          <Link to="/app/branding">Custom branding and domain</Link>
          <AdminDownload href="?download=csv">Export authorized client records</AdminDownload>
        </nav>

        <div className="tm-layout">
          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">Clients</h2><p className="rp-sub">{rows.length ? `${rows.length} client ${rows.length === 1 ? "store" : "stores"} you can see right now.` : "Records show here for stores you can currently access."}</p></div></div>
            {rows.length ? (
              <div className="ws-stores ag-clients">
                {rows.map(row => (
                  <article className="ws-store" key={row.id}>
                    <div className="ws-store-head"><span className="ws-avatar" aria-hidden="true">{row.label.slice(0, 1).toUpperCase()}</span><div><strong>{row.label}</strong><small>{row.targetShop}</small></div></div>
                    <p className="ag-tags"><span className="tm-chip">{row.servicePlan}</span><span className={`st-chip${row.active ? " is-ok" : ""}`}>{row.active ? "Active" : "Inactive"}</span></p>
                    <dl className="ws-stats ag-stats">
                      <div><dt>Wishlists</dt><dd>{formatCount(row.store?.wishlists)}</dd></div>
                      <div><dt>Bought</dt><dd>{formatCount(row.store?.purchases)}</dd></div>
                    </dl>
                    <p className="ws-paid">{row.store?.paid?.length ? row.store.paid.map(total => <span key={total.currency}>{money(total)}</span>) : <span>No paid orders yet</span>}<small>paid for saved products</small></p>
                    {canBill && row.fee != null && <p className="rp-muted ag-fee">Your service fee note: {row.currency} {row.fee}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <div className="ag-empty"><strong>No client records yet</strong><small>Add one with the form. A store appears in the list only after you open this app inside it.</small></div>
            )}
          </section>

          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">Add or update a client</h2><p className="rp-sub">Saving a store that already has a record updates it.</p></div></div>
            {writable.length ? (
              <Form method="post" className="tm-form">
                <div className="report-field"><label className="report-filter-label" htmlFor="agency-store">Store</label><select className="report-input" id="agency-store" name="targetShop">{writable.map(shop => <option key={shop} value={shop}>{shopLabel(shop)}</option>)}</select></div>
                {[["label", "Client or brand name", "Demo Boutique"], ["servicePlan", "Service plan", "Managed"], ...(canBill ? [["fee", "Your service fee (optional)", "250"], ["currency", "Fee currency (optional)", "USD"]] : [])].map(([name, label, placeholder]) => (
                  <div className="report-field" key={name}><label className="report-filter-label" htmlFor={`agency-${name}`}>{label}</label><input className="report-input" id={`agency-${name}`} name={name} maxLength={80} placeholder={placeholder} required={["label", "servicePlan"].includes(name)} /></div>
                ))}
                <label className="rm-toggle" htmlFor="agency-active"><input id="agency-active" type="checkbox" name="active" defaultChecked /><strong>Active client</strong><small>Untick when you stop working with this store.</small></label>
                <div><button type="submit" className="report-btn report-btn--primary">Save client record</button></div>
              </Form>
            ) : <p className="rp-muted">Open this app inside a client store with marketing access; it then shows here to add.</p>}
          </section>
        </div>

        <Notes summary="What a client record does and doesn't do">
          <p>Client records do not grant store access. Stores appear only while your Shopify access proof is current; open the app in each store to refresh it.</p>
          <p>The service fee is only a note for arrangements you manage outside this app. Saving it does not bill, invoice, transfer money or change the store&apos;s Shopify subscription.</p>
        </Notes>
      </div>
    </s-page>
  );
}
