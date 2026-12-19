// Surya (Instructor Portal) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

async function getInstructorProfile(userId) {
  const { data, error } = await supabase
    .from("instructors")
    .select("id, user_id, shift, is_on_leave, leave_note, hourly_rate")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }
  return data;
}

function mapLessonRow(row) {
  return {
    id: row.id,
    learner_id: row.learner_id,
    learner_name: row.learner?.user?.full_name || "Learner",
    learner_phone: row.learner?.user?.phone || "",
    vehicle_id: row.vehicle_id,
    vehicle_code: row.vehicle?.code || "",
    vehicle_reg_no: row.vehicle?.registration_no || "",
    lesson_kind: row.lesson_kind,
    status: row.status,
    start_time: row.start_time,
    end_time: row.end_time,
    duration_mins: row.duration_mins,
    pickup_required: row.pickup_required,
    pickup_address: row.pickup_address || row.learner?.pickup_address || null,
  };
}

async function fetchLessonRows(instructorId, startIso, endIso, statuses = null) {
  let query = supabase
    .from("lessons")
    .select(`
      id,
      learner_id,
      vehicle_id,
      lesson_kind,
      status,
      start_time,
      end_time,
      duration_mins,
      pickup_required,
      pickup_address,
      learner:learners (
        pickup_address,
        user:users!learners_user_id_fkey (
          full_name,
          phone
        )
      ),
      vehicle:vehicles (
        code,
        registration_no
      )
    `)
    .eq("instructor_id", instructorId)
    .gte("start_time", startIso)
    .lt("start_time", endIso)
    .order("start_time", { ascending: true });

  if (statuses && statuses.length > 0) {
    query = query.in("status", statuses);
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }
  return (data || []).map(mapLessonRow);
}

export async function getDashboardSummary(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    return {
      today_lessons_count: 0,
      completed_this_month: 0,
      hours_taught_this_month: 0,
      is_on_leave: false,
      leave_note: null,
      shift: null,
      today_lessons: [],
    };
  }

  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayEnd = new Date(todayStart);
  todayEnd.setUTCDate(todayEnd.getUTCDate() + 1);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const todayLessons = await fetchLessonRows(
    instructor.id,
    todayStart.toISOString(),
    todayEnd.toISOString(),
    ["SCHEDULED", "IN_PROGRESS", "COMPLETED"]
  );

  const { data: completedRows, error: completedErr } = await supabase
    .from("lessons")
    .select("duration_mins")
    .eq("instructor_id", instructor.id)
    .eq("status", "COMPLETED")
    .gte("start_time", monthStart.toISOString());

  if (completedErr) {
    throw new AppError(500, completedErr.message, "DB_ERROR");
  }

  const completedCount = (completedRows || []).length;
  const totalMins = (completedRows || []).reduce((sum, r) => sum + (Number(r.duration_mins) || 0), 0);

  return {
    today_lessons_count: todayLessons.length,
    completed_this_month: completedCount,
    hours_taught_this_month: Number((totalMins / 60).toFixed(2)),
    is_on_leave: Boolean(instructor.is_on_leave),
    leave_note: instructor.leave_note || null,
    shift: instructor.shift || null,
    today_lessons: todayLessons,
  };
}

export async function updateAvailability(user, { is_on_leave, leave_note }) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    throw new AppError(404, "Instructor profile not found for this user.", "NOT_FOUND");
  }

  const cleanNote = is_on_leave ? (leave_note?.trim() || "Sick leave") : null;
  const { error: updateErr } = await supabase
    .from("instructors")
    .update({ is_on_leave, leave_note: cleanNote })
    .eq("id", instructor.id);

  if (updateErr) {
    throw new AppError(500, updateErr.message, "DB_ERROR");
  }

  let affectedLessonsCount = 0;
  if (is_on_leave) {
    const { count, error: countErr } = await supabase
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .eq("instructor_id", instructor.id)
      .eq("status", "SCHEDULED")
      .gte("start_time", new Date().toISOString());

    if (countErr) {
      throw new AppError(500, countErr.message, "DB_ERROR");
    }

    affectedLessonsCount = count || 0;
    if (affectedLessonsCount > 0) {
      wsManager.broadcastEvent(
        "lesson.rescheduled",
        {
          instructor_id: instructor.id,
          instructor_name: user.full_name,
          is_on_leave: true,
          leave_note: cleanNote,
          affected_lessons_count: affectedLessonsCount,
        },
        { targetRoles: ["ADMIN"] }
      );
    }
  }

  return {
    is_on_leave,
    leave_note: cleanNote,
    affected_lessons_count: affectedLessonsCount,
  };
}

