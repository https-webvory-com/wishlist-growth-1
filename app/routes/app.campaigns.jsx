import { Form, Link, useActionData, useLoaderData } from "react-router";
import { asBannerMessage } from "../utils/action-message.server";
import { randomBytes } from "node:crypto";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import { canRole } from "../utils/roles";
import { validateCampaign, loadCampaignReports } from "../utils/campaigns.server";
import { CAMPAIGN_PROVIDERS } from "../utils/campaigns";
import { reportWindow, reportRows, csv } from "../utils/reports";
import { spreadsheet } from "../utils/spreadsheet.server";
import styles from "../styles/analytics.css?url";
import settingsStyles from "../styles/settings.css?url";
import { CustomSelect } from "../components/CustomSelect.js";
import { EmptyState } from "../components/EmptyState.js";
import { Card, Downloads, Metrics, Notes, PeriodBar, ReportHeader, ReportSkeleton, StatusChip, formatCount, moneyList, usePendingPeriod } from "../components/ReportKit";
import { useState } from "react";
import PropTypes from "prop-types";
export const links = () => [{ rel: "stylesheet", href: styles }, { rel: "stylesheet", href: settingsStyles }];
export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request), params = new URL(request.url).searchParams, window = reportWindow(params);
  const report = { campaigns: await loadCampaignReports(db, session.shop, window), days: window.days, asOf: params.get("asOf"), shop: session.shop, canManage: canRole(access?.role || "legacy", "marketing.manage") };
  if (params.has("download")) {
    const format = params.get("format") || "csv"; if (!["csv", "xlsx"].includes(format)) throw new Response("Unknown format", { status: 400 });
    const rows = reportRows(report, "campaigns");
    return new Response(format === "xlsx" ? spreadsheet(rows) : csv(rows), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wishlist-campaigns-${window.days}d.${format}"`, "Cache-Control": "private, no-store" } });
  }
  return report;
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  if (!canRole(access?.role || "legacy", "marketing.manage")) throw new Response("Marketing access required", { status: 403 });
  const form = await request.formData(), intent = form.get("intent");
  if (!["create", "toggle"].includes(intent)) throw new Response("Unknown action", { status: 400 });
  const config = intent === "create" ? validateCampaign(form) : null;
  const outcome = await asBannerMessage(() => withWishlistLock(session.shop, async tx => {
    if (intent === "create") {
      if (await tx.campaign.count({ where: { shop: session.shop } }) >= 100) throw new Response("Maximum 100 campaigns", { status: 400 });
      await tx.campaign.create({ data: { shop: session.shop, ...config, linkToken: randomBytes(24).toString("hex") } });
    } else {
      const id = String(form.get("id") || ""); if (!/^[\w-]{1,128}$/.test(id) || !["true", "false"].includes(form.get("active"))) throw new Response("Invalid campaign", { status: 400 });
      if (!(await tx.campaign.updateMany({ where: { shop: session.shop, id }, data: { active: form.get("active") === "true" } })).count) throw new Response("Campaign not found", { status: 404 });
    }
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: `campaign_${intent}`, target: "campaigns", details: { ...(config ? { provider: config.provider } : {}) } } });
  }));
  return outcome?.error ? outcome : { success: true };
}
export default function Campaigns() {
  const report = useLoaderData(), result = useActionData();
  const [pending, setPending] = usePendingPeriod(`${report.days}-${report.asOf || ""}`);
  const campaigns = report.campaigns || [];
  const query = new URLSearchParams({ days: String(report.days), download: "campaigns", ...(report.asOf ? { asOf: report.asOf } : {}) });
  const visits = campaigns.reduce((sum, row) => sum + (row.visits || 0), 0);
  const purchases = campaigns.reduce((sum, row) => sum + (row.purchases || 0), 0);
  const paid = sumByCurrency(campaigns.flatMap(row => row.netRevenue || []));
  const active = campaigns.filter(row => row.active).length;

  return (
    <s-page inlineSize="large" heading="Campaigns">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Campaign links" subtitle="Put a tracking link in an email or ad, then see the wishlist purchases it brings in.">
          <Link className="rp-head-link" to="/app/campaign-profit">Check profit and ROI →</Link>
        </ReportHeader>
        {result?.success && <s-banner tone="success">Campaign saved.</s-banner>}
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        <PeriodBar days={report.days} pending={pending} onPick={setPending} />

        {pending ? <ReportSkeleton /> : <>
          {campaigns.length > 0 && (
            <Metrics items={[
              { label: "Visits from links", value: formatCount(visits), tone: "views", hint: `${active} of ${campaigns.length} links active`, explain: "Shoppers who arrived through one of your links and allowed tracking. Each wishlist counts once per campaign." },
              { label: "Purchases", value: formatCount(purchases), tone: "carts", explain: "Wishlist purchases that came through a campaign link within 7 days." },
              { label: "Paid value", value: moneyList(paid), tone: "orders", hint: "After refunds", explain: "Value of those purchases after refunds. Currencies are shown separately." },
            ]} />
          )}

          {report.canManage && (
            <Card title="New campaign link" sub="Name it after your email or ad, choose where it runs, and copy the link into it.">
              <Form method="post" className="rp-inline-form">
                <input type="hidden" name="intent" value="create" />
                <div className="report-field"><label className="report-filter-label" htmlFor="campaign-name">Campaign name</label><input className="report-input" id="campaign-name" name="name" maxLength={80} placeholder="e.g. Spring sale email" required /></div>
                <div className="report-field"><label className="report-filter-label" htmlFor="campaign-provider">Where it runs</label><CustomSelect id="campaign-provider" name="provider" options={CAMPAIGN_PROVIDERS.map(value => ({ value, label: providerLabel(value) }))} /></div>
                <button type="submit" className="report-btn report-btn--primary">Create tracking link</button>
              </Form>
              <p className="rp-muted">This page does not send email, create an audience, or spend advertising money.</p>
            </Card>
          )}

          <Card title="Your campaigns" actions={campaigns.length > 0 ? <Downloads href={`?${query}`} /> : null}>
            {campaigns.length === 0 ? <EmptyState icon="megaphone" title="No campaigns registered yet" description="Create a tracking link above to measure wishlist purchases assisted by your email or ad campaigns." /> : (
              <div className="table-responsive">
                <table className="luxury-table rp-table">
                  <thead><tr><th>Campaign</th><th>Status</th><th>Visits</th><th>Purchases</th><th>Paid value</th><th>Tracking link</th>{report.canManage && <th><span className="visually-hidden">Actions</span></th>}</tr></thead>
                  <tbody>
                    {campaigns.map(campaign => (
                      <tr key={campaign.id}>
                        <td><span className="rp-product-text"><span className="rp-product-title">{campaign.name}</span><span className="rp-product-variant">{providerLabel(campaign.provider)}</span></span></td>
                        <td><StatusChip tone={campaign.active ? "good" : "neutral"}>{campaign.active ? "Active" : "Paused"}</StatusChip></td>
                        <td>{formatCount(campaign.visits)}</td>
                        <td>{formatCount(campaign.purchases)}</td>
                        <td>{moneyList(campaign.netRevenue)}</td>
                        <td><CopyLink id={`link-${campaign.id}`} url={`https://${report.shop}/pages/wishlist?wg_campaign=${campaign.linkToken}`} /></td>
                        {report.canManage && (
                          <td>
                            <Form method="post">
                              <input type="hidden" name="intent" value="toggle" /><input type="hidden" name="id" value={campaign.id} /><input type="hidden" name="active" value={campaign.active ? "false" : "true"} />
                              <button type="submit" className="report-btn rp-toggle-btn">{campaign.active ? "Pause" : "Resume"}</button>
                            </Form>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>}

        <Notes summary="How campaign attribution works">
          <p>Consented visits from your tracking link carry a 7-day proof through checkout. Revenue reflects attributed wishlist purchases only.</p>
          <p>A registered link creates a seven-day proof only when Shopify allows analytics and marketing processing. Wishlist cart lines must carry that proof through checkout. All marked lines of a variant must agree; shared gifts, missing proofs, and ambiguous matches are excluded. Source names are merchant labels, not ad-platform verified revenue, incremental lift or ROI. Pausing stops new visits; existing proofs remain valid until expiry. Visits count distinct wishlist/campaign proofs, not every click.</p>
        </Notes>
      </div>
    </s-page>
  );
}

const PROVIDER_LABELS = { shopify: "Shopify Email", klaviyo: "Klaviyo", meta: "Meta (Facebook / Instagram)", google: "Google", tiktok: "TikTok", pinterest: "Pinterest", mailchimp: "Mailchimp", omnisend: "Omnisend", creator: "Creator / affiliate", other: "Other" };
const providerLabel = provider => PROVIDER_LABELS[provider] || provider || "Other";

function sumByCurrency(totals) {
  const sums = new Map();
  for (const total of totals) if (total.currency && Number.isFinite(Number(total.amount))) sums.set(total.currency, (sums.get(total.currency) || 0) + Number(total.amount));
  return [...sums].sort(([a], [b]) => a.localeCompare(b)).map(([currency, amount]) => ({ currency, amount: amount.toFixed(2) }));
}

// The link, with a one-click copy button.
function CopyLink({ id, url }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      document.getElementById(id)?.select();
    }
  };
  return (
    <span className="rp-copy">
      <label className="visually-hidden" htmlFor={id}>Tracking link</label>
      <input id={id} className="rp-copy-input" readOnly value={url} onFocus={event => event.target.select()} />
      <button type="button" className={`rp-copy-btn${copied ? " is-done" : ""}`} onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
    </span>
  );
}
CopyLink.propTypes = { id: PropTypes.string.isRequired, url: PropTypes.string.isRequired };
