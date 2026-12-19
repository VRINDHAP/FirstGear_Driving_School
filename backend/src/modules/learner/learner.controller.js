// Sooraj (Learner Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import { getDashboardSummary } from "./learner.service.js";

export async function dashboard(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
