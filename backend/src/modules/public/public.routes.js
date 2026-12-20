// Public (unauthenticated) routes for the landing page (/api/v1/public/*).
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../../config/supabase.js";
import { normalizeEmail, normalizePhone } from "../auth/auth.service.js";
import { notifyRoles } from "../instructor/instructor.notify.js";
import { AppError, sendSuccess } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

export const publicRoutes = Router();

const enquirySchema = z.object({
  full_name: z.string().trim().min(2, "Please enter your name").max(150),
  phone: z.string().trim().min(10, "Please enter a valid 10-digit phone number").max(20),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("OTHER"),
  course_code: z
    .enum(["TWO_WHEELER", "CAR_LEARNER", "CAR_LICENCE", "REFRESHER"])
    .default("CAR_LEARNER"),
  preferred_time_slot: z.string().trim().max(50).optional().nullable(),
  wants_trial_first: z.boolean().default(false),
  prefers_female_instructor: z.boolean().default(false),
  needs_pickup: z.boolean().default(false),
  pickup_address: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

/** POST /api/v1/public/enquiries — Save a landing-page enquiry directly into Supabase. */
publicRoutes.post("/enquiries", async (req, res, next) => {
  try {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Please check your enquiry details.",
        "VALIDATION_ERROR"
      );
    }

    const input = parsed.data;
    const normPhone = normalizePhone(input.phone);
    const normEmail = input.email ? normalizeEmail(input.email) : null;

    // Look up matching course id & vehicle kind
    const { data: course } = await supabase
      .from("courses")
      .select("id, name, vehicle_kind")
      .eq("code", input.course_code)
      .maybeSingle();

    const { data: inserted, error } = await supabase
      .from("enquiries")
      .insert({
        full_name: input.full_name,
        phone: normPhone,
        email: normEmail,
        gender: input.gender,
        source: "WEBSITE",
        interested_course_id: course?.id || null,
        vehicle_kind: course?.vehicle_kind || (input.course_code === "TWO_WHEELER" ? "SCOOTER" : "CAR"),
        preferred_time_slot: input.preferred_time_slot || null,
        wants_trial_first: input.wants_trial_first,
        prefers_female_instructor: input.prefers_female_instructor,
        needs_pickup: input.needs_pickup,
        pickup_address: input.needs_pickup ? input.pickup_address || null : null,
        notes: input.notes || null,
        status: "NEW",
      })
      .select("id, full_name, phone, gender, status, created_at")
      .single();

    if (error) {
      throw new AppError(500, error.message, "DB_ERROR");
    }

    // Alert Admin & Staff immediately
    await notifyRoles(["ADMIN", "STAFF"], {
      title: `New website enquiry: ${input.full_name}`,
      message: `${course?.name || input.course_code} · ${normPhone}${
        input.wants_trial_first ? " · Wants trial lesson" : ""
      }`,
      category: "GENERAL",
    });

    wsManager.broadcastEvent(
      "enquiry.created",
      { id: inserted.id, full_name: inserted.full_name, course: course?.name || input.course_code },
      { targetRoles: ["ADMIN", "STAFF"] }
    );

    return sendSuccess(
      res,
      inserted,
      "Thank you! Your enquiry has been received. Our team will call you shortly.",
      201
    );
  } catch (err) {
    return next(err);
  }
});
