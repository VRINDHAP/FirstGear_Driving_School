// Surya (Instructor Portal) — in-app notification helpers.
//
// Notifications are persisted in the `notifications` table so users who are offline
// (or whose WebSocket is not connected) still see the alert next time they open the app.
//
// IMPORTANT: notifications are a *side effect*. A failure here must never fail the main
// action (e.g. a breakdown report must succeed even if the notification insert fails),
// so every helper swallows and logs its own errors.
import { supabase } from "../../config/supabase.js";

/**
 * Inserts one notification row per distinct user id.
 * @param {string[]} userIds   Recipient user ids (duplicates / falsy values are ignored)
 * @param {{title: string, message: string, category: string}} payload
 */
export async function notifyUsers(userIds, { title, message, category }) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  try {
    const rows = uniqueIds.map((user_id) => ({ user_id, title, message, category }));
    const { error } = await supabase.from("notifications").insert(rows);
    if (error) console.error("[notify] insert failed:", error.message);
  } catch (err) {
    console.error("[notify] unexpected error:", err);
  }
}

/**
 * Notifies every active user holding one of the given roles (e.g. ["ADMIN", "STAFF"]).
 */
export async function notifyRoles(roles, payload) {
  try {
    const { data, error } = await supabase
      .from("users")
      .select("id")
      .in("role", roles)
      .eq("is_active", true);

    if (error) {
      console.error("[notify] role lookup failed:", error.message);
      return;
    }
    await notifyUsers((data || []).map((u) => u.id), payload);
  } catch (err) {
    console.error("[notify] unexpected error:", err);
  }
}
