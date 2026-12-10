import { Form, useActionData, useLoaderData } from "react-router";
import { asBannerMessage } from "../utils/action-message.server";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { TEAM_ROLES, canRole } from "../utils/roles";
import { withWishlistLock } from "../utils/wishlist-store.server";
import styles from "../styles/analytics.css?url";
import { formatCount } from "../components/ReportKit";
import { CustomSelect } from "../components/CustomSelect.js";
export const links = () => [{ rel: "stylesheet", href: styles }];

export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request);
  const configured = Boolean(access?.configured);
  return { access, configured, members: configured ? await db.teamMember.findMany({ where: { shop: session.shop }, orderBy: [{ role: "asc" }, { staffId: "asc" }], take: 100 }) : [] };
}
export async function action({ request }) {
  const { session, access } = await authenticate.admin(request);
  if (!access?.configured || !canRole(access.role, "team.manage")) throw new Response("Owner or administrator access required.", { status: 403 });
  const form = await request.formData(); const staffId = String(form.get("staffId") || ""); const role = String(form.get("role") || ""); const intent = form.get("intent");
  if (!/^\d{1,32}$/.test(staffId) || !["save", "remove"].includes(intent) || (intent === "save" && !TEAM_ROLES.includes(role))) throw new Response("Invalid staff role.", { status: 400 });
  const outcome = await asBannerMessage(() => withWishlistLock(session.shop, async tx => {
    const where = { shop_staffId: { shop: session.shop, staffId } };
    const previous = await tx.teamMember.findUnique({ where });
    if (access.role !== "owner" && (role === "owner" || role === "admin" || ["owner", "admin"].includes(previous?.role))) throw new Response("Only an owner can manage owners and administrators.", { status: 403 });
    if (previous?.role === "owner" && (intent === "remove" || role !== "owner") && await tx.teamMember.count({ where: { shop: session.shop, role: "owner" } }) <= 1) throw new Response("Keep at least one owner.", { status: 400 });
    if (!previous && await tx.teamMember.count({ where: { shop: session.shop } }) >= 100) throw new Response("Maximum 100 members.", { status: 400 });
    if (intent === "remove") await tx.teamMember.deleteMany({ where: { shop: session.shop, staffId } });
    else await tx.teamMember.upsert({ where, create: { shop: session.shop, staffId, role }, update: { role } });
    await tx.auditEntry.create({ data: { shop: session.shop, actor: access.staffId, action: intent === "remove" ? "team_member_removed" : "team_role_saved", target: staffId, details: { role: intent === "remove" ? previous?.role || "none" : role } } });
  }), [400, 403, 404, 409]);
  return outcome?.error ? outcome : { success: true };
}
// What each app role can do (enforced by app/utils/roles.js and access.server.js).
const ROLE_INFO = {
  owner: ["Owner", "Everything, including administrators and billing."],
  admin: ["Administrator", "Everything except owner and administrator roles."],
  marketing: ["Marketing", "Reports, appearance, reminders and alerts."],
  analyst: ["Analyst", "Reports and audit history. Read only."],
  support: ["Support", "Customer details and privacy requests."],
};

