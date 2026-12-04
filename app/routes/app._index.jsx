import { redirect } from "react-router";
import Analytics, { links, loader as analyticsLoader, headers } from "./app.analytics";

export { links, headers };

export const loader = async (args) => {
  const url = new URL(args.request.url);
  if (url.searchParams.has("charge_id")) {
    return redirect(`/app/pricing?${url.searchParams.toString()}`);
  }
  return analyticsLoader(args);
};

export default Analytics;
