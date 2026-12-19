// Vrindha (Parent Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import { listLinkedChildren } from "./parent.service.js";

export async function children(req, res, next) {
  try {
    const data = await listLinkedChildren(req.user.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
