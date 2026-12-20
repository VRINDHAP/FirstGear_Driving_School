import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { supabase } from "../../config/supabase.js";
import {
  createAccessToken,
  createRefreshToken,
  decodeToken,
  invalidateUserCache,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/response.js";

function passwordFingerprint(passwordHash) {
  return crypto
    .createHash("sha256")
    .update(String(passwordHash || ""))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Pure helper to sign a single-use password reset token bound to the current password hash.
 * Once the password is changed, the fingerprint stops matching so the token cannot be reused!
 */
export function signPasswordResetToken(userId, passwordHash, expiresIn = "30m") {
  return jwt.sign(
    {
      sub: userId,
      type: "password_reset",
      fp: passwordFingerprint(passwordHash),
    },
    env.jwtSecretKey,
    { expiresIn }
  );
}

export function verifyPasswordResetToken(token) {
  try {
    const payload = jwt.verify(String(token || ""), env.jwtSecretKey);
    if (!payload || payload.type !== "password_reset" || !payload.sub || !payload.fp) {
      throw new AppError(400, "Invalid password reset link.", "INVALID_RESET_TOKEN");
    }
    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === "TokenExpiredError") {
      throw new AppError(410, "This password reset link has expired. Request a new one.", "RESET_EXPIRED");
    }
    throw new AppError(400, "Invalid password reset link.", "INVALID_RESET_TOKEN");
  }
}

export function signEmailVerifyToken(userId, email) {
  return jwt.sign(
    { sub: userId, email: normalizeEmail(email), type: "email_verify" },
    env.jwtSecretKey,
    { expiresIn: "24h" }
  );
}

export function verifyEmailVerifyToken(token) {
  try {
    const payload = jwt.verify(String(token || ""), env.jwtSecretKey);
    if (!payload || payload.type !== "email_verify" || !payload.sub || !payload.email) {
      throw new AppError(400, "Invalid email verification link.", "INVALID_VERIFY_TOKEN");
    }
    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === "TokenExpiredError") {
      throw new AppError(410, "Verification link expired. Request a fresh link.", "VERIFY_EXPIRED");
    }
    throw new AppError(400, "Invalid email verification link.", "INVALID_VERIFY_TOKEN");
  }
}

/**
 * Initiates Forgot Password (#13). Always returns a generic message to prevent email enumeration.
 * In development (when SMTP isn't configured), returns `dev_reset_url` so the flow can be tested immediately.
 */
export async function requestPasswordReset(email, frontendOrigin) {
  const normEmail = normalizeEmail(email);
  const genericMsg =
    "If an account exists for that email address, a password reset link has been generated.";

  const { data: user } = await supabase
    .from("users")
    .select("id, email, password_hash, is_active")
    .eq("email", normEmail)
    .maybeSingle();

  if (!user || !user.is_active || !user.password_hash || user.password_hash.startsWith("INVITE_PENDING:")) {
    return { message: genericMsg };
  }

  const token = signPasswordResetToken(user.id, user.password_hash, "30m");
  const base = String(frontendOrigin || env.corsOrigins[0] || "http://localhost:3000").replace(/\/+$/, "");
  const resetUrl = `${base}/reset-password/${token}`;

  // Record a notification (non-blocking) for audit visibility.
  await supabase.from("notifications").insert({
    user_id: user.id,
    title: "Password Reset Requested",
    message: "A 30-minute single-use password reset link was requested for your account.",
    category: "GENERAL",
  });

  return {
    message: genericMsg,
    ...(env.nodeEnv !== "production" ? { dev_reset_url: resetUrl } : {}),
  };
}

/**
 * Completes Forgot Password (#13) and immediately invalidates both the token and auth cache (#15).
 */
export async function resetPasswordWithToken(token, newPassword) {
  const payload = verifyPasswordResetToken(token);

  const { data: user, error } = await supabase
    .from("users")
    .select("id, password_hash, is_active")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user || !user.is_active) {
    throw new AppError(404, "Account not found or inactive.", "ACCOUNT_NOT_FOUND");
  }
  if (passwordFingerprint(user.password_hash) !== payload.fp) {
    throw new AppError(
      410,
      "This password reset link has already been used. Please request a new one.",
      "RESET_USED"
    );
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  const { error: updErr } = await supabase
    .from("users")
    .update({ password_hash: newHash, updated_at: new Date().toISOString() })
    .eq("id", user.id)
    .eq("password_hash", user.password_hash);

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");

  // Immediately clear the 60s auth cache so any stale session/role state refreshes (#15).
  invalidateUserCache(user.id);

  return { reset: true, message: "Your password has been updated. Please sign in with your new password." };
}

/**
 * Generates an email verification link (#3) and records it as verified in notifications
 * once confirmed (zero schema migration required).
 */
export async function requestEmailVerification(user, frontendOrigin) {
  const token = signEmailVerifyToken(user.id, user.email);
  const base = String(frontendOrigin || env.corsOrigins[0] || "http://localhost:3000").replace(/\/+$/, "");
  const verifyUrl = `${base}/verify-email/${token}`;
  return {
    message: "Verification link generated for your email address.",
    email: user.email,
    ...(env.nodeEnv !== "production" ? { dev_verify_url: verifyUrl } : {}),
  };
}

