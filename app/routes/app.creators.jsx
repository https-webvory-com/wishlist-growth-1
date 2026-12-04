import { Form, Link, useActionData, useLoaderData } from "react-router";
import { randomBytes, randomUUID } from "node:crypto";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import { canRole } from "../utils/roles";
import { creatorFields, creatorSummaries, recordAffiliatePayout } from "../utils/affiliates.server";
import styles from "../styles/analytics.css?url";
import settingsStyles from "../styles/settings.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { EmptyState } from "../components/EmptyState.js";
export const links = () => [{ rel: "stylesheet", href: styles }, { rel: "stylesheet", href: settingsStyles }];
export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request);
  const [creators, lists] = await Promise.all([
    creatorSummaries(db, session.shop),
    db.savedList.findMany({ where: { visibility: "public", kind: "favorites", wishlist: { shop: session.shop, customerId: { not: null } }, creator: null }, take: 100, orderBy: { createdAt: "desc" }, select: { id: true, name: true } }),
  ]);
  return { creators, lists, canManage: canRole(access?.role || "legacy", "marketing.manage"), canPay: canRole(access?.role || "legacy", "billing.manage"), operationId: randomUUID() };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request), form = await request.formData(), intent = String(form.get("intent") || "");
  if (!canRole(access?.role || "legacy", intent === "record_payment" ? "billing.manage" : "marketing.manage")) throw new Response("Your role cannot perform this action", { status: 403 });
  if (!["create", "update", "toggle", "record_payment"].includes(intent)) throw new Response("Unknown action", { status: 400 });
  await withWishlistLock(session.shop, async tx => {
    if (intent === "record_payment") { await recordAffiliatePayout(tx, session.shop, String(form.get("creatorId") || ""), form, access?.staffId || "shop-admin"); return; }
    if (intent === "update") {
      const fields = creatorFields(form), creator = await tx.creator.findFirst({ where: { shop: session.shop, id: String(form.get("creatorId") || "") }, select: { id: true, campaignId: true } });
      if (!creator) throw new Response("Creator not found", { status: 404 });
      await tx.creator.update({ where: { id: creator.id }, data: fields }); await tx.campaign.update({ where: { id: creator.campaignId }, data: { name: `Creator: ${fields.publicName}` } });
      await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: "creator_terms_updated", target: "creators", details: { creatorId: creator.id, commissionBps: fields.commissionBps } } }); return;
    }
    if (intent === "toggle") {
      const creator = await tx.creator.findFirst({ where: { shop: session.shop, id: String(form.get("creatorId") || "") }, select: { id: true, campaignId: true } });
      if (!creator || !["true", "false"].includes(form.get("active"))) throw new Response("Creator not found", { status: 404 });
      const active = form.get("active") === "true";
      await tx.creator.update({ where: { id: creator.id }, data: { active } }); await tx.campaign.update({ where: { id: creator.campaignId }, data: { active } });
    } else {
      const { publicName, commissionBps } = creatorFields(form);
      const list = await tx.savedList.findFirst({ where: { id: String(form.get("listId") || ""), visibility: "public", kind: "favorites", wishlist: { shop: session.shop, customerId: { not: null } }, creator: null }, include: { wishlist: { select: { customerId: true } } } });
      const customerId = String(list?.wishlist?.customerId || "").split("/").pop();
      if (!list || !/^[1-9]\d*$/.test(customerId)) throw new Response("Choose a public favorites list owned by a signed-in customer", { status: 400 });
      if (await tx.creator.count({ where: { shop: session.shop } }) >= 100 || await tx.campaign.count({ where: { shop: session.shop } }) >= 100) throw new Response("Creator or campaign limit reached", { status: 400 });
      const active = form.get("active") === "on", campaign = await tx.campaign.create({ data: { shop: session.shop, name: `Creator: ${publicName}`, provider: "creator", active, linkToken: randomBytes(24).toString("hex") } });
      await tx.creator.create({ data: { shop: session.shop, customerId, publicName, commissionBps, active, campaignId: campaign.id, savedListId: list.id } });
    }
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: `creator_${intent}`, target: "creators", details: {} } });
  });
  return { success: true, operationId: String(form.get("operationId") || "") || undefined };
}
export default function Creators() {
  const { creators, lists, canManage, canPay, operationId } = useLoaderData(), result = useActionData();
  const listOptions = lists.length
    ? lists.map(list => ({ value: list.id, label: list.name }))
    : [{ value: "", label: "No public favorites lists yet" }];
  return <s-page inlineSize="large" heading="Creator Collections"><div className="analytics-dashboard"><div className="dashboard-header"><h1 className="dashboard-title">Creators and Affiliate Earnings</h1><p className="dashboard-subtitle">Approve curated customer lists and track creator commissions.</p></div>
    {result?.success && <s-banner tone="success">Creator record saved.</s-banner>}
    <details className="report-methodology">
      <summary>How creator commissions work</summary>
      <p>Consented visits from a creator link track commissions for 7 days (self-purchases are excluded and refunds adjust balances). Payouts recorded here are bookkeeping for transfers made outside the app.</p>
      <p>Tracking requires shopper analytics and marketing permission. Commission terms and eligible variants are saved with the campaign proof; terms remain valid for that proof for up to seven days. Account-matched self-purchases are excluded. Unknown financial states put payments on hold. Later refunds can make an already-paid balance negative. Payments recorded here are bookkeeping for transfers you made outside the app; this app does not transfer funds.</p>
    </details>
    {canManage && (
      <div className="report-section-card">
        <h2>Approve a creator collection</h2>
        <Form method="post">
          <input type="hidden" name="intent" value="create" />
          <div className="report-form-grid">
            <div className="report-field">
              <label className="report-filter-label" htmlFor="creator-name">Public creator name</label>
              <input className="report-input" id="creator-name" name="publicName" maxLength={80} placeholder="e.g. Sarah Style" required />
            </div>
            <div className="report-field">
              <label className="report-filter-label" htmlFor="creator-list">Public favorites list</label>
              <CustomSelect id="creator-list" name="listId" options={listOptions} placeholder="Choose a customer collection" />
            </div>
            <div className="report-field">
              <label className="report-filter-label" htmlFor="creator-rate">Commission (basis points, 1000 = 10%)</label>
              <input className="report-input" id="creator-rate" name="commissionBps" type="number" min={1} max={5000} defaultValue={1000} required />
            </div>
          </div>
          <p style={{ marginBottom: "14px", fontSize: "13.5px", color: "#334155" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
              <input type="checkbox" name="active" /> Activate this creator program
            </label>
          </p>
          <button type="submit" className="report-btn report-btn--primary" disabled={!lists.length}>Approve collection</button>
        </Form>
      </div>
    )}
    {creators.map(creator => (
      <div className="report-section-card" key={creator.id}>
        <div className="card-title-bar" style={{ marginBottom: "10px" }}>
          <div>
            <h2 className="panel-title" style={{ margin: 0 }}>{creator.publicName}</h2>
            <p className="report-cutoff-note" style={{ marginTop: "4px" }}>
              {creator.active ? "Active" : "Paused"} · {creator.rate}% commission ·{" "}
              {creator.link ? <a href={creator.link} target="_blank" rel="noreferrer">Open creator collection</a> : "Collection private"}
            </p>
          </div>
          {canManage && (
            <Form method="post">
              <input type="hidden" name="intent" value="toggle" />
              <input type="hidden" name="creatorId" value={creator.id} />
              <input type="hidden" name="active" value={creator.active ? "false" : "true"} />
              <button type="submit" className="report-btn">{creator.active ? "Pause tracking" : "Activate tracking"}</button>
            </Form>
          )}
        </div>
        {creator.balances.length > 0 && (
          <div className="table-responsive" style={{ marginBottom: "14px" }}>
            <table className="luxury-table">
              <thead><tr><th>Currency</th><th>Earned</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {creator.balances.map(balance => (
                  <tr key={balance.currency}>
                    <td>{balance.currency}</td>
                    <td>{balance.earned}</td>
                    <td>{balance.paid}</td>
                    <td>{balance.balance}</td>
                    <td>{balance.held ? "Held: pending verification" : balance.balance.startsWith("-") ? "Overpaid after refund" : "Ready"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canManage && <p className="report-cutoff-note">Changes apply to newly created tracking proofs. Existing proofs keep their terms for up to seven days.</p>}
        {canManage && (
          <Form method="post" style={{ marginBottom: canPay ? "16px" : 0 }}>
            <input type="hidden" name="intent" value="update" />
            <input type="hidden" name="creatorId" value={creator.id} />
            <div className="report-form-grid">
              <div className="report-field">
                <label className="report-filter-label" htmlFor={`edit-name-${creator.id}`}>Public name</label>
                <input className="report-input" id={`edit-name-${creator.id}`} name="publicName" defaultValue={creator.publicName} maxLength={80} required />
              </div>
              <div className="report-field">
                <label className="report-filter-label" htmlFor={`edit-rate-${creator.id}`}>Commission (bps)</label>
                <input className="report-input" id={`edit-rate-${creator.id}`} name="commissionBps" defaultValue={creator.commissionBps} type="number" min={1} max={5000} required />
              </div>
            </div>
            <button type="submit" className="report-btn">Update terms</button>
          </Form>
        )}
        {canPay && (
          <Form method="post" style={{ borderTop: "1px solid #e2e8f0", paddingTop: "14px" }}>
            <input type="hidden" name="intent" value="record_payment" />
            <input type="hidden" name="creatorId" value={creator.id} />
            <input type="hidden" name="operationId" value={result?.operationId || operationId} />
            <div className="report-form-grid">
              <div className="report-field">
                <label className="report-filter-label" htmlFor={`currency-${creator.id}`}>Currency</label>
                <input className="report-input" id={`currency-${creator.id}`} name="currency" pattern="[A-Z]{3}" maxLength={3} placeholder="USD" required />
              </div>
              <div className="report-field">
                <label className="report-filter-label" htmlFor={`amount-${creator.id}`}>Amount paid externally</label>
                <input className="report-input" id={`amount-${creator.id}`} name="amount" inputMode="decimal" placeholder="0.00" required />
              </div>
              <div className="report-field">
                <label className="report-filter-label" htmlFor={`reference-${creator.id}`}>Reference note</label>
                <input className="report-input" id={`reference-${creator.id}`} name="reference" maxLength={120} required />
              </div>
            </div>
            <p style={{ marginBottom: "10px", fontSize: "13px", color: "#475569" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input type="checkbox" name="confirmed" required /> I confirm this transfer was already sent outside the app.
              </label>
            </p>
            <div className="report-filter-form">
              <button type="submit" className="report-btn report-btn--primary">Record payment</button>
              <Link className="report-cutoff-note" to="/app/creators">Start a new payment record</Link>
            </div>
          </Form>
        )}
      </div>
    ))}
    {!creators.length && (
      <div className="table-card">
        <EmptyState
          icon="star"
          title="No creator programs approved yet"
          description="Approve a signed-in customer's public favorites list above to start tracking creator commissions."
        />
      </div>
    )}
  </div></s-page>;
}
