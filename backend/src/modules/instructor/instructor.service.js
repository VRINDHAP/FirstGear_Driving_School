// Surya (Instructor Portal) — Supabase queries & business rules.
//
// Business rules implemented here (see docs/surya-instructor.md):
//  1. Day / month boundaries are IST, never UTC (utils/time.js).
//  2. A lesson can only be started inside its window (15 min before start → end),
//     only by its own instructor, only when the instructor is on duty and the
//     vehicle is not broken down / in maintenance, and never twice at once.
//  3. Completing a lesson (progress notes) is a multi-table change. supabase-js has no
//     transactions, so we "claim" the lesson with a conditional update (acts as a lock)
//     and undo earlier steps if a later one fails.
//  4. Course quota counts down automatically on completion, never below zero, and never
//     for extra (paid) lessons which are billed separately.
//  5. The learner's test-day car is the car they practised in MOST, not just the last one.
//  6. WebSocket events and notifications go only to the people concerned — never to
//     every learner/parent in the school.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";
import {
  formatIstDateTime,
  formatIstTime,
  getIstDayRange,
  getIstMonthRange,
} from "../../utils/time.js";
import { notifyRoles, notifyUsers } from "./instructor.notify.js";

// ---------------------------------------------------------------------------
// Tunable constants
// ---------------------------------------------------------------------------
const MS_PER_MINUTE = 60 * 1000;
/** Instructor may start / log a lesson up to this many minutes before it begins. */
const START_EARLY_MINUTES = 15;
/** Lessons still waiting for notes are looked up this many days back. */
const PENDING_NOTES_LOOKBACK_DAYS = 3;
/** A skill is "weak" when its recent average is below this (scale 1–5). */
const WEAK_SKILL_THRESHOLD = 3;
/** Weak skills are judged on the learner's most recent N lessons only. */
const WEAK_SKILL_WINDOW = 5;
/** Learner is "quiz ready" when each of the last N attempts scored >= this percent. */
const QUIZ_READY_PERCENT = 80;
const QUIZ_READY_WINDOW = 3;
/** Lesson kinds that happen in a vehicle and count toward the learner's "practice car". */
const PRACTICE_LESSON_KINDS = ["REGULAR", "TRIAL", "EXTRA", "REFRESHER"];
/** Vehicles in these states cannot be used to start a lesson. */
const BLOCKED_VEHICLE_STATUSES = ["BREAKDOWN", "MAINTENANCE"];

/** DB column → label for the six rated skills. Order is the display order. */
const SKILLS = [
  ["steering_score", "Steering"],
  ["clutch_control_score", "Clutch Control"],
  ["gear_shifting_score", "Gear Shifting"],
  ["reverse_parking_score", "Reverse Parking"],
  ["hill_start_score", "Hill Start"],
  ["traffic_rules_score", "Traffic Rules"],
];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Wraps a Supabase error into a 500 AppError. */
function dbError(error) {
  return new AppError(500, error.message, "DB_ERROR");
}

/** Loads the instructor row for the logged-in user (null for e.g. ADMIN accounts). */
async function getInstructorProfile(userId) {
  const { data, error } = await supabase
    .from("instructors")
    .select("id, user_id, shift, is_on_leave, leave_note, hourly_rate")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw dbError(error);
  return data;
}

/** Same as above but throws 404 — used by every action that needs an instructor. */
async function requireInstructorProfile(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    throw new AppError(404, "No instructor profile is linked to this account.", "NOT_FOUND");
  }
  return instructor;
}

/** Columns + joins needed to render a lesson card and decide what actions are allowed. */
const LESSON_SELECT = `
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
    user_id,
    parent_user_id,
    pickup_address,
    user:users!learners_user_id_fkey ( full_name, phone )
  ),
  vehicle:vehicles ( code, registration_no, status )
`;

/**
 * Decides whether the instructor may start this lesson right now.
 * Single source of truth: used both to flag lesson cards (`can_start`) and to
 * enforce the rule in `startLesson`, so the UI and API can never disagree.
 *
 * @returns {{canStart: boolean, reason: string | null}}
 *          `reason` is a human readable explanation shown under a disabled button.
 */
function evaluateStartEligibility(lesson, instructor, now = new Date()) {
  // Only SCHEDULED lessons can be started; other states need no explanation.
  if (lesson.status !== "SCHEDULED") return { canStart: false, reason: null };

  if (instructor.is_on_leave) {
    return { canStart: false, reason: "You are marked on leave." };
  }

  const vehicleStatus = lesson.vehicle?.status;
  if (BLOCKED_VEHICLE_STATUSES.includes(vehicleStatus)) {
    return {
      canStart: false,
      reason: `${lesson.vehicle.code} is under ${vehicleStatus.toLowerCase()} — ask Admin to reassign.`,
    };
  }

  const opensAt = new Date(new Date(lesson.start_time).getTime() - START_EARLY_MINUTES * MS_PER_MINUTE);
  if (now < opensAt) {
    return { canStart: false, reason: `Opens at ${formatIstTime(opensAt)}.` };
  }

  if (now > new Date(lesson.end_time)) {
    return { canStart: false, reason: "Lesson time has passed — log notes instead." };
  }

  return { canStart: true, reason: null };
}