export async function getTimetable(user, start, end) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) return [];

  const now = new Date();
  const defaultStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const defaultEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const rangeStart = start ? new Date(start) : defaultStart;
  const rangeEnd = end ? new Date(end) : defaultEnd;

  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
    throw new AppError(400, "Invalid 'start' or 'end' date format.", "VALIDATION_ERROR");
  }
  if (rangeEnd <= rangeStart) {
    throw new AppError(400, "'end' timestamp must be after 'start' timestamp.", "VALIDATION_ERROR");
  }

  return fetchLessonRows(instructor.id, rangeStart.toISOString(), rangeEnd.toISOString());
}

export async function startLesson(user, lessonId) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    throw new AppError(404, "Instructor profile not found.", "NOT_FOUND");
  }

  const { data: lesson, error } = await supabase
    .from("lessons")
    .select("id, status")
    .eq("id", lessonId)
    .eq("instructor_id", instructor.id)
    .maybeSingle();

  if (error) {
    throw new AppError(500, error.message, "DB_ERROR");
  }
  if (!lesson) {
    throw new AppError(404, "Lesson not found or not assigned to you.", "NOT_FOUND");
  }
  if (lesson.status !== "SCHEDULED") {
    throw new AppError(
      409,
      `Only SCHEDULED lessons can be started (current status: ${lesson.status}).`,
      "INVALID_STATUS"
    );
  }

  const { error: updateErr } = await supabase
    .from("lessons")
    .update({ status: "IN_PROGRESS", updated_at: new Date().toISOString() })
    .eq("id", lesson.id);

  if (updateErr) {
    throw new AppError(500, updateErr.message, "DB_ERROR");
  }

  wsManager.broadcastEvent(
    "lesson.rescheduled",
    { lesson_id: lesson.id, status: "IN_PROGRESS" },
    { targetRoles: ["ADMIN", "LEARNER", "PARENT"] }
  );

  return { lesson_id: lesson.id, status: "IN_PROGRESS" };
}

/**
 * Milestone 2: Save post-lesson skill ratings, mark lesson COMPLETED,
 * decrement course quota, update learner's primary practice car, and broadcast.
 */
export async function submitLessonProgress(user, lessonId, payload) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    throw new AppError(404, "Instructor profile not found.", "NOT_FOUND");
  }

  const { data: lesson, error: lessonErr } = await supabase
    .from("lessons")
    .select("id, enrollment_id, learner_id, vehicle_id, status, is_extra_lesson")
    .eq("id", lessonId)
    .eq("instructor_id", instructor.id)
    .maybeSingle();

  if (lessonErr) throw new AppError(500, lessonErr.message, "DB_ERROR");
  if (!lesson) throw new AppError(404, "Lesson not found or not assigned to you.", "NOT_FOUND");

  if (!["SCHEDULED", "IN_PROGRESS"].includes(lesson.status)) {
    throw new AppError(
      409,
      `Cannot log progress for a lesson with status '${lesson.status}'.`,
      "INVALID_STATUS"
    );
  }

  // Prevent duplicate progress entry
  const { data: existingProgress } = await supabase
    .from("lesson_progress")
    .select("id")
    .eq("lesson_id", lesson.id)
    .maybeSingle();

  if (existingProgress) {
    throw new AppError(409, "Progress has already been logged for this lesson.", "ALREADY_LOGGED");
  }

  const { data: progressRow, error: insertErr } = await supabase
    .from("lesson_progress")
    .insert({
      lesson_id: lesson.id,
      learner_id: lesson.learner_id,
      instructor_id: instructor.id,
      steering_score: payload.steering_score,
      clutch_control_score: payload.clutch_control_score,
      gear_shifting_score: payload.gear_shifting_score,
      reverse_parking_score: payload.reverse_parking_score,
      hill_start_score: payload.hill_start_score,
      traffic_rules_score: payload.traffic_rules_score,
      overall_rating: payload.overall_rating,
      skills_practised: payload.skills_practised || [],
      instructor_notes: payload.instructor_notes?.trim() || null,
      next_lesson_focus: payload.next_lesson_focus?.trim() || null,
    })
    .select("*")
    .single();

  if (insertErr) throw new AppError(500, insertErr.message, "DB_ERROR");

  // 1. Mark lesson COMPLETED
  const { error: completeErr } = await supabase
    .from("lessons")
    .update({ status: "COMPLETED", updated_at: new Date().toISOString() })
    .eq("id", lesson.id);

  if (completeErr) throw new AppError(500, completeErr.message, "DB_ERROR");

  // 2. Update learner's primary practice vehicle (for RTO test day)
  await supabase
    .from("learners")
    .update({ primary_vehicle_id: lesson.vehicle_id, updated_at: new Date().toISOString() })
    .eq("id", lesson.learner_id);

  // 3. Decrement enrollment quota if part of course (not an extra lesson)
  let remainingAfter = null;
  if (lesson.enrollment_id && !lesson.is_extra_lesson) {
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id, lessons_completed, lessons_remaining")
      .eq("id", lesson.enrollment_id)
      .maybeSingle();

    if (enrollment) {
      const nextCompleted = (enrollment.lessons_completed || 0) + 1;
      const nextRemaining = Math.max(0, (enrollment.lessons_remaining || 0) - 1);
      remainingAfter = nextRemaining;

      const updateFields = {
        lessons_completed: nextCompleted,
        lessons_remaining: nextRemaining,
      };
      if (nextRemaining === 0) {
        updateFields.status = "COMPLETED";
        updateFields.completed_at = new Date().toISOString();
      }

      await supabase.from("enrollments").update(updateFields).eq("id", enrollment.id);
    }
  }

  // 4. Broadcast live update
  wsManager.broadcastEvent(
    "lesson.completed",
    {
      lesson_id: lesson.id,
      learner_id: lesson.learner_id,
      overall_rating: payload.overall_rating,
      lessons_remaining: remainingAfter,
    },
    { targetRoles: ["ADMIN", "LEARNER", "PARENT"] }
  );

  return {
    progress: progressRow,
    lesson_status: "COMPLETED",
    lessons_remaining: remainingAfter,
  };
}

