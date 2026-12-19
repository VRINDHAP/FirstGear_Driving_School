import { sendError } from "../utils/response.js";

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, "Authentication required", "UNAUTHORIZED");
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        403,
        `Role '${req.user.role}' is not authorized for this resource`,
        "FORBIDDEN"
      );
    }
    return next();
  };
}