/**
 * Notes can be logged once the lesson is running or its start window has opened.
 * (Prevents rating a lesson that has not happened yet.)
 */
function evaluateCanLogNotes(lesson, now = new Date()) {
  if (lesson.status === "IN_PROGRESS") return true;
  if (lesson.status !== "SCHEDULED") return false;
  const opensAt = new Date(lesson.start_time).getTime() - START_EARLY_MINUTES * MS_PER_MINUTE;
  return now.getTime() >= opensAt;
}

/** Converts a raw joined lesson row into the flat shape the frontend expects. */
function mapLessonRow(row, instructor, now = new Date()) {
  const { canStart, reason } = evaluateStartEligibility(row, instructor, now);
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
    // Lesson-level address wins; fall back to the learner's saved pickup address.
    pickup_address: row.pickup_address || row.learner?.pickup_address || null,
    can_start: canStart,
    start_blocked_reason: reason,
    can_log_notes: evaluateCanLogNotes(row, now),
  };
}

/** Lessons of one instructor whose start time falls in [startIso, endIso). */
async function fetchLessons(instructor, startIso, endIso, statuses = null) {
  let query = supabase
    .from("lessons")
    .select(LESSON_SELECT)
    .eq("instructor_id", instructor.id)
    .gte("start_time", startIso)
    .lt("start_time", endIso)
    .order("start_time", { ascending: true });

  if (statuses?.length) query = query.in("status", statuses);

  const { data, error } = await query;
  if (error) throw dbError(error);

  const now = new Date();
  return (data || []).map((row) => mapLessonRow(row, instructor, now));
}

/** Loads one lesson that belongs to this instructor, or throws 404. */
async function getOwnLesson(instructor, lessonId) {
  const { data, error } = await supabase
    .from("lessons")
    .select(LESSON_SELECT + ", enrollment_id, is_extra_lesson")
    .eq("id", lessonId)
    .eq("instructor_id", instructor.id)
    .maybeSingle();

  if (error) throw dbError(error);
  if (!data) throw new AppError(404, "Lesson not found or not assigned to you.", "NOT_FOUND");
  return data;
}

/** The people who should hear about a lesson: the learner and (if linked) their parent. */
function lessonAudienceUserIds(lessonRow) {
  return [lessonRow.learner?.user_id, lessonRow.learner?.parent_user_id].filter(Boolean);
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function getDashboardSummary(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) {
    // e.g. an ADMIN opening the page: show an empty, non-crashing dashboard.
    return {
      today_lessons_count: 0,
      completed_this_month: 0,
      hours_taught_this_month: 0,
      pending_notes_count: 0,
      is_on_leave: false,
      leave_note: null,
      shift: null,
      gender: null,
      next_lesson_id: null,
      today_lessons: [],
    };
  }

  const now = new Date();
  const today = getIstDayRange(now);
  const month = getIstMonthRange(now);

  // Run independent queries in parallel to cut dashboard latency.
  const [todayLessons, completedRes, pendingNotes, userRes] = await Promise.all([
    fetchLessons(
      instructor,
      today.start.toISOString(),
      today.end.toISOString(),
      ["SCHEDULED", "IN_PROGRESS", "COMPLETED"]
    ),
    // Month totals: count + minutes of COMPLETED lessons only (cancelled lessons are not paid).
    supabase
      .from("lessons")
      .select("duration_mins")
      .eq("instructor_id", instructor.id)
      .eq("status", "COMPLETED")
      .gte("start_time", month.start.toISOString())
      .lt("start_time", month.end.toISOString()),
    fetchPendingNotesLessons(instructor),
    supabase
      .from("users")
      .select("gender")
      .eq("id", instructor.user_id)
      .single(),
  ]);
  if (completedRes.error) throw dbError(completedRes.error);

  const completedRows = completedRes.data || [];
  const totalMinutes = completedRows.reduce((sum, r) => sum + (Number(r.duration_mins) || 0), 0);

  // "Up next" = the running lesson, otherwise the earliest lesson that has not ended yet.
  const nextLesson =
    todayLessons.find((l) => l.status === "IN_PROGRESS") ||
    todayLessons.find((l) => l.status === "SCHEDULED" && new Date(l.end_time) >= now) ||
    null;

  const gender = (userRes.data && userRes.data.gender) ? userRes.data.gender : null;

  return {
    today_lessons_count: todayLessons.length,
    completed_this_month: (completedRows || []).length,
    hours_taught_this_month: Number((totalMinutes / 60).toFixed(2)),
    pending_notes_count: pendingNotes.length,
    is_on_leave: Boolean(instructor.is_on_leave),
    leave_note: instructor.leave_note || null,
    shift: instructor.shift || null,
    gender,
    next_lesson_id: nextLesson?.id ?? null,
    today_lessons: todayLessons,
  };
}

