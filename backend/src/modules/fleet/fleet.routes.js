// Shared Fleet Management routes (/api/v1/vehicles/*)
// Accessible by BOTH ADMIN and STAFF to list, add, retire/update status, and safely remove vehicles.
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../../config/supabase.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import { AppError, sendSuccess } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

export const fleetRoutes = Router();

fleetRoutes.use(authenticate, requireRoles("ADMIN", "STAFF"));

const uuidSchema = z.string().uuid("Invalid vehicle ID.");
const dateStrSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.");

const createVehicleSchema = z.object({
  code: z.string().trim().min(2, "Vehicle code is required (e.g. CAR-13).").max(30),
  registration_no: z.string().trim().min(4, "Registration number is required.").max(30),
  model_name: z.string().trim().min(2, "Model name is required.").max(100),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]),
  is_dual_control: z.boolean().default(true),
  status: z.enum(["AVAILABLE", "MAINTENANCE"]).default("AVAILABLE"),
  odometer_km: z.coerce.number().int().min(0).default(0),
  insurance_expiry: dateStrSchema,
  puc_expiry: dateStrSchema,
  next_service_due: dateStrSchema,
});

const statusSchema = z.object({
  status: z.enum(["AVAILABLE", "IN_LESSON", "MAINTENANCE", "BREAKDOWN"]),
});

