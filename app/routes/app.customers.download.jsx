import { loader as pageLoader } from "./app.customers.jsx";
import { adminExportLoader } from "../utils/admin-export.server";
export const loader = adminExportLoader(pageLoader);
