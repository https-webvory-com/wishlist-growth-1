import { loadDashboardData } from "../utils/dashboard.server";

// Data for the Dashboard (/app): plan usage and every number on the page, for the period in
// the query string. The Dashboard page loads this in the browser after its header and
// loading skeleton are on screen. Requires a signed-in Shopify admin session.
export const loader = ({ request }) => loadDashboardData(request);