/** GET /api/v1/vehicles — List all fleet vehicles with upcoming lesson counts. */
fleetRoutes.get("/", async (_req, res, next) => {
  try {
    const [vehRes, upcomingRes] = await Promise.all([
      supabase
        .from("vehicles")
        .select(
          "id, code, registration_no, model_name, vehicle_kind, is_dual_control, status, odometer_km, insurance_expiry, puc_expiry, next_service_due, created_at"
        )
        .order("code", { ascending: true }),
      supabase
        .from("lessons")
        .select("vehicle_id")
        .in("status", ["SCHEDULED", "IN_PROGRESS"]),
    ]);

    if (vehRes.error) throw new AppError(500, vehRes.error.message, "DB_ERROR");
    if (upcomingRes.error) throw new AppError(500, upcomingRes.error.message, "DB_ERROR");

    const upcomingByVehicle = new Map();
    for (const row of upcomingRes.data || []) {
      upcomingByVehicle.set(row.vehicle_id, (upcomingByVehicle.get(row.vehicle_id) || 0) + 1);
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const soonStr = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    const vehicles = (vehRes.data || []).map((v) => {
      const docAlerts = [];
      if (v.insurance_expiry && v.insurance_expiry <= todayStr) docAlerts.push("Insurance Expired");
      else if (v.insurance_expiry && v.insurance_expiry <= soonStr) docAlerts.push("Insurance Soon");
      if (v.puc_expiry && v.puc_expiry <= todayStr) docAlerts.push("PUC Expired");
      else if (v.puc_expiry && v.puc_expiry <= soonStr) docAlerts.push("PUC Soon");
      if (v.next_service_due && v.next_service_due <= todayStr) docAlerts.push("Service Overdue");

      return {
        ...v,
        odometer_km: Number(v.odometer_km || 0),
        upcoming_lessons_count: upcomingByVehicle.get(v.id) || 0,
        doc_alerts: docAlerts,
      };
    });

    return sendSuccess(res, {
      vehicles,
      summary: {
        total: vehicles.length,
        available: vehicles.filter((v) => v.status === "AVAILABLE").length,
        maintenance: vehicles.filter((v) => v.status === "MAINTENANCE").length,
        breakdown: vehicles.filter((v) => v.status === "BREAKDOWN").length,
        cars: vehicles.filter((v) => v.vehicle_kind === "CAR").length,
        scooters: vehicles.filter((v) => v.vehicle_kind === "SCOOTER").length,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/** POST /api/v1/vehicles — Add a new car or scooter to the fleet. */
fleetRoutes.post("/", async (req, res, next) => {
  try {
    const parsed = createVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid vehicle details.",
        "VALIDATION_ERROR"
      );
    }

    const input = parsed.data;
    const code = input.code.toUpperCase();
    const registrationNo = input.registration_no.toUpperCase().replace(/\s+/g, "-");

    // Check duplicate code or registration number
    const [codeCheck, regCheck] = await Promise.all([
      supabase.from("vehicles").select("id").eq("code", code).maybeSingle(),
      supabase.from("vehicles").select("id").eq("registration_no", registrationNo).maybeSingle(),
    ]);
    if (codeCheck.data) {
      throw new AppError(409, `Vehicle code "${code}" already exists.`, "VEHICLE_CODE_EXISTS");
    }
    if (regCheck.data) {
      throw new AppError(
        409,
        `Registration number "${registrationNo}" is already registered.`,
        "VEHICLE_REG_EXISTS"
      );
    }

    const { data: created, error } = await supabase
      .from("vehicles")
      .insert({
        code,
        registration_no: registrationNo,
        model_name: input.model_name,
        vehicle_kind: input.vehicle_kind,
        is_dual_control: input.vehicle_kind === "CAR" ? Boolean(input.is_dual_control) : false,
        status: input.status,
        odometer_km: input.odometer_km,
        insurance_expiry: input.insurance_expiry,
        puc_expiry: input.puc_expiry,
        next_service_due: input.next_service_due,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new AppError(409, "A vehicle with this code or registration number already exists.", "VEHICLE_EXISTS");
      }
      throw new AppError(500, error.message, "DB_ERROR");
    }

    wsManager.broadcastEvent(
      "vehicle.created",
      { vehicle_id: created.id, code: created.code, vehicle_kind: created.vehicle_kind },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR", "LEARNER"] }
    );

    return sendSuccess(res, created, `Vehicle ${created.code} added to fleet.`, 201);
  } catch (err) {
    return next(err);
  }
});

/** PATCH /api/v1/vehicles/:id/status — Update a vehicle's operational status. */
fleetRoutes.patch("/:id/status", async (req, res, next) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) throw new AppError(400, "Invalid vehicle ID.", "VALIDATION_ERROR");
    const parsedBody = statusSchema.safeParse(req.body);
    if (!parsedBody.success) throw new AppError(400, "Invalid status.", "VALIDATION_ERROR");

    const { data: updated, error } = await supabase
      .from("vehicles")
      .update({ status: parsedBody.data.status, updated_at: new Date().toISOString() })
      .eq("id", parsedId.data)
      .select()
      .maybeSingle();

    if (error) throw new AppError(500, error.message, "DB_ERROR");
    if (!updated) throw new AppError(404, "Vehicle not found.", "NOT_FOUND");

    wsManager.broadcastEvent(
      "vehicle.updated",
      { vehicle_id: updated.id, code: updated.code, status: updated.status },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR", "LEARNER"] }
    );

    return sendSuccess(res, updated, `Vehicle ${updated.code} marked ${updated.status}.`);
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/v1/vehicles/:id — Safely remove a vehicle.
 * Blocks removal if it has upcoming/in-progress lessons OR historical lesson records
 * (recommending retiring it to MAINTENANCE instead to preserve audit history).
 */
fleetRoutes.delete("/:id", async (req, res, next) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) throw new AppError(400, "Invalid vehicle ID.", "VALIDATION_ERROR");
    const vehicleId = parsedId.data;

    const { data: vehicle, error: vErr } = await supabase
      .from("vehicles")
      .select("id, code, model_name")
      .eq("id", vehicleId)
      .maybeSingle();

    if (vErr) throw new AppError(500, vErr.message, "DB_ERROR");
    if (!vehicle) throw new AppError(404, "Vehicle not found.", "NOT_FOUND");

    const [activeRes, historyRes] = await Promise.all([
      supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .eq("vehicle_id", vehicleId)
        .in("status", ["SCHEDULED", "IN_PROGRESS"]),
      supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .eq("vehicle_id", vehicleId),
    ]);

    const activeCount = activeRes.count || 0;
    if (activeCount > 0) {
      throw new AppError(
        409,
        `Cannot remove ${vehicle.code}: it has ${activeCount} upcoming or in-progress lesson(s). Reassign or cancel them first.`,
        "VEHICLE_IN_USE"
      );
    }

    const totalLessons = historyRes.count || 0;
    if (totalLessons > 0) {
      throw new AppError(
        409,
        `Cannot delete ${vehicle.code} because it has ${totalLessons} past lesson record(s). Mark it as MAINTENANCE to retire it safely.`,
        "VEHICLE_HAS_HISTORY"
      );
    }

    const { error: delErr } = await supabase.from("vehicles").delete().eq("id", vehicleId);
    if (delErr) {
      if (delErr.code === "23503") {
        throw new AppError(
          409,
          `Cannot delete ${vehicle.code} because it is referenced by existing records. Mark it as MAINTENANCE instead.`,
          "VEHICLE_HAS_HISTORY"
        );
      }
      throw new AppError(500, delErr.message, "DB_ERROR");
    }

    wsManager.broadcastEvent(
      "vehicle.removed",
      { vehicle_id: vehicle.id, code: vehicle.code },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR", "LEARNER"] }
    );

    return sendSuccess(res, { removed: true, id: vehicle.id, code: vehicle.code }, `Vehicle ${vehicle.code} removed.`);
  } catch (err) {
    return next(err);
  }
});
