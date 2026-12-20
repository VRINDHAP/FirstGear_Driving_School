/**
 * One-Time Access Invite Links for Instructor & Staff Onboarding.
 *
 * Security model (zero schema migration required):
 *  - Admin creates a pending `users` row with `is_active = false` and an unmatchable
 *    `password_hash` sentinel: `INVITE_PENDING:<sha256(jti)>`.
 *  - A signed JWT (`type: "team_invite"`, `sub: user.id`, `jti`, `exp`) is returned once
 *    in the shareable URL (`<origin>/invite/<token>`).
 *  - When the invitee accepts the link, PostgreSQL atomically updates ONLY if
 *    `id = sub AND is_active = false AND password_hash = expectedSentinel`.
 *  - Once redeemed, `password_hash` becomes a real bcrypt hash and `is_active` becomes `true`,
 *    making replay, double-submit, and reuse after revocation/regeneration impossible.
 */
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";
import { buildAuthPayload, normalizeEmail, normalizePhone } from "../auth/auth.service.js";

const INVITE_PREFIX = "INVITE_PENDING:";
const PENDING_EMAIL_DOMAIN = "@invite.firstgear.local";

function hashJti(jti) {
  return crypto.createHash("sha256").update(String(jti)).digest("hex");
}

function buildSentinel(jti) {
  return `${INVITE_PREFIX}${hashJti(jti)}`;
}

export function isPendingInviteHash(hash) {
  return typeof hash === "string" && hash.startsWith(INVITE_PREFIX);
}

export function isPlaceholderEmail(email) {
  return typeof email === "string" && email.endsWith(PENDING_EMAIL_DOMAIN);
}

export function isPlaceholderPhone(phone) {
  return typeof phone === "string" && phone.startsWith("PEND");
}

function makePlaceholderIdentity() {
  const short = crypto.randomBytes(6).toString("hex"); // 12 hex chars
  return {
    email: `pending-${short}${PENDING_EMAIL_DOMAIN}`,
    phone: `PEND${short}`, // 16 chars (fits VARCHAR(20))
  };
}

const ALLOWED_INVITE_HOURS = new Set([4, 12, 24]);

function signInviteToken(userId, role, jti, expiresInHours = 24) {
  const num = Number(expiresInHours);
  const hours = ALLOWED_INVITE_HOURS.has(num) ? num : 24;
  const token = jwt.sign(
    {
      sub: userId,
      role,
      jti,
      type: "team_invite",
    },
    env.jwtSecretKey,
    { expiresIn: `${hours}h` }
  );
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  return { token, expiresAt };
}

function verifyInviteToken(token) {
  try {
    const payload = jwt.verify(String(token || ""), env.jwtSecretKey);
    if (!payload || payload.type !== "team_invite" || !payload.sub || !payload.jti) {
      throw new AppError(400, "Invalid invite link.", "INVITE_INVALID");
    }
    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === "TokenExpiredError") {
      throw new AppError(
        410,
        "This invite link has expired. Ask the school owner to generate a new link.",
        "INVITE_EXPIRED"
      );
    }
    throw new AppError(400, "This invite link is invalid or corrupted.", "INVITE_INVALID");
  }
}

export function resolveFrontendOrigin(originHeader) {
  const raw = String(originHeader || "").trim().replace(/\/+$/, "");
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw;
  }
  return (env.corsOrigins[0] || "http://localhost:3000").replace(/\/+$/, "");
}

/** Lists all pending (unaccepted) Instructor and Staff invites. */
export async function listPendingInvites() {
  const { data: users, error } = await supabase
    .from("users")
    .select(
      "id, email, phone, full_name, role, gender, is_active, password_hash, created_at, instructor:instructors(id, staff_kind, shift, can_teach_car, can_teach_scooter, hourly_rate)"
    )
    .in("role", ["INSTRUCTOR", "STAFF"])
    .eq("is_active", false)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return (users || [])
    .filter((u) => isPendingInviteHash(u.password_hash))
    .map((u) => {
      const profile = Array.isArray(u.instructor) ? u.instructor[0] : u.instructor;
      return {
        user_id: u.id,
        full_name: u.full_name === "Pending Invite" ? "" : u.full_name,
        email: isPlaceholderEmail(u.email) ? "" : u.email,
        phone: isPlaceholderPhone(u.phone) ? "" : u.phone,
        role: u.role,
        shift: profile?.shift || "MORNING",
        can_teach_car: Boolean(profile?.can_teach_car),
        can_teach_scooter: Boolean(profile?.can_teach_scooter),
        hourly_rate: Number(profile?.hourly_rate ?? 300),
        created_at: u.created_at,
      };
    });
}

