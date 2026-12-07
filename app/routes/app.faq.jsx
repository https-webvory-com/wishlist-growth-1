import { Link, useLoaderData } from "react-router";
import { useMemo, useState } from "react";
import { authenticate } from "../shopify.server";
import { adminNavigation } from "../utils/admin-navigation";
import { roadmapForShop } from "../utils/rollout.server";
import { FAQ_SECTIONS, QUICK_START } from "../utils/faq-content.js";
import styles from "../styles/analytics.css?url";

export const links = () => [{ rel: "stylesheet", href: styles }];

// Only answers about pages this staff member can open are shown, so the FAQ never
// points at a page that is hidden for their store, plan or role.
export async function loader({ request }) {
  const { session, access } = await authenticate.admin(request);
  const navigation = adminNavigation({ access, hasPlan: true, roadmapFeaturesEnabled: roadmapForShop(session.shop) });
  return { pages: navigation.flatMap(group => group.pages.map(item => item.href)) };
}

const plain = value => String(value || "").toLowerCase();

export default function Faq() {
  const { pages } = useLoaderData();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [open, setOpen] = useState(null);
  const allowed = href => !href || pages.includes(href);
  const sections = useMemo(() => FAQ_SECTIONS.map(group => ({ ...group, items: group.items.filter(item => allowed(item.page)) })).filter(group => group.items.length), [pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = item => words.every(word => plain(`${item.q} ${item.a.join(" ")} ${item.tags || ""}`).includes(word));
  const shown = sections
    .filter(group => section === "all" || group.id === section)
    .map(group => ({ ...group, items: group.items.filter(matches) }))
    .filter(group => group.items.length);
  const total = shown.reduce((sum, group) => sum + group.items.length, 0);
  const searching = words.length > 0;

  return (
    <s-page inlineSize="large" heading="Help & FAQ">
      <div className="analytics-dashboard rp-page">
        <div className="fq-hero">
          <div>
            <h1 className="dashboard-title">How can we help?</h1>
            <p className="dashboard-subtitle">Everything about Wishlist Growth in one place: setup, the wishlist on your store, reports, reminders, plans and settings.</p>
          </div>
          <div className="fq-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" className="report-input" aria-label="Search questions" placeholder="Search, e.g. reminder, limit, guest, Klaviyo" value={query} onChange={event => { setQuery(event.target.value); setOpen(null); }} />
            {query && <button type="button" className="et-link-btn" onClick={() => setQuery("")}>Clear</button>}
          </div>
        </div>

        {!searching && section === "all" && (
          <section className="table-card rp-card">
            <div className="card-title-bar"><div><h2 className="panel-title">New here? Start with these 4 steps</h2><p className="rp-sub">About 10 minutes. Each step opens the right page.</p></div></div>
            <ol className="ap-steps fq-steps">
              {QUICK_START.filter(step => allowed(step.page)).map((step, index) => (
                <li key={step.title}><span className="et-step">{index + 1}</span><div><strong>{step.title}</strong><small>{step.text}</small>{step.page && <Link className="fq-go" to={step.page}>{step.link} →</Link>}</div></li>
              ))}
            </ol>
          </section>
        )}

        <div className="fq-chips" role="group" aria-label="Topics">
          {[["all", "All topics", sections.reduce((sum, group) => sum + group.items.length, 0)], ...sections.map(group => [group.id, group.title, group.items.length])].map(([id, title, count]) => (
            <button key={id} type="button" className={`dr-preset${section === id ? " is-active" : ""}`} aria-pressed={section === id} onClick={() => { setSection(id); setOpen(null); }}>{title} <span className="fq-count">{count}</span></button>
          ))}
        </div>

        {searching && <p className="rp-muted fq-result">{total ? `${total} ${total === 1 ? "answer" : "answers"} for "${query.trim()}"` : ""}</p>}

        {total === 0 ? (
          <section className="table-card rp-card ag-empty">
            <strong>No answer found</strong>
            <small>Try a shorter word, such as &quot;limit&quot;, &quot;email&quot; or &quot;guest&quot;, or pick All topics.</small>
          </section>
        ) : shown.map(group => (
          <section key={group.id} className="table-card rp-card fq-section">
            <div className="card-title-bar"><div className="fq-section-head"><span className="xp-icon" aria-hidden="true">{group.icon}</span><div><h2 className="panel-title">{group.title}</h2><p className="rp-sub">{group.sub}</p></div></div></div>
            <div className="fq-list">
              {group.items.map(item => {
                const key = `${group.id}:${item.q}`;
                const isOpen = searching || open === key;
                return (
                  <div key={key} className={`fq-item${isOpen ? " is-open" : ""}`}>
                    <button type="button" className="fq-q" aria-expanded={isOpen} onClick={() => setOpen(isOpen && !searching ? null : key)}>
                      <span>{item.q}</span><i aria-hidden="true">{isOpen ? "−" : "+"}</i>
                    </button>
                    <div className="fq-a" hidden={!isOpen}>
                      {item.a.map(text => <p key={text}>{text}</p>)}
                      {item.page && <Link className="fq-go" to={item.page}>{item.link || "Open page"} →</Link>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </s-page>
  );
}
