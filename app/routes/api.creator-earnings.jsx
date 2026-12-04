import { data } from "react-router";
import { authenticateStorefront, privateHeaders } from "../utils/storefront.server";
// Creator programs were removed on 2026-12-04. Storefront themes published before that
// still show a "My creator earnings" button; it now always gets an empty list. Delete
// this route once every store runs a theme extension version without the button.
export async function loader({ request }) {
  const { customerId } = await authenticateStorefront(request);
  if (!customerId) return data({ error: "Sign in to view your creator earnings." }, { status: 401, headers: privateHeaders });
  return data({ creators: [] }, { headers: privateHeaders });
}