// ---------------------------------------------------------------------------
// Availability (sick leave)
// ---------------------------------------------------------------------------

export async function updateAvailability(user, { is_on_leave, leave_note }) {
  const instructor = await requireInstructorProfile(user);
  const nowIso = new Date().toISOString();

  // Going on leave while a lesson is running would strand the learner in the car.
  if (is_on_leave) {
    const { count: runningCount, error: runningErr } = await supabase
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .eq("instructor_id", instructor.id)
      .eq("status", "IN_PROGRESS");
    if (runningErr) throw dbError(runningErr);
    if ((runningCount || 0) > 0) {
      throw new AppError(
        409,
        "Finish your lesson in progress before marking yourself on leave.",
        "LESSON_IN_PROGRESS"
      );
    }
  }

  const cleanNote = is_on_leave ? leave_note?.trim() || "Sick leave" : null;
  const stateChanged = Boolean(instructor.is_on_leave) !== is_on_leave;

  const { error: updateErr } = await supabase
    .from("instructors")
    .update({ is_on_leave, leave_note: cleanNote })
    .eq("id", instructor.id);
  if (updateErr) throw dbError(updateErr);

  // Upcoming lessons that now have no instructor and must be reassigned by Admin.
  let affectedLessons = [];
  if (is_on_leave) {
    const { data, error } = await supabase
      .from("lessons")
      .select(
        `id, start_time, vehicle:vehicles ( code ),
         learner:learners ( user:users!learners_user_id_fkey ( full_name ) )`
      )
      .eq("instructor_id", instructor.id)
      .eq("status", "SCHEDULED")
      .gte("start_time", nowIso)
      .order("start_time", { ascending: true });
    if (error) throw dbError(error);

    affectedLessons = (data || []).map((l) => ({
      lesson_id: l.id,
      learner_name: l.learner?.user?.full_name || "Learner",
      vehicle_code: l.vehicle?.code || "",
      start_time: l.start_time,
    }));
  }

  // Only alert the office when something actually changed (avoids duplicate alerts on retries).
  if (stateChanged) {
    if (is_on_leave) {
      const earliest = affectedLessons[0];
      await notifyRoles(["ADMIN", "STAFF"], {
        title: `${user.full_name} is on leave`,
        message:
          affectedLessons.length > 0
            ? `${cleanNote}. ${affectedLessons.length} upcoming lesson(s) need a new instructor, earliest ${formatIstDateTime(earliest.start_time)}.`
            : `${cleanNote}. No upcoming lessons are affected.`,
        category: "LESSON",
      });
      wsManager.broadcastEvent(
        "lesson.rescheduled",
        {
          reason: "INSTRUCTOR_LEAVE",
          instructor_id: instructor.id,
          instructor_name: user.full_name,
          leave_note: cleanNote,
          affected_lessons_count: affectedLessons.length,
        },
        { targetRoles: ["ADMIN", "STAFF"] }
      );
    } else {
      await notifyRoles(["ADMIN", "STAFF"], {
        title: `${user.full_name} is back on duty`,
        message: "The instructor has ended their leave and can take lessons again.",
        category: "LESSON",
      });
    }
  }

  return {
    is_on_leave,
    leave_note: cleanNote,
    affected_lessons_count: affectedLessons.length,
    affected_lessons: affectedLessons.slice(0, 20),
  };
}

// ---------------------------------------------------------------------------
// Timetable & starting a lesson
// ---------------------------------------------------------------------------

export async function getTimetable(user, start, end) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) return [];

  const now = new Date();
  // Default window: last 7 days → next 30 days.
  const rangeStart = start ? new Date(start) : new Date(now.getTime() - 7 * 24 * 60 * MS_PER_MINUTE);
  const rangeEnd = end ? new Date(end) : new Date(now.getTime() + 30 * 24 * 60 * MS_PER_MINUTE);

  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
    throw new AppError(400, "Invalid 'start' or 'end' date format.", "VALIDATION_ERROR");
  }
  if (rangeEnd <= rangeStart) {
    throw new AppError(400, "'end' must be after 'start'.", "VALIDATION_ERROR");
  }

  return fetchLessons(instructor, rangeStart.toISOString(), rangeEnd.toISOString());
}