/**
 * Milestone 3: Search learners & inspect cross-instructor progress history.
 */
export async function searchLearners(queryText = "") {
  const { data: learners, error } = await supabase
    .from("learners")
    .select(`
      id,
      kyc_verified,
      user:users!learners_user_id_fkey (
        full_name,
        phone
      ),
      enrollments (
        status,
        lessons_completed,
        lessons_remaining,
        course:courses ( name )
      ),
      lesson_progress (
        overall_rating,
        created_at
      )
    `)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const q = queryText.trim().toLowerCase();
  const filtered = (learners || []).filter((l) => {
    if (!q) return true;
    const name = (l.user?.full_name || "").toLowerCase();
    const phone = (l.user?.phone || "").toLowerCase();
    return name.includes(q) || phone.includes(q);
  });

  return filtered.map((l) => {
    const activeEnrollment =
      (l.enrollments || []).find((e) => e.status === "ACTIVE") || (l.enrollments || [])[0];
    const sortedProgress = [...(l.lesson_progress || [])].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );

    return {
      learner_id: l.id,
      full_name: l.user?.full_name || "Learner",
      phone: l.user?.phone || "",
      course_name: activeEnrollment?.course?.name || "No active course",
      lessons_completed: activeEnrollment?.lessons_completed || 0,
      lessons_remaining: activeEnrollment?.lessons_remaining || 0,
      latest_rating: sortedProgress[0]?.overall_rating ?? null,
    };
  });
}

