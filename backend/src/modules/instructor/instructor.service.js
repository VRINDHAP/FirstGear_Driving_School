// Surya (Instructor Portal) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

async function getInstructorProfile(userId) {
  const { data, error } = await supabase
    .from("instructors")
    .select("id, user_id, shift, is_on_leave, leave_note")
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
