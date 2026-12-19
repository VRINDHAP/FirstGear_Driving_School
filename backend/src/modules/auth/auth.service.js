import bcrypt from "bcryptjs";
import { supabase } from "../../config/supabase.js";
import { createAccessToken, createRefreshToken, decodeToken } from "../../middleware/auth.js";
import { AppError } from "../../utils/response.js";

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
 * Logs a user in using either email OR phone number + password.
 */
export async function loginUser({ identifier, password }) {
  const raw = String(identifier || "").trim();
  const isEmail = raw.includes("@");
  const normalized = isEmail ? normalizeEmail(raw) : normalizePhone(raw);

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, password_hash, full_name, role, gender, is_active")
    .eq(isEmail ? "email" : "phone", normalized)
    .maybeSingle();

  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }
  if (!user) {
    throw new AppError(401, "Invalid email/phone or password", "INVALID_CREDENTIALS");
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
    throw new AppError(401, "Invalid email/phone or password", "INVALID_CREDENTIALS");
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
  child_phone = null,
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

  // Check email and phone separately for clear, specific error messages.
  const [emailCheck, phoneCheck] = await Promise.all([
    supabase.from("users").select("id").eq("email", normEmail).maybeSingle(),
    supabase.from("users").select("id").eq("phone", normPhone).maybeSingle(),
  ]);

  if (emailCheck.data) {
    throw new AppError(409, "An account with this email already exists.", "EMAIL_EXISTS");
  }
  if (phoneCheck.data) {
    throw new AppError(409, "An account with this phone number already exists.", "PHONE_EXISTS");
  }

  // If registering as a PARENT, verify the linked child exists BEFORE creating the parent user.
  let linkedLearner = null;
  if (role === "PARENT") {
    if (!child_phone) {
      throw new AppError(
        400,
        "Please enter your child's registered phone number to link your account.",
        "CHILD_PHONE_REQUIRED"
      );
    }
    const normChildPhone = normalizePhone(child_phone);
    const { data: childUser, error: childUserErr } = await supabase
      .from("users")
      .select("id, role")
      .eq("phone", normChildPhone)
      .eq("role", "LEARNER")
      .maybeSingle();

    if (childUserErr) throw new AppError(500, childUserErr.message, "DB_ERROR");
    if (!childUser) {
      throw new AppError(
        404,
        "No learner account found with that phone number. Ask your child to register first.",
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
      throw new AppError(404, "Learner profile not found for that phone number.", "CHILD_NOT_FOUND");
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