export async function startLesson(user, lessonId) {
  const instructor = await requireInstructorProfile(user);
  const lesson = await getOwnLesson(instructor, lessonId);

  if (lesson.status !== "SCHEDULED") {
    throw new AppError(
      409,
      `Only SCHEDULED lessons can be started (current status: ${lesson.status}).`,
      "INVALID_STATUS"
    );
  }

  const { canStart, reason } = evaluateStartEligibility(lesson, instructor);
  if (!canStart) throw new AppError(409, reason || "This lesson cannot be started now.", "CANNOT_START");

  // An instructor can only teach one lesson at a time.
  const { count: runningCount, error: runningErr } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("instructor_id", instructor.id)
    .eq("status", "IN_PROGRESS");
  if (runningErr) throw dbError(runningErr);
  if ((runningCount || 0) > 0) {
    throw new AppError(409, "Finish your current lesson before starting another.", "LESSON_IN_PROGRESS");
  }

  // Conditional update: succeeds only if the lesson is STILL scheduled (guards double-taps).
  const { data: updated, error: updateErr } = await supabase
    .from("lessons")
    .update({ status: "IN_PROGRESS", updated_at: new Date().toISOString() })
    .eq("id", lesson.id)
    .eq("status", "SCHEDULED")
    .select("id");
  if (updateErr) throw dbError(updateErr);
  if (!updated?.length) {
    throw new AppError(409, "This lesson was already started or changed.", "INVALID_STATUS");
  }

  wsManager.broadcastEvent(
    "lesson.rescheduled",
    { reason: "LESSON_STARTED", lesson_id: lesson.id, status: "IN_PROGRESS" },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: lessonAudienceUserIds(lesson) }
  );

  return { lesson_id: lesson.id, status: "IN_PROGRESS" };
}

// ---------------------------------------------------------------------------
// Post-lesson progress notes
// ---------------------------------------------------------------------------

/**
 * Lessons that still need notes: running lessons, plus scheduled lessons whose
 * window has opened (covers instructors who forgot to tap "Start").
 */
async function fetchPendingNotesLessons(instructor) {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + START_EARLY_MINUTES * MS_PER_MINUTE);
  const windowStart = new Date(now.getTime() - PENDING_NOTES_LOOKBACK_DAYS * 24 * 60 * MS_PER_MINUTE);

  const lessons = await fetchLessons(instructor, windowStart.toISOString(), windowEnd.toISOString(), [
    "SCHEDULED",
    "IN_PROGRESS",
  ]);
  return lessons.filter((l) => l.can_log_notes);
}

export async function getPendingNotesLessons(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) return [];
  return fetchPendingNotesLessons(instructor);
}

/**
 * Chooses the learner's primary practice car: the vehicle used in the most completed
 * practice lessons (ties → the most recently used). Reserved for them on RTO test day.
 */
async function recomputePrimaryVehicle(learnerId) {
  const { data, error } = await supabase
    .from("lessons")
    .select("vehicle_id, start_time")
    .eq("learner_id", learnerId)
    .eq("status", "COMPLETED")
    .in("lesson_kind", PRACTICE_LESSON_KINDS);
  if (error || !data?.length) return;

  const stats = new Map(); // vehicle_id -> { count, latest }
  for (const row of data) {
    const entry = stats.get(row.vehicle_id) || { count: 0, latest: 0 };
    entry.count += 1;
    entry.latest = Math.max(entry.latest, new Date(row.start_time).getTime());
    stats.set(row.vehicle_id, entry);
  }

  let bestId = null;
  let best = null;
  for (const [vehicleId, entry] of stats) {
    if (!best || entry.count > best.count || (entry.count === best.count && entry.latest > best.latest)) {
      bestId = vehicleId;
      best = entry;
    }
  }

  await supabase
    .from("learners")
    .update({ primary_vehicle_id: bestId, updated_at: new Date().toISOString() })
    .eq("id", learnerId);
}

/**
 * Decrements the learner's course quota by one completed lesson.
 * Uses optimistic locking (`lessons_completed` must still equal what we read) so two
 * simultaneous completions can never overwrite each other's count.
 *
 * @returns {Promise<{lessonsRemaining: number | null, courseCompleted: boolean, undo: Function | null}>}
 */