/** Creates a new one-time invite link for an INSTRUCTOR or STAFF account. */
export async function createTeamInvite({
  role,
  email = "",
  full_name = "",
  shift = "MORNING",
  can_teach_car = true,
  can_teach_scooter = false,
  hourly_rate = 300,
  expires_in_hours = 24,
  frontendOrigin,
}) {
  if (!["INSTRUCTOR", "STAFF"].includes(role)) {
    throw new AppError(400, "Invites can only be created for INSTRUCTOR or STAFF roles.", "VALIDATION_ERROR");
  }
  if (role === "INSTRUCTOR" && !can_teach_car && !can_teach_scooter) {
    throw new AppError(
      400,
      "Select at least one vehicle type (Car or Scooter) that this instructor can teach.",
      "VALIDATION_ERROR"
    );
  }

  const trimmedEmail = normalizeEmail(email);
  if (!trimmedEmail || !trimmedEmail.includes("@")) {
    throw new AppError(
      400,
      "Please enter the invitee's email address to lock this one-time link.",
      "EMAIL_REQUIRED"
    );
  }
  const placeholders = makePlaceholderIdentity();
  const finalEmail = trimmedEmail;

  const { data: existing, error: exErr } = await supabase
    .from("users")
    .select("id, is_active, password_hash")
    .eq("email", trimmedEmail)
    .maybeSingle();

  if (exErr) throw new AppError(500, exErr.message, "DB_ERROR");
  if (existing) {
    const msg = isPendingInviteHash(existing.password_hash)
      ? "A pending invite already exists for this email. Regenerate or revoke it from the pending list."
      : "An account with this email already exists.";
    throw new AppError(409, msg, "EMAIL_EXISTS");
  }

  const jti = crypto.randomUUID();
  const sentinel = buildSentinel(jti);

  const { data: user, error: userErr } = await supabase
    .from("users")
    .insert({
      email: finalEmail,
      phone: placeholders.phone,
      password_hash: sentinel,
      full_name: String(full_name || "").trim() || "Pending Invite",
      role,
      gender: "OTHER",
      is_active: false,
    })
    .select("id, email, full_name, role, created_at")
    .single();

  if (userErr) throw new AppError(500, userErr.message, "DB_ERROR");

  const { error: staffErr } = await supabase.from("instructors").insert({
    user_id: user.id,
    staff_kind: role === "INSTRUCTOR" ? "INSTRUCTOR" : "OFFICE",
    shift,
    can_teach_car: role === "INSTRUCTOR" ? Boolean(can_teach_car) : false,
    can_teach_scooter: role === "INSTRUCTOR" ? Boolean(can_teach_scooter) : false,
    hourly_rate: Number(hourly_rate) || 0,
    is_on_leave: false,
  });

  if (staffErr) {
    await supabase.from("users").delete().eq("id", user.id);
    throw new AppError(500, staffErr.message, "DB_ERROR");
  }

  const { token, expiresAt } = signInviteToken(user.id, role, jti, expires_in_hours);
  const baseUrl = resolveFrontendOrigin(frontendOrigin);
  return {
    invite: {
      user_id: user.id,
      role,
      email: isPlaceholderEmail(user.email) ? "" : user.email,
      full_name: user.full_name === "Pending Invite" ? "" : user.full_name,
      shift,
      can_teach_car: role === "INSTRUCTOR" ? Boolean(can_teach_car) : false,
      can_teach_scooter: role === "INSTRUCTOR" ? Boolean(can_teach_scooter) : false,
      hourly_rate: Number(hourly_rate) || 0,
      created_at: user.created_at,
    },
    token,
    invite_url: `${baseUrl}/invite/${token}`,
    expires_at: expiresAt,
  };
}

/** Rotates the invite token immediately, invalidating any previously shared link. */
export async function regenerateTeamInvite(userId, { expires_in_hours = 24, frontendOrigin } = {}) {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, role, email, full_name, is_active, password_hash")
    .eq("id", userId)
    .in("role", ["INSTRUCTOR", "STAFF"])
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) throw new AppError(404, "Pending invite not found.", "INVITE_NOT_FOUND");
  if (user.is_active || !isPendingInviteHash(user.password_hash)) {
    throw new AppError(409, "This invite has already been accepted.", "INVITE_USED");
  }

  const newJti = crypto.randomUUID();
  const newSentinel = buildSentinel(newJti);

  const { data: updated, error: updErr } = await supabase
    .from("users")
    .update({ password_hash: newSentinel, updated_at: new Date().toISOString() })
    .eq("id", user.id)
    .eq("is_active", false)
    .eq("password_hash", user.password_hash)
    .select("id")
    .maybeSingle();

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");
  if (!updated) {
    throw new AppError(409, "This invite was already accepted or revoked.", "INVITE_USED");
  }

  const { token, expiresAt } = signInviteToken(user.id, user.role, newJti, expires_in_hours);
  const baseUrl = resolveFrontendOrigin(frontendOrigin);
  return {
    user_id: user.id,
    role: user.role,
    token,
    invite_url: `${baseUrl}/invite/${token}`,
    expires_at: expiresAt,
  };
}

