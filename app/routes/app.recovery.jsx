import { Form, Link, useActionData, useLoaderData, useNavigation, useRevalidator } from "react-router";
import { asBannerMessage } from "../utils/action-message.server";
import { useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import db from "../db.server";
import { authenticate } from "../shopify.server";
import { requireAlertAccess } from "../utils/planLimit.server";
import { runRecovery } from "../utils/recovery.server";
import { validEmail } from "../utils/email.server";
import { resolveEmailSettings } from "../utils/brevo-config.server";
import { mailchimpConfigured, omnisendConfigured } from "../utils/recovery-providers.server";
import { smsConfigured, validSmsPhone, validTwilioAccount, validTwilioToken } from "../utils/sms.server";
import { credentialVaultReady, sealCredential } from "../utils/credential-vault.server";
import { pushKeys } from "../utils/push.server";
import { runProductAlerts } from "../utils/product-alerts.server";
import { hasDiscountScope, validateOfferPolicy } from "../utils/recovery-offers.server";
import { withWishlistLock } from "../utils/wishlist-store.server";
import styles from "../styles/analytics.css?url";
import settingsStyles from "../styles/settings.css?url";
import { Notes, ReportHeader, formatCount } from "../components/ReportKit";
import PropTypes from "prop-types";
import { openSecrets, sealSecrets } from "../utils/settings-secrets.server";
export const links = () => [{ rel: "stylesheet", href: styles }, { rel: "stylesheet", href: settingsStyles }];

// Wishlist reminders (/app/recovery): when reminders go out, how they are sent and how
// they are doing. How the emails look is the Email templates page. The recovery offer
// policy (formerly /app/offers) lives here too, because it only changes the 3-day reminder.
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const [saved, jobs, grants] = await Promise.all([
    db.settings.findUnique({ where: { shop: session.shop } }),
    db.recoveryJob.groupBy({ by: ["hours", "status"], where: { shop: session.shop }, _count: { _all: true } }),
    db.recoveryOffer.count({ where: { shop: session.shop, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } } }),
  ]);
  const settings = resolveEmailSettings(openSecrets(saved, session.shop), session.shop);
  return {
    guestRecoveryEnabled: Boolean(settings?.guestRecoveryEnabled), enabled: settings?.recoveryEnabled || false, connected: Boolean(settings?.klaviyoPrivateKey), brevoConnected: Boolean(settings?.brevoApiKey), mailchimpConnected: mailchimpConfigured(settings?.mailchimpApiKey, settings?.mailchimpAudienceId), mailchimpAudienceId: settings?.mailchimpAudienceId || "", omnisendConnected: omnisendConfigured(settings?.omnisendApiKey), smsConnected: smsConfigured(settings), smsVaultReady: credentialVaultReady(), pushReady: Boolean(pushKeys()), provider: settings?.recoveryProvider || "shopify", sender: settings?.emailSender || "", senderName: settings?.emailSenderName || "Wishlist Growth", jobs,
    // ?step=3d opens a reminder step directly (for example the discount on the 3-day step).
    step: ["1h", "1d", "3d", "7d"].find(value => value === new URL(request.url).searchParams.get("step")) || "1d",
    offer: { enabled: saved?.recoveryOfferEnabled || false, percent: saved?.recoveryOfferPercent || 10, hours: saved?.recoveryOfferLifetimeHours || 24, cap: saved?.recoveryOfferDailyCap || 10, access: hasDiscountScope(session.scope), grants },
  };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  await requireAlertAccess(session.shop);
  const form = await request.formData();
  if (form.get("intent") === "alerts") return { result: await runProductAlerts(session.shop) };
  if (form.get("intent") === "run") return { result: await runRecovery(session.shop) };
  if (form.get("intent") === "offer") {
    const checked = await asBannerMessage(() => ({ policy: validateOfferPolicy(form) }));
    if (checked.error) return checked;
    const { policy } = checked;
    if (policy.recoveryOfferEnabled && !hasDiscountScope(session.scope)) return { error: "Grant discount access, then refresh before turning on the discount." };
    await withWishlistLock(session.shop, async tx => {
      await tx.settings.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...policy }, update: policy });
      await tx.auditEntry.create({ data: { shop: session.shop, actor: access?.staffId || "shop-admin", action: "recovery_offer_policy_saved", target: "offers", details: policy } });
    });
    return { offerSaved: true };
  }
  if (form.get("intent") !== "save") throw new Response("Invalid action", { status: 400 });
  const enabled = form.get("enabled") === "on";
  const settings = resolveEmailSettings(openSecrets(await db.settings.findUnique({ where: { shop: session.shop } }), session.shop), session.shop);
  const provider = String(form.get("provider") || "shopify");
  if (!["shopify", "klaviyo", "brevo", "mailchimp", "omnisend", "twilio", "push"].includes(provider)) return { error: "Choose a supported recovery provider." };
  if (enabled && provider === "push" && !pushKeys()) return { error: "The app operator must configure browser push keys and credential encryption first." };
  const providerUpdates = {};
  const guestRecoveryEnabled = form.get("guestRecoveryEnabled") === "on";
  if (guestRecoveryEnabled && (!enabled || ["push", "twilio"].includes(provider))) return { error: "Enable an email recovery provider before enabling guest email recovery." };
  if (provider === "twilio") {
    const account = String(form.get("twilioAccountSid") || "").trim(), from = String(form.get("twilioFrom") || "").trim(), token = String(form.get("twilioToken") || "").trim();
    const clear = form.get("clearProviderKey") === "on";
    if (clear && enabled) return { error: "Disable reminders before disconnecting SMS." };
    if (account && !validTwilioAccount(account) || from && !validSmsPhone(from) || token && !validTwilioToken(token)) return { error: "Enter a valid Twilio account SID, auth token and international sender number." };
    if (token && !credentialVaultReady()) return { error: "The app operator must configure credential encryption before connecting SMS." };
    if (settings?.twilioAccountSid && account && account !== settings.twilioAccountSid && !token && !clear) return { error: "Provide a new auth token when changing the Twilio account." };
    Object.assign(providerUpdates, clear ? { twilioAccountSid: null, twilioFrom: null, twilioTokenEncrypted: null } : { twilioAccountSid: account || settings?.twilioAccountSid || null, twilioFrom: from || settings?.twilioFrom || null, twilioTokenEncrypted: token ? sealCredential(token, session.shop, "twilio") : settings?.twilioTokenEncrypted || null });
    if (enabled && (!smsConfigured(providerUpdates) || !credentialVaultReady())) return { error: "Connect SMS and configure credential encryption before enabling reminders." };
  }
  if (provider === "mailchimp") {
    const input = String(form.get("mailchimpApiKey") || "").trim(), audience = String(form.get("mailchimpAudienceId") || "").trim().toLowerCase();
    const savedKey = form.get("clearProviderKey") === "on" ? null : input || settings?.mailchimpApiKey;
    if (savedKey && !mailchimpConfigured(savedKey, audience)) return { error: "Enter a valid Mailchimp API key and audience ID." };
    if (enabled && !mailchimpConfigured(savedKey, audience)) return { error: "Configure Mailchimp before enabling recovery." };
    Object.assign(providerUpdates, { mailchimpApiKey: savedKey || null, mailchimpAudienceId: audience });
  }
  if (provider === "omnisend") {
    const input = String(form.get("omnisendApiKey") || "").trim(), savedKey = form.get("clearProviderKey") === "on" ? null : input || settings?.omnisendApiKey;
    if (savedKey && !omnisendConfigured(savedKey)) return { error: "Enter a valid Omnisend API key." };
    if (enabled && !omnisendConfigured(savedKey)) return { error: "Configure Omnisend before enabling recovery." };
    Object.assign(providerUpdates, { omnisendApiKey: savedKey || null });
  }
  const key = String(form.get("brevoApiKey") || "").trim();
  if (key.length > 512) return { error: "Invalid API key." };
  const sender = String(form.get("sender") || "").trim();
  const senderName = String(form.get("senderName") || "Wishlist Growth").trim();
  if (senderName.length > 100 || (sender && !validEmail(sender))) return { error: "Enter a valid sender email and a name of at most 100 characters." };
  if (enabled && provider === "klaviyo" && !settings?.klaviyoPrivateKey) return { error: "Connect Klaviyo in Settings before enabling recovery." };
  if (enabled && provider === "brevo" && (!(key || settings?.brevoApiKey) || !validEmail(sender))) return { error: "Add a Brevo API key and verified sender email before enabling recovery." };
  const updates = { recoveryEnabled: enabled, guestRecoveryEnabled, recoveryProvider: provider, ...providerUpdates, ...(provider === "brevo" ? { emailSender: sender, emailSenderName: senderName, ...(key ? { brevoApiKey: key } : {}) } : {}), ...((provider === "shopify" || guestRecoveryEnabled) && enabled ? { shopifyFlowEnabled: true } : {}) };
  const stored = sealSecrets(session.shop, updates);
  await db.settings.upsert({ where: { shop: session.shop }, create: { shop: session.shop, ...stored }, update: stored });
  return { success: true };
}