export default function Team() {
  const { configured, members = [], access = {} } = useLoaderData(); const result = useActionData();
  const roles = TEAM_ROLES.filter(role => access.role === "owner" || !["owner", "admin"].includes(role));
  // Clicking a role card filters the member list and picks that role in the form.
  const [picked, setPicked] = useState(null);
  const [formRole, setFormRole] = useState(roles.includes("marketing") ? "marketing" : roles[0]);
  const count = role => members.filter(member => member.role === role).length;
  const shown = picked ? members.filter(member => member.role === picked) : members;
  function pick(role) {
    setPicked(current => current === role ? null : role);
    if (roles.includes(role)) setFormRole(role);
  }
  return (
    <s-page inlineSize="large" heading="Team">
      <div className="analytics-dashboard rp-page">
        <div className="dash-head"><div className="dashboard-header">
          <h1 className="dashboard-title">Team</h1>
          <p className="dashboard-subtitle">Choose what each Shopify staff member can do in this app.</p>
        </div></div>
        {result?.success && <s-banner tone="success">Team access saved.</s-banner>}
        {result?.error && <s-banner tone="critical">{result.error}</s-banner>}

        {!configured ? (
          <section className={`table-card rp-card bp-status is-warn`}>
            <span className="bp-dot" aria-hidden="true" />
            <div>
              <strong>Team roles are not turned on yet</strong>
              <small>Everyone with Shopify access to this app can use all of it for now. Ask the app administrator to set the store owner; the owner then opens this app once to turn roles on. The first visitor never becomes owner by itself.</small>
              <small>Your Shopify staff ID: <b>{access?.staffId || "Unavailable"}</b></small>
            </div>
          </section>
        ) : null}
        <section className="table-card rp-card">
          <div className="card-title-bar"><div><h2 className="panel-title">Roles</h2><p className="rp-sub">{configured ? "Click a role to see who has it." : "What each person will be able to do once roles are on."}</p></div></div>
          <div className="tm-roles">
            {TEAM_ROLES.map(role => configured ? (
              <button key={role} type="button" className={`tm-role tm-role--${role}${picked === role ? " is-active" : ""}`} aria-pressed={picked === role} onClick={() => pick(role)}>
                <span className="tm-role-top"><strong>{ROLE_INFO[role][0]}</strong><span className="tm-count">{count(role)}</span></span><small>{ROLE_INFO[role][1]}</small>
              </button>
            ) : <div key={role} className={`tm-role tm-role--${role}`}><strong>{ROLE_INFO[role][0]}</strong><small>{ROLE_INFO[role][1]}</small></div>)}
          </div>
        </section>
        {!configured ? (
          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">How to turn on team roles</h2><p className="rp-sub">Done once per store.</p></div></div>
            <ol className="ap-steps tm-steps">
              <li><span className="et-step">1</span><div><strong>Send your staff ID</strong><small>Give the store owner&apos;s staff ID (shown above when the owner opens this page) to the app administrator.</small></div></li>
              <li><span className="et-step">2</span><div><strong>Administrator sets the owner</strong><small>The administrator verifies and saves that person as the owner.</small></div></li>
              <li><span className="et-step">3</span><div><strong>Owner opens the app</strong><small>Roles turn on. The owner can then add everyone else on this page.</small></div></li>
            </ol>
          </section>
        ) : <>

          <div className="tm-layout">
            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Members</h2><p className="rp-sub">{picked ? <>{formatCount(shown.length)} with the {ROLE_INFO[picked][0]} role. <button type="button" className="et-link-btn tm-clear" onClick={() => setPicked(null)}>Show everyone</button></> : `${formatCount(members.length)} ${members.length === 1 ? "person has" : "people have"} a role.`}</p></div></div>
              {shown.length ? (
                <ul className="tm-members">
                  {shown.map(member => (
                    <li key={member.id}>
                      <span className="ws-avatar" aria-hidden="true">{String(member.staffId).slice(-2)}</span>
                      <div><strong>Staff {member.staffId}{member.staffId === access.staffId && <span className="st-chip is-ok">You</span>}</strong><small>{ROLE_INFO[member.role]?.[1]}</small></div>
                      <span className={`tm-chip tm-role--${member.role}`}>{ROLE_INFO[member.role]?.[0] || member.role}</span>
                      <Form method="post" onSubmit={event => { if (!window.confirm(`Remove app access for staff ${member.staffId}?`)) event.preventDefault(); }}><input type="hidden" name="intent" value="remove" /><input type="hidden" name="staffId" value={member.staffId} /><button type="submit" className="report-btn tm-remove" aria-label={`Remove access for staff ${member.staffId}`}>Remove</button></Form>
                    </li>
                  ))}
                </ul>
              ) : <p className="rp-muted">{picked ? "No one has this role yet. Add someone with the form." : "No one has a role yet."}</p>}
            </section>

            <section className="table-card rp-card">
              <div className="card-title-bar"><div><h2 className="panel-title">Add or change a member</h2><p className="rp-sub">Saving an existing staff ID changes their role.</p></div></div>
              <Form method="post" className="tm-form">
                <input type="hidden" name="intent" value="save" />
                <div className="report-field"><label className="report-filter-label" htmlFor="team-staff">Shopify staff ID</label><input className="report-input" id="team-staff" name="staffId" inputMode="numeric" pattern="[0-9]+" required placeholder="e.g. 81234567" /></div>
                <p className="rp-muted">In Shopify, open Settings → Users, click the person: the number at the end of the page address is their staff ID.</p>
                <div className="report-field"><label className="report-filter-label" htmlFor="team-role">Role</label><CustomSelect id="team-role" name="role" value={formRole} onChange={setFormRole} options={roles.map(role => ({ value: role, label: ROLE_INFO[role][0] }))} />
                <p className="tm-role-hint">{ROLE_INFO[formRole]?.[1]}</p></div>
                <div><button type="submit" className="report-btn report-btn--primary">Save role</button></div>
              </Form>
            </section>
          </div>
        </>}
      </div>
    </s-page>
  );
}
