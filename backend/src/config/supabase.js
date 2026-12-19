import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

const hasValidUrl =
  env.supabaseUrl.startsWith("https://") &&
  !env.supabaseUrl.includes("<project-ref>");

if (!hasValidUrl || !env.supabaseServiceRoleKey || env.supabaseServiceRoleKey === "your-service-role-key") {
  console.warn(
    "[Supabase] Using placeholder config. Set real SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env for live database queries."
  );
}

/**
 * Shared Supabase client (service role key — server-side only).
 * Never expose SUPABASE_SERVICE_ROLE_KEY to the Next.js frontend.
 */
export const supabase = createClient(
  hasValidUrl ? env.supabaseUrl : "https://placeholder.supabase.co",
  env.supabaseServiceRoleKey && env.supabaseServiceRoleKey !== "your-service-role-key"
    ? env.supabaseServiceRoleKey
    : "placeholder-service-role-key",
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