async function consumeCourseQuota(lesson) {
  // Extra lessons are billed separately; lessons without an enrollment (trial) have no quota.
  if (!lesson.enrollment_id || lesson.is_extra_lesson) {
    return { lessonsRemaining: null, courseCompleted: false, undo: null };
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: enrollment, error } = await supabase
      .from("enrollments")
      .select("id, status, lessons_completed, lessons_remaining")
      .eq("id", lesson.enrollment_id)
      .maybeSingle();
    if (error) throw dbError(error);
    if (!enrollment || enrollment.status !== "ACTIVE") {
      return { lessonsRemaining: null, courseCompleted: false, undo: null };
    }

    const nextRemaining = Math.max(0, (enrollment.lessons_remaining || 0) - 1);
    const courseCompleted = nextRemaining === 0;
    const patch = {
      lessons_completed: (enrollment.lessons_completed || 0) + 1,
      lessons_remaining: nextRemaining,
      ...(courseCompleted ? { status: "COMPLETED", completed_at: new Date().toISOString() } : {}),
    };

    const { data: updated, error: updateErr } = await supabase
      .from("enrollments")
      .update(patch)
      .eq("id", enrollment.id)
      .eq("lessons_completed", enrollment.lessons_completed) // optimistic lock
      .select("id");
    if (updateErr) throw dbError(updateErr);

    if (updated?.length) {
      // Compensating action in case a later step fails.
      const undo = () =>
        supabase
          .from("enrollments")
          .update({
            lessons_completed: enrollment.lessons_completed,
            lessons_remaining: enrollment.lessons_remaining,
            status: "ACTIVE",
            completed_at: null,
          })
          .eq("id", enrollment.id);
      return { lessonsRemaining: nextRemaining, courseCompleted, undo };
    }
    // Someone else changed the row between our read and write — re-read and retry.
  }

  throw new AppError(409, "Course quota is being updated elsewhere. Please retry.", "QUOTA_CONFLICT");
}