export async function confirmEmailVerification(token) {
  const payload = verifyEmailVerifyToken(token);
  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, is_active")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user || normalizeEmail(user.email) !== normalizeEmail(payload.email)) {
    throw new AppError(404, "Account email does not match this verification link.", "INVALID_VERIFY_TOKEN");
  }

  // Persist verification milestone in notifications (no schema migration required).
  const { data: existing } = await supabase
    .from("notifications")
    .select("id")
    .eq("user_id", user.id)
    .eq("category", "EMAIL_VERIFIED")
    .limit(1)
    .maybeSingle();

  if (!existing) {
    await supabase.from("notifications").insert({
      user_id: user.id,
      title: "Email Verified",
      message: `Verified ownership of ${user.email}.`,
      category: "EMAIL_VERIFIED",
      is_read: true,
    });
  }

  invalidateUserCache(user.id);
  return { verified: true, email: user.email };
}

const PUBLIC_ROLES = new Set(["LEARNER", "PARENT"]);

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

/**
 * Normalizes phone numbers to a consistent +91XXXXXXXXXX format for 10-digit Indian numbers,
 * stripping spaces, hyphens, and parentheses.
 */
export function normalizePhone(phone) {
  const cleaned = String(phone || "").replace(/[\s\-()]/g, "");
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

export function buildAuthPayload(user) {
  const { password_hash: _hidden, ...publicUser } = user;
  return {
    access_token: createAccessToken(user.id, user.role),
    refresh_token: createRefreshToken(user.id, user.role),
    token_type: "bearer",
    user: publicUser,
  };
}

/**
 * Logs a user in using their unique Email ID + password.
 * Phone numbers are NOT accepted for authentication or identity lookup.
 */
export async function loginUser({ email, identifier, password }) {
  const normEmail = normalizeEmail(email || identifier);
  if (!normEmail || !normEmail.includes("@")) {
    throw new AppError(400, "Please sign in with a valid email address.", "INVALID_EMAIL");
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, password_hash, full_name, role, gender, is_active")
    .eq("email", normEmail)
    .maybeSingle();

  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }
  if (!user) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }
  if (!user.password_hash || user.password_hash.startsWith("INVITE_PENDING:")) {
    throw new AppError(
      403,
      "This account has not been activated yet. Please open your one-time invite link to finish setup.",
      "INVITE_PENDING"
    );
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }
  if (!user.is_active) {
    throw new AppError(403, "Your account is deactivated. Please contact FirstGear.", "ACCOUNT_INACTIVE");
  }

  return buildAuthPayload(user);
}

/**
 * Public registration — strictly limited to LEARNER and PARENT roles.
 * ADMIN, INSTRUCTOR, and STAFF accounts must be created internally by the school owner.
 */
export async function registerUser({
  email,
  phone,
  password,
  full_name,
  role = "LEARNER",
  gender = "OTHER",
  child_email = null,
}) {
  if (!PUBLIC_ROLES.has(role)) {
    throw new AppError(
      403,
      "Only Learner and Parent accounts can be created via public signup.",
      "ROLE_NOT_ALLOWED"
    );
  }

  const normEmail = normalizeEmail(email);
  const normPhone = normalizePhone(phone);

  // Email ID is the sole unique identifier (phone numbers may be shared/reused and are contact-only).
  const { data: emailExisting, error: emailCheckErr } = await supabase
    .from("users")
    .select("id")
    .eq("email", normEmail)
    .maybeSingle();

  if (emailCheckErr) throw new AppError(500, emailCheckErr.message, "DB_ERROR");
  if (emailExisting) {
    throw new AppError(409, "An account with this email address already exists.", "EMAIL_EXISTS");
  }

  // If registering as a PARENT, verify the linked child strictly by their unique EMAIL ID.
  let linkedLearner = null;
  if (role === "PARENT") {
    const normChildEmail = normalizeEmail(child_email);
    if (!normChildEmail || !normChildEmail.includes("@")) {
      throw new AppError(
        400,
        "Please enter your child's registered email address to link your account.",
        "CHILD_EMAIL_REQUIRED"
      );
    }
    if (normChildEmail === normEmail) {
      throw new AppError(
        400,
        "Your parent account email must be different from your child's learner email.",
        "SAME_EMAIL_LINK"
      );
    }

    const { data: childUser, error: childUserErr } = await supabase
      .from("users")
      .select("id, role")
      .eq("email", normChildEmail)
      .eq("role", "LEARNER")
      .maybeSingle();

    if (childUserErr) throw new AppError(500, childUserErr.message, "DB_ERROR");
    if (!childUser) {
      throw new AppError(
        404,
        "No learner account found with that email address. Ask your child to register first.",
        "CHILD_NOT_FOUND"
      );
    }

    const { data: learnerRow, error: learnerErr } = await supabase
      .from("learners")
      .select("id, parent_user_id")
      .eq("user_id", childUser.id)
      .maybeSingle();

    if (learnerErr) throw new AppError(500, learnerErr.message, "DB_ERROR");
    if (!learnerRow) {
      throw new AppError(404, "Learner profile not found for that email address.", "CHILD_NOT_FOUND");
    }
    if (learnerRow.parent_user_id) {
      throw new AppError(
        409,
        "This learner is already linked to a parent account.",
        "PARENT_ALREADY_LINKED"
      );
    }
    linkedLearner = learnerRow;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data: user, error: insertErr } = await supabase
    .from("users")
    .insert({
      email: normEmail,
      phone: normPhone,
      password_hash: passwordHash,
      full_name: String(full_name).trim(),
      role,
      gender,
      is_active: true,
    })
    .select("id, email, phone, full_name, role, gender, is_active")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505" && String(insertErr.message || "").includes("email")) {
      throw new AppError(409, "An account with this email address already exists.", "EMAIL_EXISTS");
    }
    throw new AppError(500, insertErr.message, "DB_ERROR");
  }

  // Create/link role profile; roll back the user row if the follow-up write fails.
  if (role === "LEARNER") {
    const { error: learnerInsertErr } = await supabase
      .from("learners")
      .insert({ user_id: user.id });

    if (learnerInsertErr) {
      await supabase.from("users").delete().eq("id", user.id);
      throw new AppError(500, learnerInsertErr.message, "DB_ERROR");
    }
  } else if (role === "PARENT" && linkedLearner) {
    const { error: linkErr } = await supabase
      .from("learners")
      .update({ parent_user_id: user.id, updated_at: new Date().toISOString() })
      .eq("id", linkedLearner.id)
      .is("parent_user_id", null);

    if (linkErr) {
      await supabase.from("users").delete().eq("id", user.id);
      throw new AppError(500, linkErr.message, "DB_ERROR");
    }
  }

  return buildAuthPayload(user);
}