export async function getLearnerHistory(learnerId) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select(`
      id,
      pickup_address,
      prefers_female_instructor,
      user:users!learners_user_id_fkey (
        full_name,
        phone
      ),
      enrollments (
        status,
        total_lessons,
        lessons_completed,
        lessons_remaining,
        course:courses ( name )
      )
    `)
    .eq("id", learnerId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner not found.", "NOT_FOUND");

  const [progressRes, quizRes] = await Promise.all([
    supabase
      .from("lesson_progress")
      .select(`
        id,
        lesson_id,
        steering_score,
        clutch_control_score,
        gear_shifting_score,
        reverse_parking_score,
        hill_start_score,
        traffic_rules_score,
        overall_rating,
        skills_practised,
        instructor_notes,
        next_lesson_focus,
        created_at,
        instructor:instructors (
          user:users!instructors_user_id_fkey ( full_name )
        )
      `)
      .eq("learner_id", learnerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("quiz_attempts")
      .select("score_percent, passed, attempted_at")
      .eq("learner_id", learnerId)
      .order("attempted_at", { ascending: false })
      .limit(5),
  ]);

  if (progressRes.error) throw new AppError(500, progressRes.error.message, "DB_ERROR");
  if (quizRes.error) throw new AppError(500, quizRes.error.message, "DB_ERROR");

  const logs = (progressRes.data || []).map((row) => ({
    id: row.id,
    lesson_id: row.lesson_id,
    instructor_name: row.instructor?.user?.full_name || "Instructor",
    steering_score: row.steering_score,
    clutch_control_score: row.clutch_control_score,
    gear_shifting_score: row.gear_shifting_score,
    reverse_parking_score: row.reverse_parking_score,
    hill_start_score: row.hill_start_score,
    traffic_rules_score: row.traffic_rules_score,
    overall_rating: row.overall_rating,
    skills_practised: row.skills_practised || [],
    instructor_notes: row.instructor_notes,
    next_lesson_focus: row.next_lesson_focus,
    created_at: row.created_at,
  }));

  const skillFields = [
    ["steering_score", "Steering"],
    ["clutch_control_score", "Clutch Control"],
    ["gear_shifting_score", "Gear Shifting"],
    ["reverse_parking_score", "Reverse Parking"],
    ["hill_start_score", "Hill Start"],
    ["traffic_rules_score", "Traffic Rules"],
  ];

  const skillAverages = {};
  const weakSkills = [];

  for (const [key, label] of skillFields) {
    const vals = logs.map((l) => l[key]).filter((v) => typeof v === "number");
    const avg = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : null;
    skillAverages[key] = avg;
    if (avg !== null && avg < 3.0) {
      weakSkills.push(label);
    }
  }

  const activeEnrollment =
    (learner.enrollments || []).find((e) => e.status === "ACTIVE") || (learner.enrollments || [])[0];

  const quizAttempts = quizRes.data || [];
  const bestQuizScore =
    quizAttempts.length > 0
      ? Math.max(...quizAttempts.map((q) => Number(q.score_percent || 0)))
      : null;

  return {
    learner_id: learner.id,
    full_name: learner.user?.full_name || "Learner",
    phone: learner.user?.phone || "",
    course_name: activeEnrollment?.course?.name || "No active course",
    lessons_completed: activeEnrollment?.lessons_completed || 0,
    lessons_remaining: activeEnrollment?.lessons_remaining || 0,
    skill_averages: skillAverages,
    weak_skills: weakSkills,
    best_quiz_score: bestQuizScore,
    quiz_ready: bestQuizScore !== null && bestQuizScore >= 80,
    logs,
  };
}

/**
 * Milestone 4: List fleet vehicles & report urgent vehicle breakdown.
 */
export async function listInstructorVehicles() {
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, code, registration_no, model_name, vehicle_kind, status")
    .order("code", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  return data || [];
}

export async function reportVehicleBreakdown(user, vehicleId, { location, description }) {
  const { data: vehicle, error: vehErr } = await supabase
    .from("vehicles")
    .select("id, code, registration_no, status")
    .eq("id", vehicleId)
    .maybeSingle();

  if (vehErr) throw new AppError(500, vehErr.message, "DB_ERROR");
  if (!vehicle) throw new AppError(404, "Vehicle not found.", "NOT_FOUND");

  const nowIso = new Date().toISOString();

  const { error: updateErr } = await supabase
    .from("vehicles")
    .update({ status: "BREAKDOWN", updated_at: nowIso })
    .eq("id", vehicle.id);

  if (updateErr) throw new AppError(500, updateErr.message, "DB_ERROR");

  const { data: logRow, error: logErr } = await supabase
    .from("vehicle_logs")
    .insert({
      vehicle_id: vehicle.id,
      reported_by_user_id: user.id,
      log_kind: "BREAKDOWN",
      amount: 0,
      location: location.trim(),
      description: description.trim(),
      is_resolved: false,
      occurred_at: nowIso,
    })
    .select("id, occurred_at")
    .single();

  if (logErr) throw new AppError(500, logErr.message, "DB_ERROR");

  // Count affected upcoming SCHEDULED lessons for this vehicle
  const { count: affectedCount, error: countErr } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("vehicle_id", vehicle.id)
    .eq("status", "SCHEDULED")
    .gte("start_time", nowIso);

  if (countErr) throw new AppError(500, countErr.message, "DB_ERROR");

  wsManager.broadcastEvent(
    "vehicle.breakdown",
    {
      vehicle_id: vehicle.id,
      vehicle_code: vehicle.code,
      registration_no: vehicle.registration_no,
      reported_by: user.full_name,
      location: location.trim(),
      description: description.trim(),
      affected_lessons_count: affectedCount || 0,
    },
    { targetRoles: ["ADMIN", "STAFF"] }
  );

  return {
    log_id: logRow.id,
    vehicle_id: vehicle.id,
    vehicle_code: vehicle.code,
    affected_lessons_count: affectedCount || 0,
  };
}

/**
 * Milestone 5: Instructor teaching hours & monthly payroll records.
 */
export async function getInstructorPayroll(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) return { hourly_rate: 0, records: [] };

  const { data, error } = await supabase
    .from("instructor_payroll")
    .select("id, period_month, total_lessons, total_hours, hourly_rate, gross_pay, deductions, net_pay, status, paid_at")
    .eq("instructor_id", instructor.id)
    .order("period_month", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return {
    hourly_rate: Number(instructor.hourly_rate || 0),
    records: data || [],
  };
}