/** Revokes and permanently deletes a pending (unused) invite. */
export async function revokeTeamInvite(userId) {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, role, is_active, password_hash")
    .eq("id", userId)
    .in("role", ["INSTRUCTOR", "STAFF"])
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) throw new AppError(404, "Pending invite not found.", "INVITE_NOT_FOUND");
  if (user.is_active || !isPendingInviteHash(user.password_hash)) {
    throw new AppError(409, "Cannot revoke an account that has already been activated.", "INVITE_USED");
  }

  const { error: delErr } = await supabase
    .from("users")
    .delete()
    .eq("id", user.id)
    .eq("is_active", false);

  if (delErr) throw new AppError(500, delErr.message, "DB_ERROR");
  return { revoked: true, user_id: user.id };
}

/** Validates an invite token without consuming it (for rendering the onboarding page). */
export async function inspectInviteToken(token) {
  const payload = verifyInviteToken(token);
  const expectedSentinel = buildSentinel(payload.jti);

  const { data: user, error } = await supabase
    .from("users")
    .select(
      "id, email, full_name, role, is_active, password_hash, instructor:instructors(shift, can_teach_car, can_teach_scooter, hourly_rate)"
    )
    .eq("id", payload.sub)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) {
    throw new AppError(410, "This invite link has been revoked by the school owner.", "INVITE_REVOKED");
  }
  if (user.is_active || !isPendingInviteHash(user.password_hash)) {
    throw new AppError(
      410,
      "This one-time invite link has already been used. Please sign in instead.",
      "INVITE_USED"
    );
  }
  if (user.password_hash !== expectedSentinel) {
    throw new AppError(
      410,
      "This invite link was replaced by a newer link. Ask the school owner for the latest link.",
      "INVITE_REVOKED"
    );
  }

  const profile = Array.isArray(user.instructor) ? user.instructor[0] : user.instructor;
  return {
    role: user.role,
    email_locked: !isPlaceholderEmail(user.email),
    prefilled_email: isPlaceholderEmail(user.email) ? "" : user.email,
    prefilled_name: user.full_name === "Pending Invite" ? "" : user.full_name,
    shift: profile?.shift || "MORNING",
    can_teach_car: Boolean(profile?.can_teach_car),
    can_teach_scooter: Boolean(profile?.can_teach_scooter),
    hourly_rate: Number(profile?.hourly_rate ?? 300),
    expires_at: payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
  };
}

/**
 * Redeems a one-time invite token atomically so the instructor/staff sets their own
 * profile details and password. Returns a normal signed-in auth session payload.
 */
export async function acceptInviteToken(
  token,
  { full_name, email, phone, gender = "OTHER", password }
) {
  const payload = verifyInviteToken(token);
  const expectedSentinel = buildSentinel(payload.jti);

  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, role, is_active, password_hash")
    .eq("id", payload.sub)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!user) {
    throw new AppError(410, "This invite link has been revoked by the school owner.", "INVITE_REVOKED");
  }
  if (user.is_active || !isPendingInviteHash(user.password_hash)) {
    throw new AppError(
      410,
      "This one-time invite link has already been used. Please sign in instead.",
      "INVITE_USED"
    );
  }
  if (user.password_hash !== expectedSentinel) {
    throw new AppError(
      410,
      "This invite link was replaced by a newer link. Ask the school owner for the latest link.",
      "INVITE_REVOKED"
    );
  }

  // If the admin locked a specific email, preserve it; otherwise use the invitee's input.
  const finalEmail = isPlaceholderEmail(user.email)
    ? normalizeEmail(email)
    : user.email;
  const finalPhone = normalizePhone(phone);

  if (!finalEmail || !finalEmail.includes("@")) {
    throw new AppError(400, "Enter a valid email address.", "VALIDATION_ERROR");
  }
  if (!finalPhone || finalPhone.length < 10) {
    throw new AppError(400, "Enter a valid 10-digit phone number.", "VALIDATION_ERROR");
  }

  // Verify EMAIL ID uniqueness against OTHER users (phone is contact-only and may be shared).
  const { data: emailClash, error: emailClashErr } = await supabase
    .from("users")
    .select("id")
    .eq("email", finalEmail)
    .neq("id", user.id)
    .maybeSingle();

  if (emailClashErr) throw new AppError(500, emailClashErr.message, "DB_ERROR");
  if (emailClash) {
    throw new AppError(
      409,
      "That email address is already registered. Please use a different email.",
      "EMAIL_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // Atomic single-use transition: only succeeds if token sentinel still matches and user is still inactive.
  const { data: activated, error: updErr } = await supabase
    .from("users")
    .update({
      full_name: String(full_name).trim(),
      email: finalEmail,
      phone: finalPhone,
      gender,
      password_hash: passwordHash,
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .eq("is_active", false)
    .eq("password_hash", expectedSentinel)
    .select("id, email, phone, full_name, role, gender, is_active")
    .maybeSingle();

  if (updErr) {
    if (updErr.code === "23505") {
      throw new AppError(
        409,
        "That email or phone number is already in use. Please try a different one.",
        "DUPLICATE_CONTACT"
      );
    }
    throw new AppError(500, updErr.message, "DB_ERROR");
  }

  if (!activated) {
    throw new AppError(
      410,
      "This one-time invite link has already been used or revoked.",
      "INVITE_USED"
    );
  }

  return buildAuthPayload(activated);
}
