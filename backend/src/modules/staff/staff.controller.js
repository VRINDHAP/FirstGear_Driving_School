// Vrindha (Staff / Tutor Desk) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import { getDashboardSummary } from "./staff.service.js";

export async function dashboard(_req, res, next) {
  try {
    const data = await getDashboardSummary();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