export async function submitLessonProgress(user, lessonId, payload) {
  const instructor = await requireInstructorProfile(user);
  const lesson = await getOwnLesson(instructor, lessonId);
  const now = new Date();

  if (lesson.status === "COMPLETED") {
    throw new AppError(409, "This lesson is already completed.", "ALREADY_LOGGED");
  }
  if (!["SCHEDULED", "IN_PROGRESS"].includes(lesson.status)) {
    throw new AppError(409, `Cannot log notes for a ${lesson.status} lesson.`, "INVALID_STATUS");
  }
  if (!evaluateCanLogNotes(lesson, now)) {
    throw new AppError(409, "This lesson has not started yet — notes can be logged once it begins.", "TOO_EARLY");
  }

  // Overall rating = rounded average of the skills that were actually rated.
  // "Not practised" skills are stored as NULL and excluded from every average.
  const rated = SKILLS.map(([key, label]) => ({ key, label, score: payload[key] })).filter(
    (s) => typeof s.score === "number"
  );
  if (rated.length === 0) {
    throw new AppError(400, "Rate at least one skill that was practised.", "VALIDATION_ERROR");
  }
  const overallRating = Math.round(rated.reduce((sum, s) => sum + s.score, 0) / rated.length);

  // --- Pseudo-transaction: every completed step registers an undo, replayed on failure. ---
  const undoStack = [];
  try {
    // Step 1 — claim the lesson. The status filter makes this atomic: if two requests race,
    // only one update matches and the other gets 0 rows.
    const { data: claimed, error: claimErr } = await supabase
      .from("lessons")
      .update({ status: "COMPLETED", updated_at: now.toISOString() })
      .eq("id", lesson.id)
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .select("id");
    if (claimErr) throw dbError(claimErr);
    if (!claimed?.length) {
      throw new AppError(409, "This lesson was already completed or changed.", "ALREADY_LOGGED");
    }
    undoStack.push(() =>
      supabase.from("lessons").update({ status: lesson.status }).eq("id", lesson.id)
    );

    // Step 2 — save the skill ratings (lesson_id is UNIQUE, so a duplicate fails here too).
    const { data: progress, error: insertErr } = await supabase
      .from("lesson_progress")
      .insert({
        lesson_id: lesson.id,
        learner_id: lesson.learner_id,
        instructor_id: instructor.id,
        ...Object.fromEntries(SKILLS.map(([key]) => [key, payload[key] ?? null])),
        overall_rating: overallRating,
        skills_practised: rated.map((s) => s.label),
        instructor_notes: payload.instructor_notes?.trim() || null,
        next_lesson_focus: payload.next_lesson_focus?.trim() || null,
      })
      .select("id, overall_rating, skills_practised")
      .single();
    if (insertErr) {
      if (insertErr.code === "23505") {
        throw new AppError(409, "Progress was already logged for this lesson.", "ALREADY_LOGGED");
      }
      throw dbError(insertErr);
    }
    undoStack.push(() => supabase.from("lesson_progress").delete().eq("id", progress.id));

    // Step 3 — count the lesson against the course quota.
    const quota = await consumeCourseQuota(lesson);
    if (quota.undo) undoStack.push(quota.undo);

    // Step 4 (best effort) — refresh the learner's test-day car. A failure here is harmless.
    try {
      await recomputePrimaryVehicle(lesson.learner_id);
    } catch (err) {
      console.error("[instructor] primary vehicle update failed:", err);
    }

    // Tell only the learner, their parent and the office — never other learners.
    const audience = lessonAudienceUserIds(lesson);
    await notifyUsers(audience, {
      title: "Lesson completed",
      message: `Your instructor logged today's lesson (${overallRating}/5).${
        quota.lessonsRemaining !== null ? ` ${quota.lessonsRemaining} lesson(s) left in your course.` : ""
      }`,
      category: "LESSON",
    });
    wsManager.broadcastEvent(
      "lesson.completed",
      {
        lesson_id: lesson.id,
        learner_id: lesson.learner_id,
        overall_rating: overallRating,
        lessons_remaining: quota.lessonsRemaining,
      },
      { targetRoles: ["ADMIN", "STAFF"], targetUserIds: audience }
    );

    return {
      lesson_status: "COMPLETED",
      overall_rating: overallRating,
      lessons_remaining: quota.lessonsRemaining,
      course_completed: quota.courseCompleted,
    };
  } catch (err) {
    // Roll back in reverse order so the lesson returns to its previous, consistent state.
    for (const undo of undoStack.reverse()) {
      try {
        await undo();
      } catch (undoErr) {
        console.error("[instructor] rollback step failed:", undoErr);
      }
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Learner lookup & history (any instructor may view any learner — needed when substituting)
// ---------------------------------------------------------------------------

/** Removes characters that have special meaning inside a PostgREST `or()` filter. */
function sanitizeSearchTerm(text) {
  return text.replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
}

/** Picks the enrollment to show: the ACTIVE one, otherwise the most recent. */
function pickCurrentEnrollment(enrollments = []) {
  return enrollments.find((e) => e.status === "ACTIVE") || enrollments[0] || null;
}

export async function searchLearners(queryText = "") {
  const term = sanitizeSearchTerm(queryText);

  // Step 1 — resolve matching learner user ids (filter BEFORE limiting, so results are correct).
  let userIds = null;
  if (term) {
    const { data: users, error } = await supabase
      .from("users")
      .select("id")
      .eq("role", "LEARNER")
      .or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`)
      .limit(30);
    if (error) throw dbError(error);
    userIds = (users || []).map((u) => u.id);
    if (userIds.length === 0) return [];
  }

  // Step 2 — load those learners with their enrollment.
  let query = supabase
    .from("learners")
    .select(
      `id, created_at,
       user:users!learners_user_id_fkey ( full_name, phone ),
       enrollments ( status, lessons_completed, lessons_remaining, created_at, course:courses ( name ) )`
    )
    .order("created_at", { ascending: false })
    .limit(30);
  if (userIds) query = query.in("user_id", userIds);

  const { data: learners, error } = await query;
  if (error) throw dbError(error);
  if (!learners?.length) return [];

  // Step 3 — latest overall rating per learner (one query for all, not one per learner).
  const { data: ratings, error: ratingErr } = await supabase
    .from("lesson_progress")
    .select("learner_id, overall_rating, created_at")
    .in("learner_id", learners.map((l) => l.id))
    .order("created_at", { ascending: false });
  if (ratingErr) throw dbError(ratingErr);

  const latestRating = new Map();
  for (const r of ratings || []) {
    if (!latestRating.has(r.learner_id)) latestRating.set(r.learner_id, r.overall_rating);
  }

  return learners.map((l) => {
    const enrollment = pickCurrentEnrollment(
      [...(l.enrollments || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    );
    return {
      learner_id: l.id,
      full_name: l.user?.full_name || "Learner",
      phone: l.user?.phone || "",
      course_name: enrollment?.course?.name || "No active course",
      lessons_completed: enrollment?.lessons_completed || 0,
      lessons_remaining: enrollment?.lessons_remaining || 0,
      latest_rating: latestRating.get(l.id) ?? null,
    };
  });
}

export async function getLearnerHistory(learnerId) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select(
      `id,
       user:users!learners_user_id_fkey ( full_name, phone ),
       enrollments ( status, lessons_completed, lessons_remaining, created_at, course:courses ( name ) )`
    )
    .eq("id", learnerId)
    .maybeSingle();
  if (error) throw dbError(error);
  if (!learner) throw new AppError(404, "Learner not found.", "NOT_FOUND");

  const [progressRes, quizRes] = await Promise.all([
    supabase
      .from("lesson_progress")
      .select(
        `id, lesson_id, ${SKILLS.map(([key]) => key).join(", ")}, overall_rating,
         skills_practised, instructor_notes, next_lesson_focus, created_at,
         instructor:instructors ( user:users!instructors_user_id_fkey ( full_name ) )`
      )
      .eq("learner_id", learnerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("quiz_attempts")
      .select("score_percent, passed, attempted_at")
      .eq("learner_id", learnerId)
      .order("attempted_at", { ascending: false })
      .limit(10),
  ]);
  if (progressRes.error) throw dbError(progressRes.error);
  if (quizRes.error) throw dbError(quizRes.error);

  // Newest first, so slice(0, N) = the N most recent lessons.
  const logs = (progressRes.data || []).map((row) => ({
    id: row.id,
    lesson_id: row.lesson_id,
    instructor_name: row.instructor?.user?.full_name || "Instructor",
    ...Object.fromEntries(SKILLS.map(([key]) => [key, row[key]])),
    overall_rating: row.overall_rating,
    skills_practised: row.skills_practised || [],
    instructor_notes: row.instructor_notes,
    next_lesson_focus: row.next_lesson_focus,
    created_at: row.created_at,
  }));

  // Average per skill over ALL lessons (for the overview) …
  const averageOf = (values) =>
    values.length ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)) : null;
  const scoresFor = (key, rows) => rows.map((l) => l[key]).filter((v) => typeof v === "number");

  const skillAverages = {};
  const weakSkills = [];
  for (const [key, label] of SKILLS) {
    skillAverages[key] = averageOf(scoresFor(key, logs));

    // … but flag weak skills using only RECENT lessons, so a learner who has improved
    // is not branded "weak" forever because of their first lessons.
    const recentAverage = averageOf(scoresFor(key, logs.slice(0, WEAK_SKILL_WINDOW)));
    if (recentAverage !== null && recentAverage < WEAK_SKILL_THRESHOLD) weakSkills.push(label);
  }

  // Quiz readiness: every one of the last few attempts must reach the pass mark.
  const attempts = quizRes.data || [];
  const recentAttempts = attempts.slice(0, QUIZ_READY_WINDOW).map((a) => Number(a.score_percent || 0));
  const quizReady =
    recentAttempts.length >= 2 && recentAttempts.every((score) => score >= QUIZ_READY_PERCENT);
  const bestQuizScore = attempts.length ? Math.max(...attempts.map((a) => Number(a.score_percent || 0))) : null;

  const enrollment = pickCurrentEnrollment(
    [...(learner.enrollments || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  );

  return {
    learner_id: learner.id,
    full_name: learner.user?.full_name || "Learner",
    phone: learner.user?.phone || "",
    course_name: enrollment?.course?.name || "No active course",
    lessons_completed: enrollment?.lessons_completed || 0,
    lessons_remaining: enrollment?.lessons_remaining || 0,
    skill_averages: skillAverages,
    weak_skills: weakSkills,
    best_quiz_score: bestQuizScore,
    quiz_ready: quizReady,
    logs,
  };
}

// ---------------------------------------------------------------------------
// Vehicle breakdown
// ---------------------------------------------------------------------------

/**
 * Lists the fleet, with the vehicles this instructor is teaching in today first —
 * those are the ones most likely to break down under them.
 */
export async function listInstructorVehicles(user) {
  // Fetch fleet list and instructor profile in parallel.
  const [vehiclesRes, instructor] = await Promise.all([
    supabase
      .from("vehicles")
      .select("id, code, registration_no, model_name, vehicle_kind, status")
      .order("code", { ascending: true }),
    getInstructorProfile(user.id),
  ]);
  if (vehiclesRes.error) throw dbError(vehiclesRes.error);
  const data = vehiclesRes.data;

  const assignedToday = new Set();
  if (instructor) {
    const today = getIstDayRange();
    const { data: lessons } = await supabase
      .from("lessons")
      .select("vehicle_id")
      .eq("instructor_id", instructor.id)
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .gte("start_time", today.start.toISOString())
      .lt("start_time", today.end.toISOString());
    (lessons || []).forEach((l) => assignedToday.add(l.vehicle_id));
  }

  return (data || [])
    .map((v) => ({ ...v, assigned_today: assignedToday.has(v.id) }))
    .sort((a, b) => Number(b.assigned_today) - Number(a.assigned_today) || a.code.localeCompare(b.code));
}

export async function reportVehicleBreakdown(user, vehicleId, { location, description }) {
  const { data: vehicle, error: vehicleErr } = await supabase
    .from("vehicles")
    .select("id, code, registration_no, status")
    .eq("id", vehicleId)
    .maybeSingle();
  if (vehicleErr) throw dbError(vehicleErr);
  if (!vehicle) throw new AppError(404, "Vehicle not found.", "NOT_FOUND");

  const previousStatus = vehicle.status;
  if (previousStatus === "BREAKDOWN") {
    throw new AppError(409, `${vehicle.code} is already reported as broken down.`, "ALREADY_REPORTED");
  }

  const now = new Date();
  const cleanLocation = location.trim();
  const cleanDescription = description.trim();

  // Conditional update guards against two instructors reporting the same car at once.
  const { data: flagged, error: flagErr } = await supabase
    .from("vehicles")
    .update({ status: "BREAKDOWN", updated_at: now.toISOString() })
    .eq("id", vehicle.id)
    .neq("status", "BREAKDOWN")
    .select("id");
  if (flagErr) throw dbError(flagErr);
  if (!flagged?.length) {
    throw new AppError(409, `${vehicle.code} was just reported by someone else.`, "ALREADY_REPORTED");
  }

  // Keep the vehicle flag and the incident log consistent: if the log fails, un-flag the car.
  const { data: log, error: logErr } = await supabase
    .from("vehicle_logs")
    .insert({
      vehicle_id: vehicle.id,
      reported_by_user_id: user.id,
      log_kind: "BREAKDOWN",
      amount: 0,
      location: cleanLocation,
      description: cleanDescription,
      is_resolved: false,
      occurred_at: now.toISOString(),
    })
    .select("id")
    .single();
  if (logErr) {
    await supabase.from("vehicles").update({ status: previousStatus }).eq("id", vehicle.id);
    throw dbError(logErr);
  }

  // Every lesson that planned to use this car needs a new one — and its learner needs to know.
  const { data: affected, error: affectedErr } = await supabase
    .from("lessons")
    .select(
      `id, status, start_time,
       learner:learners ( user_id, parent_user_id, user:users!learners_user_id_fkey ( full_name ) )`
    )
    .eq("vehicle_id", vehicle.id)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .gte("end_time", now.toISOString())
    .order("start_time", { ascending: true });
  if (affectedErr) throw dbError(affectedErr);

  const affectedLessons = (affected || []).map((l) => ({
    lesson_id: l.id,
    learner_name: l.learner?.user?.full_name || "Learner",
    start_time: l.start_time,
  }));
  const affectedAudience = (affected || []).flatMap(lessonAudienceUserIds);

  await notifyRoles(["ADMIN", "STAFF"], {
    title: `${vehicle.code} broke down`,
    message: `${user.full_name} reported at ${cleanLocation}: ${cleanDescription}. ${affectedLessons.length} lesson(s) need another vehicle.`,
    category: "BREAKDOWN",
  });
  await notifyUsers(affectedAudience, {
    title: "Vehicle change possible for your lesson",
    message: `${vehicle.code} is unavailable. The school is arranging another vehicle and will confirm shortly.`,
    category: "BREAKDOWN",
  });

  wsManager.broadcastEvent(
    "vehicle.breakdown",
    {
      vehicle_id: vehicle.id,
      vehicle_code: vehicle.code,
      registration_no: vehicle.registration_no,
      reported_by: user.full_name,
      location: cleanLocation,
      description: cleanDescription,
      affected_lessons_count: affectedLessons.length,
    },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: affectedAudience }
  );

  return {
    log_id: log.id,
    vehicle_id: vehicle.id,
    vehicle_code: vehicle.code,
    affected_lessons_count: affectedLessons.length,
    affected_lessons: affectedLessons.slice(0, 20),
  };
}

// ---------------------------------------------------------------------------
// Payroll (read-only for instructors; Admin generates the official records)
// ---------------------------------------------------------------------------

export async function getInstructorPayroll(user) {
  const instructor = await getInstructorProfile(user.id);
  if (!instructor) return { hourly_rate: 0, current_month: null, records: [] };

  const month = getIstMonthRange();
  const hourlyRate = Number(instructor.hourly_rate || 0);

  // Fetch running-month completed lessons and saved payroll history in parallel.
  const [completedRes, recordsRes] = await Promise.all([
    supabase
      .from("lessons")
      .select("duration_mins")
      .eq("instructor_id", instructor.id)
      .eq("status", "COMPLETED")
      .gte("start_time", month.start.toISOString())
      .lt("start_time", month.end.toISOString()),
    supabase
      .from("instructor_payroll")
      .select("id, period_month, total_lessons, total_hours, hourly_rate, gross_pay, deductions, net_pay, status, paid_at")
      .eq("instructor_id", instructor.id)
      .order("period_month", { ascending: false }),
  ]);
  if (completedRes.error) throw dbError(completedRes.error);
  if (recordsRes.error) throw dbError(recordsRes.error);

  const completed = completedRes.data || [];
  const totalMinutes = completed.reduce((sum, r) => sum + (Number(r.duration_mins) || 0), 0);
  const totalHours = Number((totalMinutes / 60).toFixed(2));
  const records = recordsRes.data || [];

  return {
    hourly_rate: hourlyRate,
    current_month: {
      period_month: month.key,
      total_lessons: (completed || []).length,
      total_hours: totalHours,
      hourly_rate: hourlyRate,
      estimated_gross: Number((totalHours * hourlyRate).toFixed(2)),
    },
    records: records || [],
  };
}
