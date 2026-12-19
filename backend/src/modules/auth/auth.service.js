import bcrypt from "bcryptjs";
import { supabase } from "../../config/supabase.js";
import { createAccessToken, createRefreshToken } from "../../middleware/auth.js";
import { AppError } from "../../utils/response.js";

export async function loginUser({ email, password }) {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, phone, password_hash, full_name, role, gender, is_active")
    .eq("email", email)
    .maybeSingle();

  if (error || !user) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }
  if (!user.is_active) {
    throw new AppError(403, "Account is deactivated", "ACCOUNT_INACTIVE");
  }

  const { password_hash: _hidden, ...publicUser } = user;
  return {
    access_token: createAccessToken(user.id, user.role),
    refresh_token: createRefreshToken(user.id, user.role),
    token_type: "bearer",
    user: publicUser,
  };
}

export async function registerUser({ email, phone, password, full_name, role = "LEARNER", gender = "OTHER" }) {
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .or(`email.eq.${email},phone.eq.${phone}`)
    .maybeSingle();

  if (existing) {
    throw new AppError(409, "A user with this email or phone already exists", "USER_EXISTS");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data: user, error } = await supabase
    .from("users")
    .insert({ email, phone, password_hash: passwordHash, full_name, role, gender })
    .select("id, email, phone, full_name, role, gender, is_active")
    .single();

  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }

  if (user.role === "LEARNER") {
    await supabase.from("learners").insert({ user_id: user.id });
  }

  return {
    access_token: createAccessToken(user.id, user.role),
    refresh_token: createRefreshToken(user.id, user.role),
    token_type: "bearer",
    user,
  };
}
