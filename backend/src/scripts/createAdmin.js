/**
 * One-time bootstrap script to create the Owner / Admin account.
 * Admin accounts cannot be created via public signup (/register).
 *
 * Usage:
 *   cd backend
 *   ADMIN_EMAIL=owner@firstgear.in ADMIN_PHONE=+919820000001 ADMIN_PASSWORD=StrongPassword123 ADMIN_NAME="Owner Name" npm run create-admin
 */
import bcrypt from "bcryptjs";
import { supabase } from "../config/supabase.js";
import { normalizeEmail, normalizePhone } from "../modules/auth/auth.service.js";

const email = normalizeEmail(process.env.ADMIN_EMAIL || "admin@firstgear.in");
const phone = normalizePhone(process.env.ADMIN_PHONE || "+919820000001");
const full_name = String(process.env.ADMIN_NAME || "FirstGear Owner").trim();
const password = process.env.ADMIN_PASSWORD || "";

if (!password || password.length < 6) {
  console.error("Error: Set ADMIN_PASSWORD (min 6 characters) before running this script.");
  process.exit(1);
}

async function main() {
  const { data: existing } = await supabase
    .from("users")
    .select("id, email, role")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    console.log(`Admin user already exists: ${existing.email} (${existing.role})`);
    return;
  }

  const password_hash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from("users")
    .insert({
      email,
      phone,
      full_name,
      password_hash,
      role: "ADMIN",
      gender: "OTHER",
      is_active: true,
    })
    .select("id, email, phone, full_name, role")
    .single();

  if (error) {
    console.error("Failed to create admin:", error.message);
    process.exit(1);
  }

  console.log("Created Admin account:", data);
}

main();
