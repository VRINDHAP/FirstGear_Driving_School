import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { supabase } from "../config/supabase.js";
import { sendError } from "../utils/response.js";

export function createAccessToken(userId, role) {
  return jwt.sign({ sub: userId, role, type: "access" }, env.jwtSecretKey, {
    expiresIn: env.accessTokenExpiresIn,
  });
}

export function createRefreshToken(userId, role) {
  return jwt.sign({ sub: userId, role, type: "refresh" }, env.jwtSecretKey, {
    expiresIn: env.refreshTokenExpiresIn,
  });
}

export function decodeToken(token) {
  try {
    return jwt.verify(token, env.jwtSecretKey);
  } catch {
    return null;
  }
}

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return sendError(res, 401, "Missing authorization bearer token", "UNAUTHORIZED");
  }

  const token = authHeader.slice(7);
  const payload = decodeToken(token);
  if (!payload || payload.type !== "access" || !payload.sub) {
    return sendError(res, 401, "Invalid or expired access token", "INVALID_TOKEN");
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, full_name, role, gender, is_active")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error || !user || !user.is_active) {
    return sendError(res, 401, "User not found or inactive", "UNAUTHORIZED");
  }

  req.user = user;
  return next();
}
