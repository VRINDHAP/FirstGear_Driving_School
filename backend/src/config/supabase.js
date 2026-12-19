import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
  console.warn(
    "[Supabase] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing. Set them in backend/.env."
  );
}

/**
 * Shared Supabase client (service role key — server-side only).
 * Never expose SUPABASE_SERVICE_ROLE_KEY to the Next.js frontend.
 */
export const supabase = createClient(
  env.supabaseUrl || "https://placeholder.supabase.co",
  env.supabaseServiceRoleKey || "placeholder-key",
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
