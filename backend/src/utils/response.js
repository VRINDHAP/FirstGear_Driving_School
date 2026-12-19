export function sendSuccess(res, data = null, message = "OK", statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(res, statusCode, detail, code = "REQUEST_ERROR") {
  return res.status(statusCode).json({
    success: false,
    detail,
    error: { code, detail },
  });
}

export class AppError extends Error {
  constructor(statusCode, detail, code = "APP_ERROR") {
    super(detail);
    this.statusCode = statusCode;
    this.detail = detail;
    this.code = code;
  }
}