const PROVIDERS = [
  { value: "shopify", label: "Shopify Email + Flow (recommended)" },
  { value: "klaviyo", label: "Klaviyo" },
  { value: "brevo", label: "Brevo email" },
  { value: "mailchimp", label: "Mailchimp" },
  { value: "omnisend", label: "Omnisend" },
  { value: "twilio", label: "SMS (Twilio)" },
  { value: "push", label: "Browser notifications" },
];
const providerName = value => (PROVIDERS.find(item => item.value === value)?.label || value).replace(" (recommended)", "");

const PROVIDER_INFO = {
  shopify: "Free with Shopify. Emails go out through a Shopify Flow workflow.",
  klaviyo: "Sends wishlist events to your Klaviyo flows.",
  brevo: "The app emails shoppers through your Brevo account.",
  mailchimp: "Sends wishlist events to a Mailchimp Customer Journey.",
  omnisend: "Sends wishlist events to an Omnisend automation.",
  twilio: "Text messages through your Twilio account. SMS charges apply.",
  push: "Browser notifications for shoppers who allow them.",
};
// The four reminder moments (RECOVERY_HOURS 1, 24, 72, 168). Each links to its design on
// the Email templates page; 1 hour has no design of its own and reuses the 1-day email.
const MOMENTS = [
  { id: "1h", hours: 1, when: "1 hour", label: "First nudge", purpose: "A quick nudge while the product is still on their mind.", template: "reminder_24h", design: "1-day reminder (shared)" },
  { id: "1d", hours: 24, when: "1 day", label: "Reminder", purpose: "A friendly reminder with the saved product and a link back to it.", template: "reminder_24h", design: "1-day reminder" },
  { id: "3d", hours: 72, when: "3 days", label: "Reminder + discount", purpose: "The best moment for an offer: add a one-time discount code below.", template: "reminder_3d", design: "3-day reminder", discount: true },
  { id: "7d", hours: 168, when: "7 days", label: "Last reminder", purpose: "One final nudge. After this, reminders for this product stop.", template: "reminder_7d", design: "7-day reminder" },
];

