import { data } from "react-router";
import { authenticateStorefront, privateHeaders } from "../utils/storefront.server";
import { cachedPlanLimit } from "../utils/planLimit.server";
export async function loader({ request }) {
  const { shop } = await authenticateStorefront(request);
  const { isExceeded, planName, used, limit, type } = await cachedPlanLimit(shop);
  return data({ isExceeded, planName, used, limit, type }, { headers: privateHeaders });
}
