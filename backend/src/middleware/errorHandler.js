import { AppError, sendError } from "../utils/response.js";

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.detail, err.code);
  }

  console.error("[API Error]", err);
  return sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
}