// What is still missing, from the saved settings. A Shopify Flow workflow cannot be
// checked from the app, so it is a reminder rather than a known state.
function nextStep(data) {
  const provider = data.provider || "shopify";
  const missing = {
    klaviyo: !data.connected && "Connect Klaviyo in Settings → Alerts & integrations.",
    brevo: !(data.brevoConnected && data.sender) && "Add your Brevo key and a verified sender below.",
    mailchimp: !data.mailchimpConnected && "Add your Mailchimp key and audience below.",
    omnisend: !data.omnisendConnected && "Add your Omnisend key below.",
    twilio: !data.smsConnected && "Connect your Twilio SMS sender below.",
    push: !data.pushReady && "Browser push is not set up on the app server yet.",
  }[provider];
  if (missing) return missing;
  if (provider === "shopify") return data.enabled ? "Make sure your “Wishlist reminder ready” workflow is published in Shopify Flow." : "Publish the “Wishlist reminder ready” workflow in Shopify Flow, then turn reminders on.";
  return data.enabled ? null : "Everything is set. Turn reminders on.";
}

export default function Reminders() {
  const data = useLoaderData(), result = useActionData(), navigation = useNavigation();
  const { enabled, guestRecoveryEnabled, provider = "shopify", jobs = [], offer = { enabled: false, percent: 10, hours: 24, cap: 10, access: false, grants: 0 } } = data;
  const [selectedProvider, setSelectedProvider] = useState(provider || "shopify");
  const [choosing, setChoosing] = useState(false);
  const [moment, setMoment] = useState(data.step || "1d");
  const busy = navigation.state !== "idle";
  // Rows are grouped by step (hours) and status; leave hours out to count every step.
  const count = (status, hours) => jobs.filter(row => row.status === status && (hours === undefined || row.hours === hours)).reduce((sum, row) => sum + (row._count?._all || 0), 0);
  const waiting = count("pending") + count("sending");
  const next = nextStep(data);
  const active = MOMENTS.find(item => item.id === moment) || MOMENTS[1];
  const emailService = (provider || "shopify") === "shopify";

  return (
    <s-page inlineSize="large" heading="Reminders">
      <div className="analytics-dashboard rp-page">
        <ReportHeader title="Wishlist reminders" subtitle="When a shopper saves a product and doesn't buy it, the app reminds them - so more saves turn into orders." />
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}
        {result?.success && <s-banner tone="success">Reminder settings saved.</s-banner>}
        {result?.offerSaved && <s-banner tone="success">Discount settings saved.</s-banner>}
        {result?.result && <s-banner tone="info">Accepted by the sending service: {result.result.sent}. Skipped: {result.result.skipped}. Failed: {result.result.failed}.{result.result.disabled ? " Reminders are off or not included in this plan." : ""}</s-banner>}

        {/* 1. Status: one switch and the numbers that matter. */}
        <section className={`table-card rp-card rm-hero${enabled ? " is-on" : ""}`}>
          <div className="rm-hero-main">
            <span className="rm-hero-icon" aria-hidden="true">{enabled ? "✓" : "⏸"}</span>
            <div>
              <h2 className="rm-hero-title">{enabled ? "Reminders are on" : "Reminders are off"}</h2>
              <p className="rp-sub">{enabled ? `Sending with ${providerName(provider)}. New saves by signed-in shoppers get up to 4 reminders.` : "Turn them on to start reminding shoppers about the products they saved."}</p>
            </div>
            <Form method="post" className="rm-hero-switch">
              <input type="hidden" name="intent" value="save" />
              <input type="hidden" name="provider" value={provider} />
              {!enabled && <input type="hidden" name="enabled" value="on" />}
              {guestRecoveryEnabled && !enabled && <input type="hidden" name="guestRecoveryEnabled" value="on" />}
              <input type="hidden" name="sender" value={data.sender || ""} /><input type="hidden" name="senderName" value={data.senderName || "Wishlist Growth"} /><input type="hidden" name="mailchimpAudienceId" value={data.mailchimpAudienceId || ""} />
              <button type="submit" className={`report-btn${enabled ? "" : " report-btn--primary"}`} disabled={busy}>{enabled ? "Turn off" : "Turn on reminders"}</button>
            </Form>
          </div>
          <div className="rm-hero-stats">
            <div><strong>{formatCount(count("sent"))}</strong><span>Sent</span></div>
            <div><strong>{formatCount(waiting)}</strong><span>Waiting</span></div>
            <div className={count("failed") ? "is-bad" : undefined}><strong>{formatCount(count("failed"))}</strong><span>Failed</span></div>
            <div><strong>{offer.enabled ? `${offer.percent}%` : "Off"}</strong><span>Discount</span></div>
          </div>
          {next && <p className="rm-next"><span aria-hidden="true">→</span> <strong>Next:</strong> {next}</p>}
        </section>

        {/* 2. The plan: when each reminder goes out and how each one is doing. */}
        <section className="table-card rp-card">
          <div className="card-title-bar"><div><h2 className="panel-title">The reminder plan</h2><p className="rp-sub">After a shopper saves a product, up to four reminders go out. Click a step to see what it does.</p></div></div>
          <ol className="rm-plan" aria-label="Reminder steps">
            <li className="rm-plan-start" aria-hidden="true"><span className="rm-plan-dot">♥</span><strong>Shopper saves a product</strong></li>
            {MOMENTS.map((item, index) => (
              <li key={item.id}>
                <button type="button" className={`rm-moment${moment === item.id ? " is-active" : ""}`} aria-pressed={moment === item.id} onClick={() => setMoment(item.id)}>
                  <span className="rm-moment-top"><span className="rm-moment-num">{index + 1}</span><strong>{item.when} later</strong></span>
                  <small>{item.discount && offer.enabled ? `Reminder + ${offer.percent}% off` : item.label}</small>
                  <span className="rm-moment-stats">{formatCount(count("sent", item.hours))} sent · {formatCount(count("pending", item.hours) + count("sending", item.hours))} waiting</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="rm-detail">
            <div className="rm-detail-head">
              <div><p className="rm-detail-label">Step {MOMENTS.indexOf(active) + 1} · {active.when} after the save</p><h3>{active.discount && offer.enabled ? `Reminder + ${offer.percent}% off` : active.label}</h3><p className="rp-sub">{active.purpose}</p></div>
              {emailService
                ? <Link className="report-btn" to={`/app/template_customize?template=${active.template}`}>Edit this email →</Link>
                : <span className="rm-detail-note">{providerName(provider)} designs this message.</span>}
            </div>
            <ul className="rm-rules">
              <li><strong>Sent to</strong> shoppers who allow marketing {["twilio", "push"].includes(provider) ? (provider === "twilio" ? "texts" : "notifications") : "emails"}{guestRecoveryEnabled ? ", including guests who confirmed their email" : ", signed in to their account"}.</li>
              <li><strong>Skipped</strong> if they bought the product, removed it, or unsubscribed.</li>
              <li><strong>Design:</strong> {emailService ? active.design : `set up in ${providerName(provider)}`}.</li>
            </ul>
            {active.discount && <DiscountPanel offer={offer} busy={busy} />}
          </div>
          <p className="rp-muted">The 1 hour, 24 hours, 3 days, and 7 days timing is fixed. A late step is skipped so nobody gets two reminders at once.</p>
        </section>

        {/* 3. How it's sent: the current service, change only when needed. */}
        <section className="table-card rp-card" id="settings">
          <div className="card-title-bar"><div><h2 className="panel-title">How reminders are sent</h2><p className="rp-sub">Pick the service that sends them. Most stores use Shopify Email.</p></div></div>
          <Form method="post" className="rm-form">
            <input type="hidden" name="intent" value="save" />
            {enabled && <input type="hidden" name="enabled" value="on" />}
            {choosing ? (
              <div className="rm-services" role="radiogroup" aria-label="Sending service">
                {PROVIDERS.map(item => (
                  <label key={item.value} className={`rm-service${selectedProvider === item.value ? " is-active" : ""}`} htmlFor={`provider-${item.value}`}>
                    <input type="radio" id={`provider-${item.value}`} name="provider" value={item.value} checked={selectedProvider === item.value} onChange={() => setSelectedProvider(item.value)} />
                    <strong>{item.label}</strong><small>{PROVIDER_INFO[item.value]}</small>
                  </label>
                ))}
              </div>
            ) : (
              <div className="rm-current">
                <input type="hidden" name="provider" value={selectedProvider} />
                <div><strong>{PROVIDERS.find(item => item.value === selectedProvider)?.label}</strong><small>{PROVIDER_INFO[selectedProvider]}</small></div>
                <button type="button" className="report-btn" onClick={() => setChoosing(true)}>Change</button>
              </div>
            )}
            <ProviderFields provider={selectedProvider} data={data} />
            <label className="rm-toggle" htmlFor="guest-reminders-enabled"><input id="guest-reminders-enabled" type="checkbox" name="guestRecoveryEnabled" defaultChecked={guestRecoveryEnabled || false} /><strong>Also remind guests who confirm their email</strong><small>Email only, and reminders must be on. Turn on “Save guest wishlists” in Storefront → Features.</small></label>
            <div className="rm-form-actions"><button type="submit" className="report-btn report-btn--primary" disabled={busy}>Save</button>{choosing && <button type="button" className="report-btn" onClick={() => { setChoosing(false); setSelectedProvider(provider || "shopify"); }}>Cancel</button>}</div>
          </Form>
        </section>

        <Notes summary="More details: limits, guests, sending now">
          <p>Reminders send automatically on a schedule. To send what is due right now:</p>
          <div className="rm-actions">
            <Form method="post"><input type="hidden" name="intent" value="run" /><button type="submit" className="report-btn" disabled={busy || !enabled}>Send due reminders now</button></Form>
            {["twilio", "push"].includes(provider) && <Form method="post"><input type="hidden" name="intent" value="alerts" /><button type="submit" className="report-btn" disabled={busy || !enabled}>Send product alerts now</button></Form>}
          </div>
          <p>{formatCount(count("skipped"))} reminders were skipped (item removed, bought or no consent). Sent means accepted by the sending service; delivery to the inbox is not confirmed here.{["twilio", "push"].includes(provider) ? " Enable price-drop and stock alerts in Settings. Product alerts expire after 24 hours and recheck live price/inventory before delivery." : ""}</p>
          <p>Use one recovery sequence per store. Disable older Added to Wishlist reminder workflows if you use this scheduled sequence to avoid duplicate emails. Trigger acceptance does not confirm a workflow is published or that an email was delivered; check Flow runs and Messaging activity.</p>
          <p>Optional guest email recovery requires the separate Wishlist guest verification Flow trigger and a published Shopify Messaging email containing verificationUrl. Links expire after 30 minutes and confirm only the guest list, without exposing the recipient&apos;s customer account. Existing subscribed contacts qualify; entering an email never changes its subscription.</p>
          <p>Email permission never grants SMS permission. SMS and browser push share a limit of one reminder attempt per customer in 24 hours and ten attempts per store per UTC day. Reservations include failed or interrupted sends. The cap counts jobs, not SMS segments, device notifications or monetary cost.</p>
          <p>Discount: only the 72-hour reminder can include an offer. Codes apply to one saved variant and one customer, allow one redemption, cannot combine with other discounts, and expire after your chosen lifetime. At most one offer is reserved per customer in 30 days. The daily cap counts reservations, including failed attempts. When a limit is reached, the ordinary reminder continues without an offer. Include discountCode, discountPercent, discountExpiresAt and discountUrl in your published reminder template, and handle blank values for reminders without an offer. Turning the discount off stops new offers; already created codes remain valid until expiry or until you deactivate them in Shopify Discounts.</p>
        </Notes>
      </div>
    </s-page>
  );
}

// Fields for the chosen sending service. Saved secrets are never sent back to the page.
function ProviderFields({ provider, data }) {
  const field = (id, label, props) => <div className="report-field rm-field"><label className="report-filter-label" htmlFor={id}>{label}</label><input className="report-input" id={id} {...props} /></div>;
  const removeKey = text => <label className="rm-check"><input type="checkbox" name="clearProviderKey" /> {text}</label>;
  if (provider === "shopify") return (
    <div className="rm-provider">
      <p><strong>No separate email API key is required.</strong> Shopify Messaging (formerly Shopify Email) sends the emails through Shopify Flow.</p>
      <ol className="rm-setup">
        <li>Install <strong>Shopify Flow</strong> and <strong>Shopify Messaging</strong>.</li>
        <li>In Flow, create a workflow that starts with <strong>Wishlist reminder ready</strong>.</li>
        <li>Branch on <code>recoveryHours</code> (1, 24, 72 or 168) and add <strong>Send marketing email</strong> with your template.</li>
        <li>Publish it. Do not add a wait step: the app already waits.</li>
      </ol>
    </div>
  );
  if (provider === "klaviyo") return <div className="rm-provider"><p>{data.connected ? "Klaviyo is connected." : "Connect Klaviyo in Settings → Alerts & integrations first."} Build Wishlist Reminder and Abandoned Wishlist Alert flows in Klaviyo and use recoveryHours for each step.</p></div>;
  if (provider === "brevo") return (
    <div className="rm-provider rm-grid">
      {field("brevo-key", "Brevo API key", { name: "brevoApiKey", type: "password", autoComplete: "new-password", placeholder: data.brevoConnected ? "Saved - leave blank to keep" : "Enter API key" })}
      {field("recovery-sender", "Verified sender email", { name: "sender", type: "email", defaultValue: data.sender || "" })}
      {field("recovery-sender-name", "Sender name", { name: "senderName", maxLength: 100, defaultValue: data.senderName || "Wishlist Growth" })}
      <p className="rm-wide"><a href="https://app.brevo.com/" target="_blank" rel="noreferrer">Open your Brevo account</a> and verify the sender before turning reminders on.</p>
    </div>
  );
  if (provider === "mailchimp" || provider === "omnisend") return (
    <div className="rm-provider rm-grid">
      {provider === "mailchimp" ? <>
        {field("mailchimp-key", "Mailchimp API key", { name: "mailchimpApiKey", type: "password", autoComplete: "new-password", placeholder: data.mailchimpConnected ? "Saved - leave blank to keep" : "Enter API key" })}
        {field("mailchimp-audience", "Mailchimp audience ID", { name: "mailchimpAudienceId", defaultValue: data.mailchimpAudienceId || "", maxLength: 32 })}
        <p className="rm-wide">Publish a Customer Journey triggered by wishlist_reminder and branch on recoveryHours. Only existing subscribed members of this audience receive events.</p>
      </> : <>
        {field("omnisend-key", "Omnisend API key", { name: "omnisendApiKey", type: "password", autoComplete: "new-password", placeholder: data.omnisendConnected ? "Saved - leave blank to keep" : "Enter API key" })}
        <p className="rm-wide">Grant contacts.read and event access. Publish an automation for the Wishlist Reminder event and branch on recoveryHours.</p>
      </>}
      <p className="rm-wide rp-muted">No customer is automatically subscribed. Retries can repeat an event; use jobId in your workflow to skip duplicates.</p>
      <div className="rm-wide">{removeKey("Remove this provider key (turn reminders off first)")}</div>
    </div>
  );
  if (provider === "twilio") return (
    <div className="rm-provider rm-grid">
      <p className="rm-wide">{data.smsConnected ? "SMS details are saved. Leave fields blank to keep them." : "Connect your SMS sender before turning reminders on."}</p>
      {!data.smsVaultReady && <s-banner tone="warning">The app operator must configure credential encryption before connecting SMS.</s-banner>}
      {field("twilio-account", "Twilio account SID", { name: "twilioAccountSid", autoComplete: "off", maxLength: 34 })}
      {field("twilio-token", "Twilio auth token", { name: "twilioToken", type: "password", autoComplete: "new-password", maxLength: 32 })}
      {field("twilio-from", "SMS sender number (international format)", { name: "twilioFrom", type: "tel", placeholder: "+ country code and number", maxLength: 16 })}
      <p className="rm-wide rp-muted">SMS replaces the email recovery sequence. Only customers with Shopify SMS marketing consent get messages, which include the store name, product link and STOP instructions. Twilio charges apply. Messages are not automatically retried after sending starts, because a timeout can still be charged. Discounts are not included in SMS.</p>
      <div className="rm-wide">{removeKey("Disconnect SMS (turn reminders off first)")}</div>
    </div>
  );
  return (
    <div className="rm-provider">
      <p>{data.pushReady ? "Browser notifications are ready." : "The app operator must configure browser push keys and credential encryption before turning reminders on."}</p>
      <p className="rp-muted">Browser notifications replace the email reminders. Shoppers must turn them on in their wishlist and allow notifications. Each account can register up to three browsers; consent expires after 90 days. Browser support and service worker registration must be verified on your storefront; iPhone may need the store added to the home screen. Discounts are not included.</p>
    </div>
  );
}
ProviderFields.propTypes = { provider: PropTypes.string.isRequired, data: PropTypes.object.isRequired };

// Discount for the 3-day reminder (former /app/offers), shown on that step.
function DiscountPanel({ offer, busy }) {
  const bridge = useAppBridge(), revalidator = useRevalidator();
  const [error, setError] = useState("");
  async function requestAccess() {
    try {
      if (!bridge.scopes?.request) throw new Error("Open this app in Shopify Admin to grant access.");
      await bridge.scopes.request(["write_discounts"]); revalidator.revalidate();
    } catch { setError("Discount access was not granted. Check that the latest app configuration is published, then try again."); }
  }
  return (
    <div className="rm-discount" id="offer">
      {error && <s-banner tone="critical">{error}</s-banner>}
      {!offer.access ? (
        <div className="rm-access">
          <p><strong>Add a discount to this email?</strong> Shopify needs your permission before the app can create discount codes.</p>
          <button type="button" className="report-btn" onClick={requestAccess}>Grant discount access</button>
        </div>
      ) : null}
      <Form method="post" className="rm-discount-form">
        <input type="hidden" name="intent" value="offer" />
        <label className="rm-check rm-discount-on" htmlFor="offer-enabled"><input id="offer-enabled" type="checkbox" name="enabled" defaultChecked={offer.enabled} disabled={!offer.access && !offer.enabled} /> Add a one-time discount code</label>
        {[["recoveryOfferPercent", "% off", offer.percent, 30], ["recoveryOfferLifetimeHours", "Valid (hours)", offer.hours, 72], ["recoveryOfferDailyCap", "Max per day", offer.cap, 100]].map(([name, label, value, max]) => (
          <div className="report-field" key={name}><label className="report-filter-label" htmlFor={name}>{label}</label><input className="report-input" id={name} name={name} type="number" min={1} max={max} defaultValue={value} required /></div>
        ))}
        <button type="submit" className="report-btn report-btn--primary" disabled={busy}>Save discount</button>
      </Form>
      <p className="rp-muted">One code per shopper every 30 days, for the saved product only. The normal reminder still goes out when a limit is reached. {formatCount(offer.grants)} codes in the last 30 days.</p>
    </div>
  );
}
DiscountPanel.propTypes = { offer: PropTypes.object.isRequired, busy: PropTypes.bool };
