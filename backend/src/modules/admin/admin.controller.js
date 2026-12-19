// Nandana (Owner / Admin Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import { getDashboardSummary } from "./admin.service.js";

export async function dashboard(req, res, next) {
  try {
    const period = ["today", "week", "month"].includes(req.query.period) ? req.query.period : "month";
    const data = await getDashboardSummary(period);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
