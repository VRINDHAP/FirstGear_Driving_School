import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { supabase } from "../config/supabase.js";
import { sendError } from "../utils/response.js";

// Short-lived in-memory cache so authenticated requests don't pay an extra
// Supabase round-trip (~150-300ms) on every single API call.
const USER_CACHE_TTL_MS = 60_000;
const userCache = new Map(); // userId -> { user, expiresAt }

export function invalidateUserCache(userId) {
  userCache.delete(userId);
}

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

  const cached = userCache.get(payload.sub);
  if (cached && cached.expiresAt > Date.now()) {
    req.user = cached.user;
    return next();
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, full_name, role, gender, is_active")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error || !user || !user.is_active) {
    userCache.delete(payload.sub);
    return sendError(res, 401, "User not found or inactive", "UNAUTHORIZED");
  }

  userCache.set(payload.sub, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
  req.user = user;
  return next();
}
