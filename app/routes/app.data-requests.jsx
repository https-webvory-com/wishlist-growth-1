import { AdminDownload } from "../components/AdminDownload";
import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import styles from "../styles/analytics.css?url";

export const links = () => [{ rel: "stylesheet", href: styles }];

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const id = new URL(request.url).searchParams.get("id");
  if (id) {
    const record = await db.dataRequest.findFirst({ where: { shop, id } });
    if (!record) throw new Response("Request not found", { status: 404 });
    return new Response(JSON.stringify(record.data, null, 2), { headers: {
      "Content-Type": "application/json", "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="customer-data-${record.requestId.replace(/[^\w-]/g, "")}.json"`,
    } });
  }
  const requests = await db.dataRequest.findMany({ where: { shop }, select: { id: true, requestId: true, customerId: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100 });
  return { requests };
}

export default function DataRequests() {
  const { requests } = useLoaderData();
  return <s-page inlineSize="large" heading="Customer data requests">
    <div className="analytics-dashboard">
      <div className="dashboard-header">
        <h1 className="dashboard-title">Customer Data Requests</h1>
        <p className="dashboard-subtitle">Download verified GDPR/privacy exports requested through Shopify.</p>
      </div>
      <div className="table-card">
        <div className="card-title-bar">
          <h2 className="panel-title">Export queue</h2>
        </div>
        <p className="report-cutoff-note" style={{ padding: "0 20px" }}>Download each requested export and deliver it to the customer through your verified support process.</p>
        {requests.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <h3 className="empty-state-title">No customer data requests yet</h3>
            <p className="empty-state-desc">When a customer submits a privacy data export request through Shopify, it will appear here ready for download.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Customer ID</th>
                  <th>Request ID</th>
                  <th>Requested</th>
                  <th>Export</th>
                </tr>
              </thead>
              <tbody>
                {requests.map(record => (
                  <tr key={record.id}>
                    <td>{record.customerId}</td>
                    <td>{record.requestId}</td>
                    <td>{new Date(record.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td><AdminDownload className="report-export-btn" href={`?id=${record.id}`}>Download JSON</AdminDownload></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  </s-page>;
}

export function headers() {
  return { "Cache-Control": "private, no-store" };
}
