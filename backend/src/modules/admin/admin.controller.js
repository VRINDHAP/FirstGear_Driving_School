// Nandana (Owner / Admin Portal) — Express controllers.
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getLearnerById,
  listLearners,
  verifyLearnerKyc,
} from "./admin.service.js";

const uuidParamSchema = z.string().uuid("Invalid learner ID");
const verifyKycBodySchema = z.object({ kyc_verified: z.boolean() });

export async function dashboard(req, res, next) {
  try {
    const period = ["today", "week", "month"].includes(req.query.period) ? req.query.period : "month";
    const data = await getDashboardSummary(period);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function learnersList(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const kycStatus = ["all", "verified", "pending"].includes(req.query.kyc_status)
      ? req.query.kyc_status
      : "all";
    const data = await listLearners({ search, kycStatus });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function learnerDetail(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid learner ID format", "VALIDATION_ERROR");
    }
    const data = await getLearnerById(parsedId.data);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateLearnerKyc(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid learner ID format", "VALIDATION_ERROR");
    }
    const parsedBody = verifyKycBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      throw new AppError(400, "kyc_verified must be a boolean", "VALIDATION_ERROR");
    }
    const data = await verifyLearnerKyc(parsedId.data, parsedBody.data.kyc_verified);
    return sendSuccess(res, data, "KYC status updated");
  } catch (err) {
    return next(err);
  }
}
