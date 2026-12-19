// Nandana (Owner / Admin Portal) — Supabase queries & business logic.
import bcrypt from "bcryptjs";
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";
import { calculateGstInvoice, computeLicenceDates } from "../../utils/businessRules.js";
import { wsManager } from "../../utils/websocket.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns the IST (Asia/Kolkata, UTC+05:30) calendar parts and UTC boundary
 * ISO timestamps for today, last 7 days (week), and current month.
 */
function getIstDateContext(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();

  const todayStartUtcMs = Date.UTC(year, month, day) - IST_OFFSET_MS;
  const weekStartUtcMs = Date.UTC(year, month, day - 6) - IST_OFFSET_MS;
  const monthStartUtcMs = Date.UTC(year, month, 1) - IST_OFFSET_MS;

  const todayDateStr = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
  const expiryCutoffStr = new Date(Date.UTC(year, month, day + 30)).toISOString().slice(0, 10);

  return {
    todayUtcMidnightMs: Date.UTC(year, month, day),
    todayDateStr,
    expiryCutoffStr,
    periodStarts: {
      today: new Date(todayStartUtcMs).toISOString(),
      week: new Date(weekStartUtcMs).toISOString(),
      month: new Date(monthStartUtcMs).toISOString(),
    },
  };
}

export async function getDashboardSummary(period = "month") {
  const safePeriod = ["today", "week", "month"].includes(period) ? period : "month";
  const { todayUtcMidnightMs, expiryCutoffStr, periodStarts } = getIstDateContext();
  const periodStartIso = periodStarts[safePeriod];

  const [paymentsRes, duesRes, enrollmentsRes, vehiclesRes, licencesRes] = await Promise.all([
    supabase
      .from("payments")
      .select("amount")
      .gte("paid_at", periodStartIso),
    supabase
      .from("invoices")
      .select("balance_due")
      .in("status", ["UNPAID", "PARTIAL"]),
    supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("status", "ACTIVE"),
    supabase
      .from("vehicles")
      .select("id, code, registration_no, model_name, vehicle_kind, status, updated_at")
      .order("code", { ascending: true }),
    supabase
      .from("licence_applications")
      .select(
        "id, learner_id, stage, ll_number, ll_expiry_date, learner:learners(id, user:users!learners_user_id_fkey(full_name, phone))"
      )
      .not("ll_expiry_date", "is", null)
      .neq("stage", "DL_PASSED")
      .lte("ll_expiry_date", expiryCutoffStr)
      .order("ll_expiry_date", { ascending: true }),
  ]);

  if (paymentsRes.error) throw new AppError(500, paymentsRes.error.message, "DB_ERROR");
  if (duesRes.error) throw new AppError(500, duesRes.error.message, "DB_ERROR");
  if (enrollmentsRes.error) throw new AppError(500, enrollmentsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");

  const totalRevenue = (paymentsRes.data || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const outstandingDues = (duesRes.data || []).reduce(
    (sum, r) => sum + Number(r.balance_due || 0),
    0
  );

  const vehicles = vehiclesRes.data || [];
  const carsCount = vehicles.filter((v) => v.vehicle_kind === "CAR").length;
  const scootersCount = vehicles.filter((v) => v.vehicle_kind === "SCOOTER").length;
  const availableVehicles = vehicles.filter((v) => v.status === "AVAILABLE").length;
  const inLessonVehicles = vehicles.filter((v) => v.status === "IN_LESSON").length;
  const maintenanceVehicles = vehicles.filter((v) => v.status === "MAINTENANCE").length;
  const breakdownList = vehicles.filter((v) => v.status === "BREAKDOWN");

  const allExpiringLicences = (licencesRes.data || []).map((row) => {
    const expiryMs = Date.parse(`${row.ll_expiry_date}T00:00:00Z`);
    const daysRemaining = Math.ceil((expiryMs - todayUtcMidnightMs) / MS_PER_DAY);
    return {
      id: row.id,
      learner_id: row.learner_id,
      learner_name: row.learner?.user?.full_name || "Unknown learner",
      learner_phone: row.learner?.user?.phone || null,
      ll_number: row.ll_number,
      stage: row.stage,
      ll_expiry_date: row.ll_expiry_date,
      days_remaining: daysRemaining,
    };
  });

  return {
    period: safePeriod,
    period_start: periodStartIso,
    total_revenue_inr: Number(totalRevenue.toFixed(2)),
    outstanding_dues_inr: Number(outstandingDues.toFixed(2)),
    active_learners: enrollmentsRes.count || 0,
    total_vehicles: vehicles.length,
    cars_count: carsCount,
    scooters_count: scootersCount,
    available_vehicles: availableVehicles,
    in_lesson_vehicles: inLessonVehicles,
    maintenance_vehicles: maintenanceVehicles,
    breakdown_vehicles: breakdownList.length,
    urgent_breakdowns: breakdownList.map((v) => ({
      id: v.id,
      code: v.code,
      registration_no: v.registration_no,
      model_name: v.model_name,
      vehicle_kind: v.vehicle_kind,
      updated_at: v.updated_at,
    })),
    expiring_licences_count: allExpiringLicences.length,
    expiring_licences: allExpiringLicences.slice(0, 5),
  };
}

export async function listLearners({ search = "", kycStatus = "all" } = {}) {
  let query = supabase
    .from("learners")
    .select(`
      id, kyc_verified, needs_pickup, prefers_female_instructor,
      has_existing_ll, id_proof_url, address_proof_url, photo_url,
      digital_signature_url, enrollment_signed_at, created_at,
      user:users!learners_user_id_fkey(id, full_name, email, phone, gender),
      parent:users!learners_parent_user_id_fkey(id, full_name, phone),
      enrollments(id, status, total_lessons, lessons_completed, lessons_remaining, course:courses(name, code)),
      invoices(total_amount, amount_paid, balance_due)
    `)
    .order("created_at", { ascending: false });

  if (kycStatus === "verified") query = query.eq("kyc_verified", true);
  if (kycStatus === "pending") query = query.eq("kyc_verified", false);

  const { data, error } = await query;
  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const term = search.trim().toLowerCase();

  return (data || [])
    .map((l) => {
      const activeEnrollment =
        (l.enrollments || []).find((e) => e.status === "ACTIVE") ||
        (l.enrollments || [])[0] ||
        null;
      const totalPaid = (l.invoices || []).reduce((s, inv) => s + Number(inv.amount_paid || 0), 0);
      const balanceDue = (l.invoices || []).reduce((s, inv) => s + Number(inv.balance_due || 0), 0);
      const docsUploaded = [l.id_proof_url, l.address_proof_url, l.photo_url].filter(Boolean).length;

      return {
        id: l.id,
        full_name: l.user?.full_name || "Unknown",
        email: l.user?.email || "",
        phone: l.user?.phone || "",
        parent_name: l.parent?.full_name || null,
        course_name: activeEnrollment?.course?.name || "Not enrolled",
        lessons_completed: activeEnrollment?.lessons_completed ?? 0,
        total_lessons: activeEnrollment?.total_lessons ?? 0,
        enrollment_status: activeEnrollment?.status || null,
        kyc_verified: l.kyc_verified,
        docs_uploaded_count: docsUploaded,
        has_signature: Boolean(l.digital_signature_url),
        total_paid_inr: Number(totalPaid.toFixed(2)),
        balance_due_inr: Number(balanceDue.toFixed(2)),
        created_at: l.created_at,
      };
    })
    .filter((l) => {
      if (!term) return true;
      return (
        l.full_name.toLowerCase().includes(term) ||
        l.phone.toLowerCase().includes(term) ||
        l.email.toLowerCase().includes(term)
      );
    });
}

export async function getLearnerById(learnerId) {
  const { data, error } = await supabase
    .from("learners")
    .select(`
      id, user_id, date_of_birth, address, pickup_address,
      needs_pickup, prefers_female_instructor, has_existing_ll,
      id_proof_url, address_proof_url, photo_url, digital_signature_url,
      enrollment_signed_at, kyc_verified, created_at,
      user:users!learners_user_id_fkey(id, full_name, email, phone, gender),
      parent:users!learners_parent_user_id_fkey(id, full_name, email, phone),
      primary_vehicle:vehicles(id, code, model_name, registration_no),
      enrollments(id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, course:courses(name, code)),
      invoices(id, invoice_number, school_fee, cgst_amount, sgst_amount, govt_rto_fee, total_amount, amount_paid, balance_due, status, due_date, created_at),
      licence_applications(id, stage, ll_number, ll_issue_date, dl_eligible_date, ll_expiry_date, dl_test_date, dl_number, attempt_count)
    `)
    .eq("id", learnerId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Learner not found", "NOT_FOUND");
  return data;
}

export async function verifyLearnerKyc(learnerId, kycVerified) {
  const { data, error } = await supabase
    .from("learners")
    .update({ kyc_verified: kycVerified, updated_at: new Date().toISOString() })
    .eq("id", learnerId)
    .select("id, user_id, kyc_verified, updated_at")
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Learner not found", "NOT_FOUND");

  await supabase.from("notifications").insert({
    user_id: data.user_id,
    title: kycVerified ? "KYC Verified" : "KYC Verification Updated",
    message: kycVerified
      ? "Your KYC documents have been verified by FirstGear Admin."
      : "Your KYC status was reset to pending. Please check your uploaded documents.",
    category: "GENERAL",
  });

  return data;
}

function intervalsOverlap(startA, endA, startB, endB) {
  return new Date(startA).getTime() < new Date(endB).getTime() &&
    new Date(endA).getTime() > new Date(startB).getTime();
}

export async function listVehicles() {
  const nowIso = new Date().toISOString();
  const { expiryCutoffStr } = getIstDateContext();

  const [vehiclesRes, logsRes, upcomingRes] = await Promise.all([
    supabase
      .from("vehicles")
      .select(
        "id, code, registration_no, model_name, vehicle_kind, is_dual_control, status, odometer_km, insurance_expiry, puc_expiry, next_service_due, rc_doc_url, insurance_doc_url, puc_doc_url, created_at, updated_at"
      )
      .order("code", { ascending: true }),
    supabase
      .from("vehicle_logs")
      .select("id, vehicle_id, log_kind, amount, is_resolved, occurred_at, description")
      .order("occurred_at", { ascending: false }),
    supabase
      .from("lessons")
      .select("id, vehicle_id, start_time, end_time, status")
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .gte("end_time", nowIso),
  ]);

  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (logsRes.error) throw new AppError(500, logsRes.error.message, "DB_ERROR");
  if (upcomingRes.error) throw new AppError(500, upcomingRes.error.message, "DB_ERROR");

  const logsByVehicle = new Map();
  for (const log of logsRes.data || []) {
    if (!logsByVehicle.has(log.vehicle_id)) logsByVehicle.set(log.vehicle_id, []);
    logsByVehicle.get(log.vehicle_id).push(log);
  }

  const upcomingCountByVehicle = new Map();
  for (const lesson of upcomingRes.data || []) {
    upcomingCountByVehicle.set(
      lesson.vehicle_id,
      (upcomingCountByVehicle.get(lesson.vehicle_id) || 0) + 1
    );
  }

  const vehicles = (vehiclesRes.data || []).map((v) => {
    const vLogs = logsByVehicle.get(v.id) || [];
    const breakdownCount = vLogs.filter((l) => l.log_kind === "BREAKDOWN").length;
    const fuelCost = vLogs
      .filter((l) => l.log_kind === "FUEL")
      .reduce((sum, l) => sum + Number(l.amount || 0), 0);
    const maintenanceCost = vLogs
      .filter((l) => l.log_kind === "SERVICE" || l.log_kind === "REPAIR" || l.log_kind === "BREAKDOWN")
      .reduce((sum, l) => sum + Number(l.amount || 0), 0);

    const docAlerts = [];
    if (v.insurance_expiry <= expiryCutoffStr) docAlerts.push("INSURANCE");
    if (v.puc_expiry <= expiryCutoffStr) docAlerts.push("PUC");
    if (v.next_service_due <= expiryCutoffStr) docAlerts.push("SERVICE");

    return {
      ...v,
      breakdown_count: breakdownCount,
      fuel_cost_inr: Number(fuelCost.toFixed(2)),
      maintenance_cost_inr: Number(maintenanceCost.toFixed(2)),
      total_cost_inr: Number((fuelCost + maintenanceCost).toFixed(2)),
      upcoming_lessons_count: upcomingCountByVehicle.get(v.id) || 0,
      doc_alerts: docAlerts,
      recent_logs: vLogs.slice(0, 3),
    };
  });

  const breakdownLeaderboard = [...vehicles]
    .filter((v) => v.breakdown_count > 0 || v.status === "BREAKDOWN")
    .sort((a, b) => b.breakdown_count - a.breakdown_count || b.maintenance_cost_inr - a.maintenance_cost_inr)
    .slice(0, 5)
    .map((v) => ({
      id: v.id,
      code: v.code,
      model_name: v.model_name,
      status: v.status,
      breakdown_count: v.breakdown_count,
      maintenance_cost_inr: v.maintenance_cost_inr,
    }));

  const summary = {
    total_vehicles: vehicles.length,
    available_count: vehicles.filter((v) => v.status === "AVAILABLE").length,
    maintenance_count: vehicles.filter((v) => v.status === "MAINTENANCE").length,
    breakdown_count: vehicles.filter((v) => v.status === "BREAKDOWN").length,
    doc_alerts_count: vehicles.filter((v) => v.doc_alerts.length > 0).length,
  };

  return { vehicles, breakdown_leaderboard: breakdownLeaderboard, summary };
}

export async function createVehicle(payload) {
  const { data, error } = await supabase
    .from("vehicles")
    .insert({
      code: payload.code.trim().toUpperCase(),
      registration_no: payload.registration_no.trim().toUpperCase(),
      model_name: payload.model_name.trim(),
      vehicle_kind: payload.vehicle_kind,
      is_dual_control: payload.is_dual_control,
      status: payload.status || "AVAILABLE",
      odometer_km: payload.odometer_km ?? 0,
      insurance_expiry: payload.insurance_expiry,
      puc_expiry: payload.puc_expiry,
      next_service_due: payload.next_service_due,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new AppError(409, "Vehicle code or registration number already exists", "CONFLICT");
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }
  return data;
}

export async function updateVehicle(vehicleId, updates) {
  const { data, error } = await supabase
    .from("vehicles")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", vehicleId)
    .select()
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      throw new AppError(409, "Registration number or code already exists", "CONFLICT");
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }
  if (!data) throw new AppError(404, "Vehicle not found", "NOT_FOUND");

  if (updates.status === "BREAKDOWN") {
    wsManager.broadcastEvent(
      "vehicle.breakdown",
      { vehicle_id: data.id, code: data.code, registration_no: data.registration_no },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR"] }
    );
  }

  return data;
}

export async function addVehicleLog(vehicleId, reportedByUserId, payload) {
  const { data: vehicle, error: vErr } = await supabase
    .from("vehicles")
    .select("id, code, registration_no, odometer_km")
    .eq("id", vehicleId)
    .maybeSingle();

  if (vErr) throw new AppError(500, vErr.message, "DB_ERROR");
  if (!vehicle) throw new AppError(404, "Vehicle not found", "NOT_FOUND");

  const isBreakdown = payload.log_kind === "BREAKDOWN";

  const { data: log, error: logErr } = await supabase
    .from("vehicle_logs")
    .insert({
      vehicle_id: vehicleId,
      reported_by_user_id: reportedByUserId,
      log_kind: payload.log_kind,
      amount: payload.amount ?? 0,
      odometer_km: payload.odometer_km ?? null,
      location: payload.location || null,
      description: payload.description.trim(),
      is_resolved: !isBreakdown,
    })
    .select()
    .single();

  if (logErr) throw new AppError(500, logErr.message, "DB_ERROR");

  const vehiclePatch = {};
  if (isBreakdown) vehiclePatch.status = "BREAKDOWN";
  if (typeof payload.odometer_km === "number" && payload.odometer_km > (vehicle.odometer_km || 0)) {
    vehiclePatch.odometer_km = payload.odometer_km;
  }

  if (Object.keys(vehiclePatch).length > 0) {
    vehiclePatch.updated_at = new Date().toISOString();
    await supabase.from("vehicles").update(vehiclePatch).eq("id", vehicleId);
  }

  if (isBreakdown) {
    wsManager.broadcastEvent(
      "vehicle.breakdown",
      {
        vehicle_id: vehicle.id,
        code: vehicle.code,
        registration_no: vehicle.registration_no,
        location: payload.location || null,
      },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR"] }
    );
  }

  return log;
}

export async function reassignBreakdownLessons(vehicleId, replacementVehicleId = null) {
  const nowIso = new Date().toISOString();

  const { data: brokenVehicle, error: bvErr } = await supabase
    .from("vehicles")
    .select("id, code, model_name, vehicle_kind, status")
    .eq("id", vehicleId)
    .maybeSingle();

  if (bvErr) throw new AppError(500, bvErr.message, "DB_ERROR");
  if (!brokenVehicle) throw new AppError(404, "Vehicle not found", "NOT_FOUND");

  const { data: affectedLessons, error: lessonErr } = await supabase
    .from("lessons")
    .select(
      "id, start_time, end_time, status, learner_id, instructor_id, learner:learners(user_id, user:users!learners_user_id_fkey(full_name)), instructor:instructors(user_id, user:users(full_name))"
    )
    .eq("vehicle_id", vehicleId)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .gte("end_time", nowIso)
    .order("start_time", { ascending: true });

  if (lessonErr) throw new AppError(500, lessonErr.message, "DB_ERROR");
  if (!affectedLessons || affectedLessons.length === 0) {
    return {
      broken_vehicle_code: brokenVehicle.code,
      reassigned_count: 0,
      unassigned_count: 0,
      reassigned: [],
      unassigned: [],
    };
  }

  let candidateQuery = supabase
    .from("vehicles")
    .select("id, code, model_name, vehicle_kind, status")
    .eq("vehicle_kind", brokenVehicle.vehicle_kind)
    .eq("status", "AVAILABLE")
    .neq("id", vehicleId)
    .order("code", { ascending: true });

  if (replacementVehicleId) {
    candidateQuery = candidateQuery.eq("id", replacementVehicleId);
  }

  const { data: candidates, error: candErr } = await candidateQuery;
  if (candErr) throw new AppError(500, candErr.message, "DB_ERROR");
  if (!candidates || candidates.length === 0) {
    throw new AppError(
      409,
      replacementVehicleId
        ? "Selected replacement vehicle is unavailable or wrong vehicle type."
        : `No available replacement ${brokenVehicle.vehicle_kind.toLowerCase()} found.`,
      "NO_REPLACEMENT_VEHICLE"
    );
  }

  const candidateIds = candidates.map((c) => c.id);
  const { data: busyLessons, error: busyErr } = await supabase
    .from("lessons")
    .select("id, vehicle_id, start_time, end_time")
    .in("vehicle_id", candidateIds)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .gte("end_time", nowIso);

  if (busyErr) throw new AppError(500, busyErr.message, "DB_ERROR");

  // Local schedule map updated after each swap so we don't double-book within the same batch
  const scheduleByVehicle = new Map();
  for (const cid of candidateIds) scheduleByVehicle.set(cid, []);
  for (const b of busyLessons || []) {
    scheduleByVehicle.get(b.vehicle_id)?.push({ start_time: b.start_time, end_time: b.end_time });
  }

  const reassigned = [];
  const unassigned = [];
  const notificationsToInsert = [];
  const targetUserIds = new Set();

  for (const lesson of affectedLessons) {
    const freeVehicle = candidates.find((cand) => {
      const slots = scheduleByVehicle.get(cand.id) || [];
      return !slots.some((slot) =>
        intervalsOverlap(lesson.start_time, lesson.end_time, slot.start_time, slot.end_time)
      );
    });

    if (!freeVehicle) {
      unassigned.push({
        lesson_id: lesson.id,
        start_time: lesson.start_time,
        end_time: lesson.end_time,
        learner_name: lesson.learner?.user?.full_name || "Learner",
        reason: "No conflict-free vehicle available for this slot",
      });
      continue;
    }

    const { error: updErr } = await supabase
      .from("lessons")
      .update({ vehicle_id: freeVehicle.id, updated_at: new Date().toISOString() })
      .eq("id", lesson.id);

    if (updErr) {
      unassigned.push({
        lesson_id: lesson.id,
        start_time: lesson.start_time,
        end_time: lesson.end_time,
        learner_name: lesson.learner?.user?.full_name || "Learner",
        reason:
          updErr.code === "23P01"
            ? "Database prevented overlapping vehicle assignment"
            : updErr.message,
      });
      continue;
    }

    scheduleByVehicle.get(freeVehicle.id)?.push({
      start_time: lesson.start_time,
      end_time: lesson.end_time,
    });

    reassigned.push({
      lesson_id: lesson.id,
      start_time: lesson.start_time,
      end_time: lesson.end_time,
      learner_name: lesson.learner?.user?.full_name || "Learner",
      instructor_name: lesson.instructor?.user?.full_name || "Instructor",
      from_vehicle_code: brokenVehicle.code,
      to_vehicle_code: freeVehicle.code,
    });

    if (lesson.learner?.user_id) {
      targetUserIds.add(lesson.learner.user_id);
      notificationsToInsert.push({
        user_id: lesson.learner.user_id,
        title: `Vehicle Changed: ${brokenVehicle.code} → ${freeVehicle.code}`,
        message: `Due to a breakdown, your lesson has been moved to ${freeVehicle.code} (${freeVehicle.model_name}).`,
        category: "BREAKDOWN",
      });
    }
    if (lesson.instructor?.user_id) {
      targetUserIds.add(lesson.instructor.user_id);
      notificationsToInsert.push({
        user_id: lesson.instructor.user_id,
        title: `Vehicle Reassigned: ${freeVehicle.code}`,
        message: `Your upcoming lesson was moved from ${brokenVehicle.code} to ${freeVehicle.code}.`,
        category: "BREAKDOWN",
      });
    }
  }

  if (notificationsToInsert.length > 0) {
    await supabase.from("notifications").insert(notificationsToInsert);
  }

  if (reassigned.length > 0) {
    wsManager.broadcastEvent(
      "vehicle.reassigned",
      {
        broken_vehicle_id: brokenVehicle.id,
        broken_vehicle_code: brokenVehicle.code,
        reassigned_count: reassigned.length,
      },
      {
        targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR"],
        targetUserIds: Array.from(targetUserIds),
      }
    );
  }

  return {
    broken_vehicle_code: brokenVehicle.code,
    reassigned_count: reassigned.length,
    unassigned_count: unassigned.length,
    reassigned,
    unassigned,
  };
}

export async function traceTrafficFine(payload) {
  const incidentIso = new Date(payload.incident_time).toISOString();

  const { data: vehicle, error: vErr } = await supabase
    .from("vehicles")
    .select("id, code, registration_no, model_name")
    .eq("id", payload.vehicle_id)
    .maybeSingle();

  if (vErr) throw new AppError(500, vErr.message, "DB_ERROR");
  if (!vehicle) throw new AppError(404, "Vehicle not found", "NOT_FOUND");

  const { data: lesson, error: lErr } = await supabase
    .from("lessons")
    .select(
      "id, lesson_kind, status, start_time, end_time, learner:learners(id, user:users!learners_user_id_fkey(full_name, phone)), instructor:instructors(id, user:users(full_name, phone))"
    )
    .eq("vehicle_id", payload.vehicle_id)
    .not("status", "in", "(CANCELLED,LATE_CANCELLED)")
    .lte("start_time", incidentIso)
    .gte("end_time", incidentIso)
    .order("start_time", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lErr) throw new AppError(500, lErr.message, "DB_ERROR");

  let savedFine = null;
  if (payload.save_fine) {
    const { data: fineRow, error: fErr } = await supabase
      .from("traffic_fines")
      .insert({
        vehicle_id: payload.vehicle_id,
        challan_no: payload.challan_no.trim().toUpperCase(),
        incident_time: incidentIso,
        location: payload.location || null,
        violation_type: payload.violation_type.trim(),
        amount: payload.amount,
        traced_lesson_id: lesson?.id || null,
        traced_instructor_id: lesson?.instructor?.id || null,
      })
      .select()
      .single();

    if (fErr) {
      if (fErr.code === "23505") {
        throw new AppError(409, "Challan number already recorded", "CONFLICT");
      }
      throw new AppError(500, fErr.message, "DB_ERROR");
    }
    savedFine = fineRow;
  }

  return {
    matched: Boolean(lesson),
    vehicle,
    incident_time: incidentIso,
    lesson: lesson
      ? {
          id: lesson.id,
          lesson_kind: lesson.lesson_kind,
          status: lesson.status,
          start_time: lesson.start_time,
          end_time: lesson.end_time,
          instructor_name: lesson.instructor?.user?.full_name || "Unknown instructor",
          instructor_phone: lesson.instructor?.user?.phone || null,
          learner_name: lesson.learner?.user?.full_name || "Unknown learner",
          learner_phone: lesson.learner?.user?.phone || null,
        }
      : null,
    saved_fine: savedFine,
  };
}

function assertWithinOperatingHoursIst(startIso, endIso) {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new AppError(400, "Lesson end time must be after start time", "INVALID_TIME_RANGE");
  }

  const startIst = new Date(startMs + IST_OFFSET_MS);
  const endIst = new Date(endMs + IST_OFFSET_MS);
  const sameDay =
    startIst.getUTCFullYear() === endIst.getUTCFullYear() &&
    startIst.getUTCMonth() === endIst.getUTCMonth() &&
    startIst.getUTCDate() === endIst.getUTCDate();

  const startMins = startIst.getUTCHours() * 60 + startIst.getUTCMinutes();
  const endMins = endIst.getUTCHours() * 60 + endIst.getUTCMinutes();

  if (!sameDay || startMins < 6 * 60 || endMins > 20 * 60) {
    throw new AppError(
      400,
      "Lessons must stay within operating hours (06:00–20:00 IST) on a single day",
      "OUTSIDE_OPERATING_HOURS"
    );
  }

  return Math.round((endMs - startMs) / (60 * 1000));
}

async function assertInstructorAndVehicleCompatible(instructorId, vehicleId) {
  const [instRes, vehRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, user_id, shift, can_teach_car, can_teach_scooter, is_on_leave, user:users(full_name)")
      .eq("id", instructorId)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select("id, code, model_name, vehicle_kind, status")
      .eq("id", vehicleId)
      .maybeSingle(),
  ]);

  if (instRes.error) throw new AppError(500, instRes.error.message, "DB_ERROR");
  if (vehRes.error) throw new AppError(500, vehRes.error.message, "DB_ERROR");
  if (!instRes.data) throw new AppError(404, "Instructor not found", "NOT_FOUND");
  if (!vehRes.data) throw new AppError(404, "Vehicle not found", "NOT_FOUND");

  if (instRes.data.is_on_leave) {
    throw new AppError(
      409,
      `${instRes.data.user?.full_name || "Instructor"} is marked ON LEAVE.`,
      "INSTRUCTOR_ON_LEAVE"
    );
  }

  if (vehRes.data.status === "MAINTENANCE" || vehRes.data.status === "BREAKDOWN") {
    throw new AppError(
      409,
      `${vehRes.data.code} is currently in ${vehRes.data.status} and cannot be assigned.`,
      "VEHICLE_UNAVAILABLE"
    );
  }

  if (vehRes.data.vehicle_kind === "CAR" && !instRes.data.can_teach_car) {
    throw new AppError(409, "Selected instructor is not assigned to teach cars.", "INCOMPATIBLE_SKILL");
  }
  if (vehRes.data.vehicle_kind === "SCOOTER" && !instRes.data.can_teach_scooter) {
    throw new AppError(409, "Selected instructor is not assigned to teach scooters.", "INCOMPATIBLE_SKILL");
  }

  return { instructor: instRes.data, vehicle: vehRes.data };
}

export async function getAdminTimetable({
  start = null,
  end = null,
  instructorId = null,
  vehicleId = null,
  status = null,
} = {}) {
  let lessonsQuery = supabase
    .from("lessons")
    .select(
      "id, enrollment_id, learner_id, instructor_id, vehicle_id, lesson_kind, status, start_time, end_time, duration_mins, pickup_required, learner:learners(id, user:users!learners_user_id_fkey(full_name, phone)), instructor:instructors(id, user:users(full_name)), vehicle:vehicles(id, code, model_name, vehicle_kind, status)"
    )
    .order("start_time", { ascending: true });

  if (start) lessonsQuery = lessonsQuery.gte("end_time", new Date(start).toISOString());
  if (end) lessonsQuery = lessonsQuery.lte("start_time", new Date(end).toISOString());
  if (instructorId) lessonsQuery = lessonsQuery.eq("instructor_id", instructorId);
  if (vehicleId) lessonsQuery = lessonsQuery.eq("vehicle_id", vehicleId);
  if (status) lessonsQuery = lessonsQuery.eq("status", status);

  const [lessonsRes, instructorsRes, vehiclesRes, learnersRes] = await Promise.all([
    lessonsQuery,
    supabase
      .from("instructors")
      .select("id, shift, can_teach_car, can_teach_scooter, is_on_leave, leave_note, user:users(full_name, phone, is_active)")
      .eq("staff_kind", "INSTRUCTOR")
      .order("shift", { ascending: true }),
    supabase
      .from("vehicles")
      .select("id, code, model_name, vehicle_kind, status")
      .order("code", { ascending: true }),
    supabase
      .from("learners")
      .select("id, user:users!learners_user_id_fkey(full_name, phone)")
      .order("created_at", { ascending: false }),
  ]);

  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");
  if (instructorsRes.error) throw new AppError(500, instructorsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");

  const lessons = (lessonsRes.data || []).map((l) => ({
    id: l.id,
    enrollment_id: l.enrollment_id,
    learner_id: l.learner_id,
    learner_name: l.learner?.user?.full_name || "Learner",
    instructor_id: l.instructor_id,
    instructor_name: l.instructor?.user?.full_name || "Instructor",
    vehicle_id: l.vehicle_id,
    vehicle_code: l.vehicle?.code || "Vehicle",
    vehicle_kind: l.vehicle?.vehicle_kind || "CAR",
    lesson_kind: l.lesson_kind,
    status: l.status,
    start_time: l.start_time,
    end_time: l.end_time,
    duration_mins: l.duration_mins,
    pickup_required: l.pickup_required,
  }));

  const instructors = (instructorsRes.data || [])
    .filter((i) => i.user?.is_active !== false)
    .map((i) => ({
    id: i.id,
    full_name: i.user?.full_name || "Instructor",
    phone: i.user?.phone || null,
    shift: i.shift,
    can_teach_car: i.can_teach_car,
    can_teach_scooter: i.can_teach_scooter,
    is_on_leave: i.is_on_leave,
    leave_note: i.leave_note,
  }));

  const learners = (learnersRes.data || []).map((l) => ({
    id: l.id,
    full_name: l.user?.full_name || "Learner",
    phone: l.user?.phone || null,
  }));

  return {
    lessons,
    instructors,
    vehicles: vehiclesRes.data || [],
    learners,
  };
}

export async function createAdminLesson(payload) {
  const startIso = new Date(payload.start_time).toISOString();
  const endIso = new Date(payload.end_time).toISOString();
  const durationMins = assertWithinOperatingHoursIst(startIso, endIso);

  const { data: learner, error: lrErr } = await supabase
    .from("learners")
    .select("id, user_id")
    .eq("id", payload.learner_id)
    .maybeSingle();

  if (lrErr) throw new AppError(500, lrErr.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner not found", "NOT_FOUND");

  await assertInstructorAndVehicleCompatible(payload.instructor_id, payload.vehicle_id);

  const { data: lesson, error } = await supabase
    .from("lessons")
    .insert({
      learner_id: payload.learner_id,
      instructor_id: payload.instructor_id,
      vehicle_id: payload.vehicle_id,
      lesson_kind: payload.lesson_kind || "REGULAR",
      status: "SCHEDULED",
      start_time: startIso,
      end_time: endIso,
      duration_mins: durationMins,
      pickup_required: payload.pickup_required ?? false,
      pickup_address: payload.pickup_address || null,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23P01") {
      throw new AppError(
        409,
        "Scheduling conflict: instructor or vehicle is already booked for this time slot.",
        "SLOT_CONFLICT"
      );
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }

  wsManager.broadcastEvent("lesson.booked", { lesson_id: lesson.id });
  return lesson;
}

export async function reassignAdminLesson(lessonId, payload) {
  const { data: existing, error: exErr } = await supabase
    .from("lessons")
    .select("id, instructor_id, vehicle_id, start_time, end_time, status")
    .eq("id", lessonId)
    .maybeSingle();

  if (exErr) throw new AppError(500, exErr.message, "DB_ERROR");
  if (!existing) throw new AppError(404, "Lesson not found", "NOT_FOUND");

  const nextInstructorId = payload.instructor_id || existing.instructor_id;
  const nextVehicleId = payload.vehicle_id || existing.vehicle_id;
  const nextStartIso = payload.start_time
    ? new Date(payload.start_time).toISOString()
    : existing.start_time;
  const nextEndIso = payload.end_time
    ? new Date(payload.end_time).toISOString()
    : existing.end_time;
  const nextStatus = payload.status || existing.status;

  const durationMins = assertWithinOperatingHoursIst(nextStartIso, nextEndIso);

  if (nextStatus === "SCHEDULED" || nextStatus === "IN_PROGRESS") {
    await assertInstructorAndVehicleCompatible(nextInstructorId, nextVehicleId);
  }

  const { data: updated, error } = await supabase
    .from("lessons")
    .update({
      instructor_id: nextInstructorId,
      vehicle_id: nextVehicleId,
      start_time: nextStartIso,
      end_time: nextEndIso,
      duration_mins: durationMins,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", lessonId)
    .select()
    .single();

  if (error) {
    if (error.code === "23P01") {
      throw new AppError(
        409,
        "Scheduling conflict: instructor or vehicle is already booked for this time slot.",
        "SLOT_CONFLICT"
      );
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }

  wsManager.broadcastEvent("lesson.rescheduled", { lesson_id: updated.id });
  return updated;
}

export async function toggleInstructorLeave(instructorId, { isOnLeave, leaveNote = null }) {
  const { data, error } = await supabase
    .from("instructors")
    .update({
      is_on_leave: isOnLeave,
      leave_note: isOnLeave ? leaveNote || null : null,
    })
    .eq("id", instructorId)
    .select("id, is_on_leave, leave_note")
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Instructor not found", "NOT_FOUND");
  return data;
}

export async function listEnquiries({ status = "all", source = "all", search = "" } = {}) {
  let query = supabase
    .from("enquiries")
    .select(
      "id, full_name, phone, email, source, vehicle_kind, has_existing_ll, preferred_time_slot, needs_pickup, prefers_female_instructor, wants_trial_first, status, follow_up_date, notes, assigned_staff_id, converted_learner_id, created_at, updated_at, course:courses(id, name, code), assigned_staff:users(id, full_name)"
    )
    .order("created_at", { ascending: false });

  if (status && status !== "all") query = query.eq("status", status);
  if (source && source !== "all") query = query.eq("source", source);

  const [enqRes, allCountsRes, staffRes] = await Promise.all([
    query,
    supabase.from("enquiries").select("status"),
    supabase
      .from("users")
      .select("id, full_name, role")
      .in("role", ["ADMIN", "STAFF"])
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  if (enqRes.error) throw new AppError(500, enqRes.error.message, "DB_ERROR");
  if (allCountsRes.error) throw new AppError(500, allCountsRes.error.message, "DB_ERROR");
  if (staffRes.error) throw new AppError(500, staffRes.error.message, "DB_ERROR");

  const term = search.trim().toLowerCase();
  const enquiries = (enqRes.data || [])
    .map((e) => ({
      id: e.id,
      full_name: e.full_name,
      phone: e.phone,
      email: e.email,
      source: e.source,
      course_name: e.course?.name || "Undecided",
      vehicle_kind: e.vehicle_kind,
      preferred_time_slot: e.preferred_time_slot,
      needs_pickup: e.needs_pickup,
      prefers_female_instructor: e.prefers_female_instructor,
      wants_trial_first: e.wants_trial_first,
      status: e.status,
      follow_up_date: e.follow_up_date,
      notes: e.notes,
      assigned_staff_id: e.assigned_staff_id,
      assigned_staff_name: e.assigned_staff?.full_name || null,
      converted_learner_id: e.converted_learner_id,
      created_at: e.created_at,
    }))
    .filter((e) => {
      if (!term) return true;
      return (
        e.full_name.toLowerCase().includes(term) ||
        e.phone.toLowerCase().includes(term) ||
        (e.email || "").toLowerCase().includes(term)
      );
    });

  const allStatuses = allCountsRes.data || [];
  const total = allStatuses.length;
  const convertedCount = allStatuses.filter((r) => r.status === "CONVERTED").length;
  const trialsCount = allStatuses.filter(
    (r) => r.status === "TRIAL_BOOKED" || r.status === "TRIAL_DONE"
  ).length;
  const followUpCount = allStatuses.filter((r) => r.status === "FOLLOW_UP").length;
  const newCount = allStatuses.filter((r) => r.status === "NEW").length;

  return {
    enquiries,
    staff_options: staffRes.data || [],
    summary: {
      total,
      new_count: newCount,
      trials_count: trialsCount,
      follow_up_count: followUpCount,
      converted_count: convertedCount,
      conversion_rate_pct: total === 0 ? 0 : Number(((convertedCount / total) * 100).toFixed(1)),
    },
  };
}

export async function updateEnquiry(enquiryId, updates) {
  const { data, error } = await supabase
    .from("enquiries")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", enquiryId)
    .select()
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Enquiry not found", "NOT_FOUND");
  return data;
}

function getExpiryTier(daysToExpiry, stage) {
  if (stage === "DL_PASSED" || daysToExpiry === null) return "OK";
  if (daysToExpiry <= 0) return "EXPIRED";
  if (daysToExpiry <= 7) return "7_DAYS";
  if (daysToExpiry <= 14) return "14_DAYS";
  if (daysToExpiry <= 30) return "30_DAYS";
  return "OK";
}

export async function listLicences({ stage = "all", search = "" } = {}) {
  const { todayUtcMidnightMs } = getIstDateContext();

  let query = supabase
    .from("licence_applications")
    .select(
      `id, learner_id, enrollment_id, stage, rto_office, ll_application_no, ll_number,
       ll_issue_date, dl_eligible_date, ll_expiry_date, dl_test_date, test_vehicle_id,
       dl_number, attempt_count, next_course_offered, notes, updated_at,
       learner:learners(id, user_id, primary_vehicle_id, user:users!learners_user_id_fkey(full_name, phone), primary_vehicle:vehicles(id, code, model_name)),
       test_vehicle:vehicles(id, code, model_name)`
    )
    .order("ll_expiry_date", { ascending: true, nullsFirst: false });

  if (stage && stage !== "all") query = query.eq("stage", stage);

  const [licRes, allStagesRes, vehiclesRes] = await Promise.all([
    query,
    supabase.from("licence_applications").select("stage, ll_expiry_date"),
    supabase.from("vehicles").select("id, code, model_name, vehicle_kind, status").order("code"),
  ]);

  if (licRes.error) throw new AppError(500, licRes.error.message, "DB_ERROR");
  if (allStagesRes.error) throw new AppError(500, allStagesRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");

  const term = search.trim().toLowerCase();

  const licences = (licRes.data || [])
    .map((row) => {
      const daysToExpiry = row.ll_expiry_date
        ? Math.ceil((Date.parse(`${row.ll_expiry_date}T00:00:00Z`) - todayUtcMidnightMs) / MS_PER_DAY)
        : null;
      const isDlEligible = row.dl_eligible_date
        ? Date.parse(`${row.dl_eligible_date}T00:00:00Z`) <= todayUtcMidnightMs
        : false;

      return {
        id: row.id,
        learner_id: row.learner_id,
        learner_name: row.learner?.user?.full_name || "Unknown learner",
        learner_phone: row.learner?.user?.phone || null,
        primary_vehicle_id: row.learner?.primary_vehicle_id || null,
        primary_vehicle_code: row.learner?.primary_vehicle?.code || null,
        test_vehicle_id: row.test_vehicle_id,
        test_vehicle_code: row.test_vehicle?.code || null,
        stage: row.stage,
        rto_office: row.rto_office,
        ll_application_no: row.ll_application_no,
        ll_number: row.ll_number,
        ll_issue_date: row.ll_issue_date,
        dl_eligible_date: row.dl_eligible_date,
        ll_expiry_date: row.ll_expiry_date,
        dl_test_date: row.dl_test_date,
        dl_number: row.dl_number,
        attempt_count: row.attempt_count,
        notes: row.notes,
        days_to_expiry: daysToExpiry,
        expiry_tier: getExpiryTier(daysToExpiry, row.stage),
        is_dl_eligible: isDlEligible,
        updated_at: row.updated_at,
      };
    })
    .filter((row) => {
      if (!term) return true;
      return (
        row.learner_name.toLowerCase().includes(term) ||
        (row.learner_phone || "").toLowerCase().includes(term) ||
        (row.ll_number || "").toLowerCase().includes(term)
      );
    });

  const allRows = allStagesRes.data || [];
  let expiring30Count = 0;
  for (const r of allRows) {
    if (r.stage !== "DL_PASSED" && r.ll_expiry_date) {
      const days = Math.ceil(
        (Date.parse(`${r.ll_expiry_date}T00:00:00Z`) - todayUtcMidnightMs) / MS_PER_DAY
      );
      if (days <= 30) expiring30Count += 1;
    }
  }

  return {
    licences,
    vehicles: vehiclesRes.data || [],
    summary: {
      total: allRows.length,
      expiring_30d_count: expiring30Count,
      dl_ready_or_booked_count: allRows.filter(
        (r) => r.stage === "DL_ELIGIBLE" || r.stage === "DL_TEST_BOOKED"
      ).length,
      dl_passed_count: allRows.filter((r) => r.stage === "DL_PASSED").length,
    },
  };
}

export async function listExpiringLicences() {
  const result = await listLicences({ stage: "all" });
  const expiring = result.licences.filter(
    (l) => l.stage !== "DL_PASSED" && l.days_to_expiry !== null && l.days_to_expiry <= 30
  );
  return {
    within_7_days: expiring.filter((l) => l.days_to_expiry <= 7),
    within_14_days: expiring.filter((l) => l.days_to_expiry > 7 && l.days_to_expiry <= 14),
    within_30_days: expiring.filter((l) => l.days_to_expiry > 14 && l.days_to_expiry <= 30),
    total_expiring: expiring.length,
  };
}

export async function updateLicenceApplication(licenceId, payload) {
  const { data: existing, error: exErr } = await supabase
    .from("licence_applications")
    .select(
      "id, learner_id, stage, ll_issue_date, dl_eligible_date, ll_expiry_date, dl_test_date, attempt_count, learner:learners(user_id, primary_vehicle_id)"
    )
    .eq("id", licenceId)
    .maybeSingle();

  if (exErr) throw new AppError(500, exErr.message, "DB_ERROR");
  if (!existing) throw new AppError(404, "Licence application not found", "NOT_FOUND");

  const nextPatch = { updated_at: new Date().toISOString() };
  if (payload.stage !== undefined) nextPatch.stage = payload.stage;
  if (payload.ll_application_no !== undefined) nextPatch.ll_application_no = payload.ll_application_no;
  if (payload.ll_number !== undefined) nextPatch.ll_number = payload.ll_number;
  if (payload.dl_number !== undefined) nextPatch.dl_number = payload.dl_number;
  if (payload.notes !== undefined) nextPatch.notes = payload.notes;
  if (payload.test_vehicle_id !== undefined) {
    nextPatch.test_vehicle_id = payload.test_vehicle_id;
  } else if (payload.stage === "DL_TEST_BOOKED" && existing.learner?.primary_vehicle_id) {
    // Auto-reserve the learner's most-practised vehicle for RTO test day
    nextPatch.test_vehicle_id = existing.learner.primary_vehicle_id;
  }

  let effectiveEligibleDate = existing.dl_eligible_date;
  if (payload.ll_issue_date !== undefined) {
    nextPatch.ll_issue_date = payload.ll_issue_date;
    if (payload.ll_issue_date) {
      const computed = computeLicenceDates(payload.ll_issue_date);
      nextPatch.dl_eligible_date = computed.dl_eligible_date;
      nextPatch.ll_expiry_date = computed.ll_expiry_date;
      effectiveEligibleDate = computed.dl_eligible_date;
    } else {
      nextPatch.dl_eligible_date = null;
      nextPatch.ll_expiry_date = null;
      effectiveEligibleDate = null;
    }
  }

  if (payload.dl_test_date !== undefined) {
    nextPatch.dl_test_date = payload.dl_test_date
      ? new Date(payload.dl_test_date).toISOString()
      : null;
  }

  const nextStage = payload.stage ?? existing.stage;
  const effectiveTestDate = nextPatch.dl_test_date !== undefined ? nextPatch.dl_test_date : existing.dl_test_date;

  // 30-day RTO wait rule check
  if (nextStage === "DL_TEST_BOOKED" || payload.dl_test_date) {
    if (!effectiveEligibleDate) {
      throw new AppError(
        409,
        "Cannot book DL test before Learner's Licence issue date is recorded.",
        "DL_NOT_ELIGIBLE_YET"
      );
    }
    if (effectiveTestDate) {
      const testDateStr = new Date(effectiveTestDate).toISOString().slice(0, 10);
      if (testDateStr < effectiveEligibleDate) {
        throw new AppError(
          409,
          `RTO 30-day wait rule: DL test cannot be booked before ${effectiveEligibleDate}.`,
          "DL_NOT_ELIGIBLE_YET"
        );
      }
    }
  }

  if (
    (payload.stage === "DL_PASSED" || payload.stage === "DL_FAILED") &&
    existing.stage !== payload.stage
  ) {
    nextPatch.attempt_count = (existing.attempt_count || 0) + 1;
  }

  const { data: updated, error: updErr } = await supabase
    .from("licence_applications")
    .update(nextPatch)
    .eq("id", licenceId)
    .select()
    .single();

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");

  if (existing.learner?.user_id && payload.stage && payload.stage !== existing.stage) {
    let message = `Your RTO licence stage is now ${payload.stage.replaceAll("_", " ")}.`;
    if (payload.stage === "DL_PASSED") {
      message = "Congratulations on passing your Driving Licence test! Please share a quick review.";
    } else if (payload.stage === "DL_FAILED") {
      message = "Don't worry! Book extra practice lessons and schedule your retest when ready.";
    }
    await supabase.from("notifications").insert({
      user_id: existing.learner.user_id,
      title: `RTO Update: ${payload.stage.replaceAll("_", " ")}`,
      message,
      category: "LICENCE",
    });
  }

  wsManager.broadcastEvent("licence.updated", {
    licence_id: updated.id,
    stage: updated.stage,
  });

  return updated;
}

export async function listInvoices({ status = "all", search = "" } = {}) {
  let query = supabase
    .from("invoices")
    .select(
      `id, invoice_number, learner_id, enrollment_id, school_fee, cgst_amount, sgst_amount,
       govt_rto_fee, total_amount, amount_paid, balance_due, status, due_date, created_at,
       learner:learners(id, user:users!learners_user_id_fkey(full_name, phone)),
       payments(id, amount, method, reference_no, paid_at)`
    )
    .order("created_at", { ascending: false });

  if (status && status !== "all") query = query.eq("status", status);

  const [invRes, allInvRes, learnersRes] = await Promise.all([
    query,
    supabase
      .from("invoices")
      .select("cgst_amount, sgst_amount, total_amount, amount_paid, balance_due"),
    supabase
      .from("learners")
      .select("id, user:users!learners_user_id_fkey(full_name, phone), enrollments(id, status, course:courses(name, school_fee, govt_rto_fee))")
      .order("created_at", { ascending: false }),
  ]);

  if (invRes.error) throw new AppError(500, invRes.error.message, "DB_ERROR");
  if (allInvRes.error) throw new AppError(500, allInvRes.error.message, "DB_ERROR");
  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");

  const term = search.trim().toLowerCase();
  const invoices = (invRes.data || [])
    .map((inv) => ({
      id: inv.id,
      invoice_number: inv.invoice_number,
      learner_id: inv.learner_id,
      learner_name: inv.learner?.user?.full_name || "Unknown learner",
      learner_phone: inv.learner?.user?.phone || null,
      school_fee: Number(inv.school_fee || 0),
      cgst_amount: Number(inv.cgst_amount || 0),
      sgst_amount: Number(inv.sgst_amount || 0),
      govt_rto_fee: Number(inv.govt_rto_fee || 0),
      total_amount: Number(inv.total_amount || 0),
      amount_paid: Number(inv.amount_paid || 0),
      balance_due: Number(inv.balance_due || 0),
      status: inv.status,
      due_date: inv.due_date,
      created_at: inv.created_at,
      payments: (inv.payments || []).sort(
        (a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime()
      ),
    }))
    .filter((inv) => {
      if (!term) return true;
      return (
        inv.invoice_number.toLowerCase().includes(term) ||
        inv.learner_name.toLowerCase().includes(term) ||
        (inv.learner_phone || "").toLowerCase().includes(term)
      );
    });

  const allInv = allInvRes.data || [];
  const totalBilled = allInv.reduce((s, r) => s + Number(r.total_amount || 0), 0);
  const totalCollected = allInv.reduce((s, r) => s + Number(r.amount_paid || 0), 0);
  const totalDues = allInv.reduce((s, r) => s + Number(r.balance_due || 0), 0);
  const totalGst = allInv.reduce(
    (s, r) => s + Number(r.cgst_amount || 0) + Number(r.sgst_amount || 0),
    0
  );

  const learners = (learnersRes.data || []).map((l) => {
    const activeEnr =
      (l.enrollments || []).find((e) => e.status === "ACTIVE") ||
      (l.enrollments || [])[0] ||
      null;
    return {
      id: l.id,
      full_name: l.user?.full_name || "Learner",
      phone: l.user?.phone || null,
      active_enrollment_id: activeEnr?.id || null,
      default_school_fee: Number(activeEnr?.course?.school_fee || 0),
      default_govt_rto_fee: Number(activeEnr?.course?.govt_rto_fee || 0),
    };
  });

  return {
    invoices,
    learners,
    summary: {
      total_billed_inr: Number(totalBilled.toFixed(2)),
      total_collected_inr: Number(totalCollected.toFixed(2)),
      total_dues_inr: Number(totalDues.toFixed(2)),
      total_gst_inr: Number(totalGst.toFixed(2)),
    },
  };
}

export async function listDueInvoices() {
  const { invoices, summary } = await listInvoices({ status: "all" });
  const due = invoices
    .filter((i) => i.status === "UNPAID" || i.status === "PARTIAL")
    .sort((a, b) => b.balance_due - a.balance_due);
  return { dues: due, total_dues_inr: summary.total_dues_inr, count: due.length };
}

export async function createInvoice(payload) {
  const { data: learner, error: lrErr } = await supabase
    .from("learners")
    .select("id, user_id")
    .eq("id", payload.learner_id)
    .maybeSingle();

  if (lrErr) throw new AppError(500, lrErr.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner not found", "NOT_FOUND");

  const gst = calculateGstInvoice(payload.school_fee, payload.govt_rto_fee ?? 0);
  const year = new Date().getUTCFullYear();
  const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true });
  const nextSeq = String((count || 0) + 1).padStart(4, "0");
  const invoiceNumber = `FG-${year}-${nextSeq}`;

  let result = await supabase
    .from("invoices")
    .insert({
      invoice_number: invoiceNumber,
      learner_id: payload.learner_id,
      enrollment_id: payload.enrollment_id || null,
      school_fee: gst.school_fee,
      cgst_amount: gst.cgst_amount,
      sgst_amount: gst.sgst_amount,
      govt_rto_fee: gst.govt_rto_fee,
      total_amount: gst.total_amount,
      amount_paid: 0,
      balance_due: gst.total_amount,
      status: gst.total_amount === 0 ? "PAID" : "UNPAID",
      due_date: payload.due_date || null,
    })
    .select()
    .single();

  if (result.error?.code === "23505") {
    const fallbackNum = `FG-${year}-${String(Date.now()).slice(-6)}`;
    result = await supabase
      .from("invoices")
      .insert({
        invoice_number: fallbackNum,
        learner_id: payload.learner_id,
        enrollment_id: payload.enrollment_id || null,
        school_fee: gst.school_fee,
        cgst_amount: gst.cgst_amount,
        sgst_amount: gst.sgst_amount,
        govt_rto_fee: gst.govt_rto_fee,
        total_amount: gst.total_amount,
        amount_paid: 0,
        balance_due: gst.total_amount,
        status: gst.total_amount === 0 ? "PAID" : "UNPAID",
        due_date: payload.due_date || null,
      })
      .select()
      .single();
  }

  if (result.error) throw new AppError(500, result.error.message, "DB_ERROR");
  return result.data;
}

export async function recordInvoicePayment(invoiceId, receivedByUserId, payload) {
  const { data: invoice, error: invErr } = await supabase
    .from("invoices")
    .select(
      "id, invoice_number, total_amount, amount_paid, balance_due, status, learner:learners(user_id, parent_user_id)"
    )
    .eq("id", invoiceId)
    .maybeSingle();

  if (invErr) throw new AppError(500, invErr.message, "DB_ERROR");
  if (!invoice) throw new AppError(404, "Invoice not found", "NOT_FOUND");
  if (invoice.status === "PAID" || Number(invoice.balance_due) <= 0) {
    throw new AppError(409, "Invoice is already fully paid", "ALREADY_PAID");
  }

  const amount = Number(payload.amount);
  const currentBalance = Number(invoice.balance_due);
  if (amount > currentBalance + 0.01) {
    throw new AppError(
      400,
      `Payment exceeds remaining balance due (₹${currentBalance.toFixed(2)})`,
      "OVERPAYMENT"
    );
  }

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      invoice_id: invoiceId,
      amount: Number(amount.toFixed(2)),
      method: payload.method,
      reference_no: payload.reference_no?.trim() || null,
      received_by_user_id: receivedByUserId,
    })
    .select()
    .single();

  if (payErr) throw new AppError(500, payErr.message, "DB_ERROR");

  const nextPaid = Number((Number(invoice.amount_paid) + amount).toFixed(2));
  const rawBalance = Number(invoice.total_amount) - nextPaid;
  const nextBalance = rawBalance <= 0.01 ? 0 : Number(rawBalance.toFixed(2));
  const nextStatus = nextBalance === 0 ? "PAID" : "PARTIAL";

  const { data: updatedInvoice, error: updErr } = await supabase
    .from("invoices")
    .update({
      amount_paid: nextPaid,
      balance_due: nextBalance,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoiceId)
    .select()
    .single();

  if (updErr) {
    // Roll back the payment row so revenue and invoice totals can never diverge.
    await supabase.from("payments").delete().eq("id", payment.id);
    throw new AppError(500, updErr.message, "DB_ERROR");
  }

  const audience = [invoice.learner?.user_id, invoice.learner?.parent_user_id].filter(Boolean);
  if (audience.length > 0) {
    await supabase.from("notifications").insert(
      audience.map((user_id) => ({
        user_id,
        title: `Payment Received (${invoice.invoice_number})`,
        message: `Received ₹${amount.toFixed(2)} via ${payload.method}. Remaining balance: ₹${nextBalance.toFixed(2)}.`,
        category: "PAYMENT",
      }))
    );
  }

  wsManager.broadcastEvent(
    "payment.recorded",
    {
      invoice_id: invoiceId,
      invoice_number: invoice.invoice_number,
      amount,
      amount_paid: nextPaid,
      balance_due: nextBalance,
      status: nextStatus,
    },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: audience }
  );

  return { payment, invoice: updatedInvoice };
}

function getCurrentIstMonth() {
  const ist = new Date(Date.now() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function getIstMonthRangeUtc(monthStr) {
  const [yStr, mStr] = monthStr.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const startUtcMs = Date.UTC(year, monthIdx, 1) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(year, monthIdx + 1, 1) - IST_OFFSET_MS;
  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

export async function listPayroll(month = getCurrentIstMonth()) {
  const { data, error } = await supabase
    .from("instructor_payroll")
    .select(
      "id, instructor_id, period_month, total_lessons, total_hours, hourly_rate, gross_pay, deductions, net_pay, status, paid_at, created_at, instructor:instructors(id, shift, user:users(full_name, phone))"
    )
    .eq("period_month", month)
    .order("created_at", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const records = (data || []).map((r) => ({
    id: r.id,
    instructor_id: r.instructor_id,
    instructor_name: r.instructor?.user?.full_name || "Instructor",
    instructor_phone: r.instructor?.user?.phone || null,
    shift: r.instructor?.shift || null,
    period_month: r.period_month,
    total_lessons: r.total_lessons,
    total_hours: Number(r.total_hours || 0),
    hourly_rate: Number(r.hourly_rate || 0),
    gross_pay: Number(r.gross_pay || 0),
    deductions: Number(r.deductions || 0),
    net_pay: Number(r.net_pay || 0),
    status: r.status,
    paid_at: r.paid_at,
  }));

  const totalHours = records.reduce((s, r) => s + r.total_hours, 0);
  const totalNetPay = records.reduce((s, r) => s + r.net_pay, 0);
  const paidCount = records.filter((r) => r.status === "PAID").length;

  return {
    period_month: month,
    records,
    summary: {
      instructor_count: records.length,
      total_hours: Number(totalHours.toFixed(2)),
      total_net_pay_inr: Number(totalNetPay.toFixed(2)),
      paid_count: paidCount,
      pending_count: records.length - paidCount,
    },
  };
}

export async function generatePayrollForMonth(month = getCurrentIstMonth()) {
  const { startIso, endIso } = getIstMonthRangeUtc(month);

  const [instRes, lessonsRes, existingRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, user_id, hourly_rate, user:users(full_name, is_active)")
      .eq("staff_kind", "INSTRUCTOR"),
    supabase
      .from("lessons")
      .select("instructor_id, duration_mins")
      .eq("status", "COMPLETED")
      .gte("start_time", startIso)
      .lt("start_time", endIso),
    supabase
      .from("instructor_payroll")
      .select("id, instructor_id, status, deductions")
      .eq("period_month", month),
  ]);

  if (instRes.error) throw new AppError(500, instRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");
  if (existingRes.error) throw new AppError(500, existingRes.error.message, "DB_ERROR");

  const statsByInstructor = new Map();
  for (const l of lessonsRes.data || []) {
    const prev = statsByInstructor.get(l.instructor_id) || { lessons: 0, mins: 0 };
    statsByInstructor.set(l.instructor_id, {
      lessons: prev.lessons + 1,
      mins: prev.mins + Number(l.duration_mins || 0),
    });
  }

  const existingByInstructor = new Map();
  for (const row of existingRes.data || []) {
    existingByInstructor.set(row.instructor_id, row);
  }

  let skippedPaid = 0;
  const rowsToUpsert = [];

  for (const inst of instRes.data || []) {
    if (inst.user?.is_active === false) continue;
    const existing = existingByInstructor.get(inst.id);
    if (existing && existing.status === "PAID") {
      skippedPaid += 1;
      continue;
    }

    const stats = statsByInstructor.get(inst.id) || { lessons: 0, mins: 0 };
    const totalHours = Number((stats.mins / 60).toFixed(2));
    const hourlyRate = Number(inst.hourly_rate || 0);
    const grossPay = Number((totalHours * hourlyRate).toFixed(2));
    const deductions = Number(existing?.deductions || 0);
    const netPay = Number(Math.max(0, grossPay - deductions).toFixed(2));

    rowsToUpsert.push({
      instructor_id: inst.id,
      period_month: month,
      total_lessons: stats.lessons,
      total_hours: totalHours,
      hourly_rate: hourlyRate,
      gross_pay: grossPay,
      deductions,
      net_pay: netPay,
      status: existing?.status === "APPROVED" ? "APPROVED" : "DRAFT",
    });
  }

  if (rowsToUpsert.length > 0) {
    const { error: upsertErr } = await supabase
      .from("instructor_payroll")
      .upsert(rowsToUpsert, { onConflict: "instructor_id,period_month" });
    if (upsertErr) throw new AppError(500, upsertErr.message, "DB_ERROR");
  }

  const updated = await listPayroll(month);
  return {
    ...updated,
    generated_count: rowsToUpsert.length,
    skipped_paid_count: skippedPaid,
  };
}

export async function updatePayrollStatus(payrollId, { status = "PAID", deductions } = {}) {
  const { data: existing, error: exErr } = await supabase
    .from("instructor_payroll")
    .select("id, period_month, gross_pay, deductions, status, instructor:instructors(user_id)")
    .eq("id", payrollId)
    .maybeSingle();

  if (exErr) throw new AppError(500, exErr.message, "DB_ERROR");
  if (!existing) throw new AppError(404, "Payroll record not found", "NOT_FOUND");
  if (existing.status === "PAID" && status !== "PAID") {
    throw new AppError(409, "Cannot revert an already paid payroll record", "ALREADY_PAID");
  }

  const nextDeductions =
    typeof deductions === "number" ? Number(deductions.toFixed(2)) : Number(existing.deductions || 0);
  const nextNetPay = Number(Math.max(0, Number(existing.gross_pay) - nextDeductions).toFixed(2));

  const patch = {
    deductions: nextDeductions,
    net_pay: nextNetPay,
    status,
  };
  if (status === "PAID" && existing.status !== "PAID") {
    patch.paid_at = new Date().toISOString();
  }

  const { data: updated, error: updErr } = await supabase
    .from("instructor_payroll")
    .update(patch)
    .eq("id", payrollId)
    .select()
    .single();

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");

  if (status === "PAID" && existing.status !== "PAID" && existing.instructor?.user_id) {
    await supabase.from("notifications").insert({
      user_id: existing.instructor.user_id,
      title: `Payroll Paid (${existing.period_month})`,
      message: `Your payout of ₹${nextNetPay.toFixed(2)} for ${existing.period_month} has been marked as paid.`,
      category: "PAYMENT",
    });
  }

  wsManager.broadcastEvent(
    "payroll.paid",
    {
      payroll_id: payrollId,
      period_month: existing.period_month,
      net_pay: nextNetPay,
      status,
    },
    {
      targetRoles: ["ADMIN"],
      targetUserIds: existing.instructor?.user_id ? [existing.instructor.user_id] : [],
    }
  );

  return updated;
}

export async function getReportsSummary(period = "month") {
  const safePeriod = ["today", "week", "month"].includes(period) ? period : "month";
  const { periodStarts } = getIstDateContext();
  const periodStartIso = periodStarts[safePeriod];

  const [invoicesRes, logsRes, licencesRes, enquiriesRes, vehiclesRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("total_amount, amount_paid, balance_due, created_at, enrollment:enrollments(course:courses(code, name))")
      .gte("created_at", periodStartIso),
    supabase
      .from("vehicle_logs")
      .select("vehicle_id, log_kind, amount, occurred_at")
      .gte("occurred_at", periodStartIso),
    supabase
      .from("licence_applications")
      .select("stage, attempt_count"),
    supabase
      .from("enquiries")
      .select("status, created_at")
      .gte("created_at", periodStartIso),
    supabase
      .from("vehicles")
      .select("id, code, model_name, vehicle_kind"),
  ]);

  if (invoicesRes.error) throw new AppError(500, invoicesRes.error.message, "DB_ERROR");
  if (logsRes.error) throw new AppError(500, logsRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");
  if (enquiriesRes.error) throw new AppError(500, enquiriesRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");

  // Income per course
  const courseMap = new Map();
  let totalIncome = 0;
  for (const inv of invoicesRes.data || []) {
    const courseName = inv.enrollment?.course?.name || "Other / Extra Lessons";
    const courseCode = inv.enrollment?.course?.code || "OTHER";
    const paid = Number(inv.amount_paid || 0);
    const billed = Number(inv.total_amount || 0);
    totalIncome += paid;
    const prev = courseMap.get(courseCode) || {
      course_code: courseCode,
      course_name: courseName,
      invoice_count: 0,
      billed_inr: 0,
      collected_inr: 0,
    };
    prev.invoice_count += 1;
    prev.billed_inr += billed;
    prev.collected_inr += paid;
    courseMap.set(courseCode, prev);
  }

  const incomePerCourse = Array.from(courseMap.values())
    .map((c) => ({
      ...c,
      billed_inr: Number(c.billed_inr.toFixed(2)),
      collected_inr: Number(c.collected_inr.toFixed(2)),
    }))
    .sort((a, b) => b.collected_inr - a.collected_inr || b.billed_inr - a.billed_inr);

  // Running cost per vehicle
  const vehicleInfoMap = new Map();
  for (const v of vehiclesRes.data || []) vehicleInfoMap.set(v.id, v);

  const costMap = new Map();
  let totalRunningCost = 0;
  for (const log of logsRes.data || []) {
    const amt = Number(log.amount || 0);
    totalRunningCost += amt;
    const info = vehicleInfoMap.get(log.vehicle_id);
    const prev = costMap.get(log.vehicle_id) || {
      vehicle_id: log.vehicle_id,
      vehicle_code: info?.code || "Vehicle",
      model_name: info?.model_name || "",
      fuel_cost_inr: 0,
      maintenance_cost_inr: 0,
      total_cost_inr: 0,
    };
    if (log.log_kind === "FUEL") prev.fuel_cost_inr += amt;
    else prev.maintenance_cost_inr += amt;
    prev.total_cost_inr += amt;
    costMap.set(log.vehicle_id, prev);
  }

  const runningCostPerVehicle = Array.from(costMap.values())
    .map((v) => ({
      ...v,
      fuel_cost_inr: Number(v.fuel_cost_inr.toFixed(2)),
      maintenance_cost_inr: Number(v.maintenance_cost_inr.toFixed(2)),
      total_cost_inr: Number(v.total_cost_inr.toFixed(2)),
    }))
    .sort((a, b) => b.total_cost_inr - a.total_cost_inr);

  // RTO first-try pass rate
  const allLic = licencesRes.data || [];
  const passed = allLic.filter((l) => l.stage === "DL_PASSED");
  const failed = allLic.filter((l) => l.stage === "DL_FAILED");
  const decidedCount = passed.length + failed.length;
  const firstTryPassedCount = passed.filter((l) => (l.attempt_count || 1) <= 1).length;
  const firstTryPassRate =
    decidedCount === 0 ? 0 : Number(((firstTryPassedCount / decidedCount) * 100).toFixed(1));
  const overallPassRate =
    decidedCount === 0 ? 0 : Number(((passed.length / decidedCount) * 100).toFixed(1));

  // Enquiry conversion rate
  const allEnq = enquiriesRes.data || [];
  const convertedEnq = allEnq.filter((e) => e.status === "CONVERTED").length;
  const conversionRate =
    allEnq.length === 0 ? 0 : Number(((convertedEnq / allEnq.length) * 100).toFixed(1));

  return {
    period: safePeriod,
    period_start: periodStartIso,
    headline: {
      total_income_inr: Number(totalIncome.toFixed(2)),
      total_running_cost_inr: Number(totalRunningCost.toFixed(2)),
      first_try_pass_rate_pct: firstTryPassRate,
      enquiry_conversion_rate_pct: conversionRate,
    },
    income_per_course: incomePerCourse,
    running_cost_per_vehicle: runningCostPerVehicle,
    rto_metrics: {
      decided_count: decidedCount,
      passed_count: passed.length,
      failed_count: failed.length,
      first_try_passed_count: firstTryPassedCount,
      overall_pass_rate_pct: overallPassRate,
      first_try_pass_rate_pct: firstTryPassRate,
    },
    enquiry_metrics: {
      total_enquiries: allEnq.length,
      converted_count: convertedEnq,
      conversion_rate_pct: conversionRate,
    },
  };
}

export async function createStaffOrInstructorUser({
  full_name,
  email,
  phone,
  password,
  role,
  gender = "OTHER",
  shift = "MORNING",
  can_teach_car = true,
  can_teach_scooter = false,
  hourly_rate = 300,
}) {
  const { data: existing, error: existingErr } = await supabase
    .from("users")
    .select("id")
    .or(`email.eq.${email},phone.eq.${phone}`)
    .maybeSingle();

  if (existingErr) throw new AppError(500, existingErr.message, "DB_ERROR");
  if (existing) {
    throw new AppError(409, "A user with this email or phone already exists", "USER_EXISTS");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data: user, error: userErr } = await supabase
    .from("users")
    .insert({
      email,
      phone,
      password_hash: passwordHash,
      full_name,
      role,
      gender,
      is_active: true,
    })
    .select("id, email, phone, full_name, role, gender, is_active, created_at")
    .single();

  if (userErr) throw new AppError(500, userErr.message, "DB_ERROR");

  const { data: staffProfile, error: staffErr } = await supabase
    .from("instructors")
    .insert({
      user_id: user.id,
      staff_kind: role === "INSTRUCTOR" ? "INSTRUCTOR" : "OFFICE",
      shift,
      can_teach_car: role === "INSTRUCTOR" ? Boolean(can_teach_car) : false,
      can_teach_scooter: role === "INSTRUCTOR" ? Boolean(can_teach_scooter) : false,
      hourly_rate: Number(hourly_rate) || 300,
    })
    .select("id, staff_kind, shift, can_teach_car, can_teach_scooter, hourly_rate")
    .single();

  if (staffErr) throw new AppError(500, staffErr.message, "DB_ERROR");

  return { user, profile: staffProfile };
}