/**
 * Exchanges a valid refresh token for a fresh access + refresh token pair.
 */
export async function refreshAccessToken(refreshToken) {
  const payload = decodeToken(refreshToken);
  if (!payload || payload.type !== "refresh" || !payload.sub) {
    throw new AppError(401, "Invalid or expired refresh token. Please sign in again.", "INVALID_REFRESH");
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, full_name, role, gender, is_active")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error || !user || !user.is_active) {
    throw new AppError(401, "User not found or inactive.", "UNAUTHORIZED");
  }

  return buildAuthPayload(user);
}

/**
 * Returns the logged-in user's account profile across any portal (Admin, Staff, Instructor, Learner, Parent).
 */
export async function getAccountProfile(userId) {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, full_name, role, gender, is_active, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) throw new AppError(404, "User account not found.", "NOT_FOUND");

  let teamProfile = null;
  if (user.role === "INSTRUCTOR" || user.role === "STAFF") {
    const { data: instRow, error: instErr } = await supabase
      .from("instructors")
      .select(
        "id, staff_kind, shift, can_teach_car, can_teach_scooter, hourly_rate, is_on_leave, leave_note"
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (instErr) throw new AppError(500, instErr.message, "DB_ERROR");
    if (instRow) {
      teamProfile = {
        id: instRow.id,
        staff_kind: instRow.staff_kind,
        shift: instRow.shift,
        can_teach_car: Boolean(instRow.can_teach_car),
        can_teach_scooter: Boolean(instRow.can_teach_scooter),
        hourly_rate: Number(instRow.hourly_rate || 0),
        is_on_leave: Boolean(instRow.is_on_leave),
        leave_note: instRow.leave_note || null,
      };
    }
  }

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    full_name: user.full_name,
    role: user.role,
    gender: user.gender,
    is_active: Boolean(user.is_active),
    created_at: user.created_at || null,
    team_profile: teamProfile,
  };
}

/**
 * Updates editable account fields for any signed-in user. Email stays locked as the unique login ID.
 */
export async function updateAccountProfile(userId, { full_name, phone, gender }) {
  const updates = { updated_at: new Date().toISOString() };
  if (full_name !== undefined) updates.full_name = String(full_name).trim();
  if (phone !== undefined) updates.phone = String(phone).trim();
  if (gender !== undefined) updates.gender = gender;

  const { error } = await supabase.from("users").update(updates).eq("id", userId);
  if (error) throw new AppError(500, error.message, "DB_ERROR");

  invalidateUserCache(userId);
  return getAccountProfile(userId);
}

/**
 * Verifies the user's current password and updates it to a new bcrypt hash.
 */
export async function changeAccountPassword(userId, { current_password, new_password }) {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, password_hash")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) throw new AppError(404, "User account not found.", "NOT_FOUND");

  const valid = await bcrypt.compare(current_password, user.password_hash || "");
  if (!valid) {
    throw new AppError(400, "Current password is incorrect.", "INVALID_PASSWORD");
  }

  if (current_password === new_password) {
    throw new AppError(
      400,
      "New password must be different from your current password.",
      "SAME_PASSWORD"
    );
  }

  const nextHash = await bcrypt.hash(new_password, 10);
  const { error: updErr } = await supabase
    .from("users")
    .update({ password_hash: nextHash, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");

  invalidateUserCache(userId);
  return { message: "Password updated successfully." };
}
