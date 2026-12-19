// Vrindha (Parent Portal) — Supabase queries & strict parent-child ownership guard.
// Every query is strictly scoped to learners linked to req.user.id (parent_user_id).
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

// Strict ownership guard: confirms the requested learner belongs to this parent.
export async function verifyParentOwnsLearner(parentUserId, learnerId) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, user_id, parent_user_id")
    .eq("id", learnerId)
    .eq("parent_user_id", parentUserId)
    .maybeSingle();

  if (error) {
    if (error.code === "22P02") {
      throw new AppError(400, "Invalid learner ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }
  if (!learner) {
    throw new AppError(403, "You are not authorized to view this learner's records", "FORBIDDEN");
  }
  return learner;
}

// Helper: returns authorized learner ID(s) scoped strictly to parentUserId.
async function resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId = "") {
  if (requestedLearnerId && String(requestedLearnerId).trim() !== "") {
    const owned = await verifyParentOwnsLearner(
      parentUserId,
      String(requestedLearnerId).trim()
    );
    return [owned.id];
  }

  const { data, error } = await supabase
    .from("learners")
    .select("id")
    .eq("parent_user_id", parentUserId)
    .order("created_at", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  return (data || []).map((row) => row.id);
}

// Existing endpoint: compact summary list of linked children for selectors.
export async function listLinkedChildren(parentUserId) {
  const { data: learners, error } = await supabase
    .from("learners")
    .select(`
      id,
      user:users!learners_user_id_fkey ( full_name ),
      enrollments ( lessons_completed, lessons_remaining, status ),
      invoices ( balance_due ),
      licence_applications ( stage )
    `)
    .eq("parent_user_id", parentUserId);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return (learners || []).map((learner) => {
    const activeEnrollment = (learner.enrollments || []).find((e) => e.status === "ACTIVE");
    const balanceDue = (learner.invoices || []).reduce((s, r) => s + Number(r.balance_due || 0), 0);
    const latestLicence = (learner.licence_applications || [])[0];

    return {
      learner_id: learner.id,
      full_name: learner.user?.full_name || "Learner",
      lessons_completed: activeEnrollment?.lessons_completed || 0,
      lessons_remaining: activeEnrollment?.lessons_remaining || 0,
      balance_due_inr: Number(balanceDue.toFixed(2)),
      licence_stage: latestLicence?.stage || null,
    };
  });
}

// ============================================================================
// 1. DASHBOARD (GET /api/v1/parent/dashboard)
// ============================================================================
export async function getParentDashboard(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return { children: [] };
  }

  const nowMs = Date.now();

  const [learnersRes, lessonsRes] = await Promise.all([
    supabase
      .from("learners")
      .select(`
        id, kyc_verified, needs_pickup, pickup_address,
        user:users!learners_user_id_fkey ( id, full_name, phone, email ),
        enrollments ( id, status, total_lessons, lessons_completed, lessons_remaining, course:courses ( name, code ) ),
        invoices ( total_amount, amount_paid, balance_due, status ),
        licence_applications ( id, stage, dl_eligible_date, ll_expiry_date, dl_test_date )
      `)
      .in("id", learnerIds)
      .eq("parent_user_id", parentUserId)
      .order("created_at", { ascending: true }),
    supabase
      .from("lessons")
      .select(`
        id, learner_id, start_time, end_time, duration_mins, lesson_kind, status,
        instructor:instructors ( user:users!instructors_user_id_fkey ( full_name ) ),
        vehicle:vehicles ( code, model_name )
      `)
      .in("learner_id", learnerIds)
      .order("start_time", { ascending: true }),
  ]);

  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  const allLessons = lessonsRes.data || [];

  const children = (learnersRes.data || []).map((learner) => {
    const enrollments = learner.enrollments || [];
    const activeEnrollment =
      enrollments.find((e) => e.status === "ACTIVE") || enrollments[0] || null;

    const invoices = learner.invoices || [];
    const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.amount_paid || 0), 0);
    const balanceDue = invoices.reduce((sum, inv) => sum + Number(inv.balance_due || 0), 0);

    const latestLicence = (learner.licence_applications || [])[0] || null;

    const childLessons = allLessons.filter((l) => l.learner_id === learner.id);
    const upcomingLesson =
      childLessons.find(
        (l) =>
          (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
          new Date(l.start_time).getTime() >= nowMs
      ) || null;

    const attended = childLessons.filter((l) => l.status === "COMPLETED").length;
    const scheduled = childLessons.filter(
      (l) => l.status === "SCHEDULED" || l.status === "IN_PROGRESS"
    ).length;
    const cancelled = childLessons.filter((l) => l.status === "CANCELLED").length;
    const lateCancelled = childLessons.filter((l) => l.status === "LATE_CANCELLED").length;
    const noShow = childLessons.filter((l) => l.status === "NO_SHOW").length;

    return {
      learner_id: learner.id,
      full_name: learner.user?.full_name || "Learner",
      phone: learner.user?.phone || "",
      email: learner.user?.email || "",
      kyc_verified: Boolean(learner.kyc_verified),
      course_name: activeEnrollment?.course?.name || null,
      enrollment_status: activeEnrollment?.status || null,
      total_lessons: activeEnrollment?.total_lessons ?? 0,
      lessons_completed: activeEnrollment?.lessons_completed ?? 0,
      lessons_remaining: activeEnrollment?.lessons_remaining ?? 0,
      upcoming_lesson: upcomingLesson
        ? {
            id: upcomingLesson.id,
            start_time: upcomingLesson.start_time,
            end_time: upcomingLesson.end_time,
            duration_mins: upcomingLesson.duration_mins,
            lesson_kind: upcomingLesson.lesson_kind,
            status: upcomingLesson.status,
            instructor_name: upcomingLesson.instructor?.user?.full_name || "Instructor",
            vehicle_code: upcomingLesson.vehicle?.code || "",
            vehicle_model: upcomingLesson.vehicle?.model_name || "",
          }
        : null,
      attendance_summary: {
        total: childLessons.length,
        attended,
        scheduled,
        cancelled,
        late_cancelled: lateCancelled,
        no_show: noShow,
      },
      licence_stage: latestLicence?.stage || null,
      dl_eligible_date: latestLicence?.dl_eligible_date || null,
      ll_expiry_date: latestLicence?.ll_expiry_date || null,
      dl_test_date: latestLicence?.dl_test_date || null,
      total_paid: Number(totalPaid.toFixed(2)),
      balance_due: Number(balanceDue.toFixed(2)),
    };
  });

  return { children };
}

// ============================================================================
// 2. LEARNER PROFILE (GET /api/v1/parent/learner-profile)
// ============================================================================
export async function getLearnerProfiles(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return { profiles: [] };
  }

  const [learnersRes, lessonsRes] = await Promise.all([
    supabase
      .from("learners")
      .select(`
        id, date_of_birth, address, pickup_address, needs_pickup,
        prefers_female_instructor, has_existing_ll, kyc_verified,
        enrollment_signed_at, created_at,
        user:users!learners_user_id_fkey ( id, full_name, email, phone, gender ),
        primary_vehicle:vehicles ( id, code, model_name, registration_no, vehicle_kind ),
        enrollments (
          id, status, total_lessons, lessons_completed, lessons_remaining, start_date, completed_at,
          course:courses ( id, name, code, vehicle_kind, lesson_duration_mins, includes_pickup, includes_licence_support )
        )
      `)
      .in("id", learnerIds)
      .eq("parent_user_id", parentUserId)
      .order("created_at", { ascending: true }),
    supabase
      .from("lessons")
      .select(`
        learner_id, start_time, status,
        instructor:instructors ( id, shift, user:users!instructors_user_id_fkey ( full_name, phone ) ),
        vehicle:vehicles ( code, model_name, registration_no, vehicle_kind )
      `)
      .in("learner_id", learnerIds)
      .order("start_time", { ascending: false }),
  ]);

  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  const lessons = lessonsRes.data || [];

  const profiles = (learnersRes.data || []).map((learner) => {
    const enrollments = learner.enrollments || [];
    const activeEnrollment =
      enrollments.find((e) => e.status === "ACTIVE") || enrollments[0] || null;

    // Derive assigned instructor from the child's most recent scheduled or completed lesson.
    const latestLesson = lessons.find((l) => l.learner_id === learner.id) || null;

    return {
      learner_id: learner.id,
      full_name: learner.user?.full_name || "Learner",
      email: learner.user?.email || "",
      phone: learner.user?.phone || "",
      gender: learner.user?.gender || null,
      date_of_birth: learner.date_of_birth,
      address: learner.address,
      pickup_address: learner.pickup_address,
      needs_pickup: Boolean(learner.needs_pickup),
      prefers_female_instructor: Boolean(learner.prefers_female_instructor),
      has_existing_ll: Boolean(learner.has_existing_ll),
      kyc_verified: Boolean(learner.kyc_verified),
      enrollment_signed_at: learner.enrollment_signed_at,
      joined_at: learner.created_at,
      primary_vehicle: learner.primary_vehicle || latestLesson?.vehicle || null,
      enrollment: activeEnrollment
        ? {
            id: activeEnrollment.id,
            status: activeEnrollment.status,
            total_lessons: activeEnrollment.total_lessons,
            lessons_completed: activeEnrollment.lessons_completed,
            lessons_remaining: activeEnrollment.lessons_remaining,
            start_date: activeEnrollment.start_date,
            completed_at: activeEnrollment.completed_at,
            course_name: activeEnrollment.course?.name || "Course",
            course_code: activeEnrollment.course?.code || "",
            vehicle_kind: activeEnrollment.course?.vehicle_kind || null,
            lesson_duration_mins: activeEnrollment.course?.lesson_duration_mins || null,
            includes_pickup: Boolean(activeEnrollment.course?.includes_pickup),
            includes_licence_support: Boolean(activeEnrollment.course?.includes_licence_support),
          }
        : null,
      assigned_instructor: latestLesson?.instructor
        ? {
            id: latestLesson.instructor.id,
            full_name: latestLesson.instructor.user?.full_name || "Instructor",
            phone: latestLesson.instructor.user?.phone || "",
            shift: latestLesson.instructor.shift,
          }
        : null,
    };
  });

  return { profiles };
}

// ============================================================================
// 3. SCHEDULE (GET /api/v1/parent/schedule)
// ============================================================================
export async function getParentSchedule(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return { upcoming: [], past: [], lessons: [] };
  }

  const { data, error } = await supabase
    .from("lessons")
    .select(`
      id, learner_id, lesson_kind, status, start_time, end_time, duration_mins,
      pickup_required, pickup_address, cancellation_reason,
      learner:learners ( user:users!learners_user_id_fkey ( full_name ) ),
      instructor:instructors ( user:users!instructors_user_id_fkey ( full_name, phone ) ),
      vehicle:vehicles ( code, model_name, vehicle_kind )
    `)
    .in("learner_id", learnerIds)
    .order("start_time", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const nowMs = Date.now();
  const formatted = (data || []).map((row) => ({
    id: row.id,
    learner_id: row.learner_id,
    learner_name: row.learner?.user?.full_name || "Learner",
    instructor_name: row.instructor?.user?.full_name || "Instructor",
    instructor_phone: row.instructor?.user?.phone || "",
    vehicle_code: row.vehicle?.code || "",
    vehicle_model: row.vehicle?.model_name || "",
    vehicle_kind: row.vehicle?.vehicle_kind || null,
    lesson_kind: row.lesson_kind,
    status: row.status,
    start_time: row.start_time,
    end_time: row.end_time,
    duration_mins: row.duration_mins,
    pickup_required: Boolean(row.pickup_required),
    pickup_address: row.pickup_address,
    cancellation_reason: row.cancellation_reason,
  }));

  const upcoming = formatted.filter(
    (lesson) =>
      (lesson.status === "SCHEDULED" || lesson.status === "IN_PROGRESS") &&
      new Date(lesson.start_time).getTime() >= nowMs
  );
  const past = formatted
    .filter((lesson) => !upcoming.some((u) => u.id === lesson.id))
    .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());

  return { upcoming, past, lessons: formatted };
}

// ============================================================================
// 4. ATTENDANCE (GET /api/v1/parent/attendance)
// ============================================================================
export async function getParentAttendance(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return {
      summary: { total: 0, attended: 0, scheduled: 0, missed: 0, cancelled: 0, late_cancelled: 0 },
      lessons: [],
    };
  }

  const { data, error } = await supabase
    .from("lessons")
    .select(`
      id, learner_id, lesson_kind, status, start_time, end_time, duration_mins,
      cancelled_at, cancellation_reason,
      learner:learners ( user:users!learners_user_id_fkey ( full_name ) ),
      instructor:instructors ( user:users!instructors_user_id_fkey ( full_name ) ),
      vehicle:vehicles ( code, model_name )
    `)
    .in("learner_id", learnerIds)
    .order("start_time", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const lessons = (data || []).map((row) => ({
    id: row.id,
    learner_id: row.learner_id,
    learner_name: row.learner?.user?.full_name || "Learner",
    instructor_name: row.instructor?.user?.full_name || "Instructor",
    vehicle_code: row.vehicle?.code || "",
    lesson_kind: row.lesson_kind,
    status: row.status,
    start_time: row.start_time,
    end_time: row.end_time,
    duration_mins: row.duration_mins,
    cancelled_at: row.cancelled_at,
    cancellation_reason: row.cancellation_reason,
  }));

  const attended = lessons.filter((l) => l.status === "COMPLETED").length;
  const scheduled = lessons.filter(
    (l) => l.status === "SCHEDULED" || l.status === "IN_PROGRESS"
  ).length;
  const missed = lessons.filter((l) => l.status === "NO_SHOW").length;
  const cancelled = lessons.filter((l) => l.status === "CANCELLED").length;
  const lateCancelled = lessons.filter((l) => l.status === "LATE_CANCELLED").length;

  return {
    summary: {
      total: lessons.length,
      attended,
      scheduled,
      missed,
      cancelled,
      late_cancelled: lateCancelled,
    },
    lessons,
  };
}

// ============================================================================
// 5. PROGRESS (GET /api/v1/parent/progress)
// ============================================================================
export async function getParentProgress(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return {
      summary: {
        lessons_completed: 0,
        lessons_remaining: 0,
        total_lessons: 0,
        average_rating: 0,
        total_feedback_entries: 0,
        quiz_attempts_count: 0,
        quiz_best_score: null,
        quiz_passed: false,
      },
      feedback: [],
      quiz_attempts: [],
    };
  }

  const [enrollmentsRes, progressRes, quizRes] = await Promise.all([
    supabase
      .from("enrollments")
      .select("learner_id, status, total_lessons, lessons_completed, lessons_remaining")
      .in("learner_id", learnerIds),
    supabase
      .from("lesson_progress")
      .select(`
        id, lesson_id, learner_id,
        steering_score, clutch_control_score, gear_shifting_score,
        reverse_parking_score, hill_start_score, traffic_rules_score,
        overall_rating, skills_practised, instructor_notes, next_lesson_focus, created_at,
        learner:learners ( user:users!learners_user_id_fkey ( full_name ) ),
        instructor:instructors ( user:users!instructors_user_id_fkey ( full_name ) ),
        lesson:lessons ( start_time, lesson_kind )
      `)
      .in("learner_id", learnerIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("quiz_attempts")
      .select("id, learner_id, total_questions, correct_answers, score_percent, passed, duration_seconds, attempted_at")
      .in("learner_id", learnerIds)
      .order("attempted_at", { ascending: false }),
  ]);

  if (enrollmentsRes.error) throw new AppError(500, enrollmentsRes.error.message, "DB_ERROR");
  if (progressRes.error) throw new AppError(500, progressRes.error.message, "DB_ERROR");
  if (quizRes.error) throw new AppError(500, quizRes.error.message, "DB_ERROR");

  const enrollments = enrollmentsRes.data || [];
  const lessonsCompleted = enrollments.reduce((s, e) => s + Number(e.lessons_completed || 0), 0);
  const lessonsRemaining = enrollments.reduce((s, e) => s + Number(e.lessons_remaining || 0), 0);
  const totalLessons = enrollments.reduce((s, e) => s + Number(e.total_lessons || 0), 0);

  const feedback = (progressRes.data || []).map((row) => ({
    id: row.id,
    lesson_id: row.lesson_id,
    learner_id: row.learner_id,
    learner_name: row.learner?.user?.full_name || "Learner",
    instructor_name: row.instructor?.user?.full_name || "Instructor",
    lesson_date: row.lesson?.start_time || row.created_at,
    lesson_kind: row.lesson?.lesson_kind || "REGULAR",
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

  const averageRating =
    feedback.length > 0
      ? Number(
          (
            feedback.reduce((sum, item) => sum + Number(item.overall_rating || 0), 0) /
            feedback.length
          ).toFixed(1)
        )
      : 0;

  const quizAttempts = quizRes.data || [];
  const quizBestScore =
    quizAttempts.length > 0
      ? Math.max(...quizAttempts.map((q) => Number(q.score_percent || 0)))
      : null;
  const quizPassed = quizAttempts.some((q) => Boolean(q.passed));

  return {
    summary: {
      lessons_completed: lessonsCompleted,
      lessons_remaining: lessonsRemaining,
      total_lessons: totalLessons,
      average_rating: averageRating,
      total_feedback_entries: feedback.length,
      quiz_attempts_count: quizAttempts.length,
      quiz_best_score: quizBestScore,
      quiz_passed: quizPassed,
    },
    feedback,
    quiz_attempts: quizAttempts,
  };
}

// ============================================================================
// 6. LICENCE (GET /api/v1/parent/licence)
// ============================================================================
export async function getParentLicences(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return { licences: [] };
  }

  const { data, error } = await supabase
    .from("licence_applications")
    .select(`
      id, learner_id, enrollment_id, stage, rto_office,
      ll_application_no, ll_number, ll_issue_date, dl_eligible_date,
      ll_expiry_date, dl_test_date, dl_number, attempt_count, notes, updated_at,
      learner:learners ( user:users!learners_user_id_fkey ( full_name ) ),
      enrollment:enrollments ( course:courses ( name, code ) ),
      test_vehicle:vehicles ( code, model_name, registration_no )
    `)
    .in("learner_id", learnerIds)
    .order("updated_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const todayMs = new Date().setHours(0, 0, 0, 0);

  const licences = (data || []).map((row) => {
    let daysUntilExpiry = null;
    if (row.ll_expiry_date) {
      const expiryMs = new Date(row.ll_expiry_date).getTime();
      if (!Number.isNaN(expiryMs)) {
        daysUntilExpiry = Math.ceil((expiryMs - todayMs) / (1000 * 60 * 60 * 24));
      }
    }

    return {
      id: row.id,
      learner_id: row.learner_id,
      learner_name: row.learner?.user?.full_name || "Learner",
      course_name: row.enrollment?.course?.name || null,
      stage: row.stage,
      rto_office: row.rto_office,
      ll_application_no: row.ll_application_no,
      ll_number: row.ll_number,
      ll_issue_date: row.ll_issue_date,
      dl_eligible_date: row.dl_eligible_date,
      ll_expiry_date: row.ll_expiry_date,
      days_until_ll_expiry: daysUntilExpiry,
      dl_test_date: row.dl_test_date,
      test_vehicle: row.test_vehicle || null,
      dl_number: row.dl_number,
      attempt_count: row.attempt_count,
      notes: row.notes,
      updated_at: row.updated_at,
    };
  });

  return { licences };
}

// ============================================================================
// 7. PAYMENTS (GET /api/v1/parent/payments)
// ============================================================================
export async function getParentPayments(parentUserId, requestedLearnerId = "") {
  const learnerIds = await resolveAuthorizedLearnerIds(parentUserId, requestedLearnerId);
  if (learnerIds.length === 0) {
    return {
      summary: { total_invoiced: 0, total_paid: 0, balance_due: 0 },
      invoices: [],
      payments: [],
    };
  }

  const { data, error } = await supabase
    .from("invoices")
    .select(`
      id, invoice_number, learner_id,
      school_fee, cgst_amount, sgst_amount, govt_rto_fee,
      total_amount, amount_paid, balance_due, status, due_date, created_at,
      learner:learners ( user:users!learners_user_id_fkey ( full_name ) ),
      enrollment:enrollments ( course:courses ( name, code ) ),
      payments ( id, invoice_id, amount, method, reference_no, paid_at )
    `)
    .in("learner_id", learnerIds)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const invoices = (data || []).map((inv) => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    learner_id: inv.learner_id,
    learner_name: inv.learner?.user?.full_name || "Learner",
    course_name: inv.enrollment?.course?.name || null,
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
    payments: inv.payments || [],
  }));

  const payments = invoices
    .flatMap((inv) =>
      (inv.payments || []).map((payment) => ({
        id: payment.id,
        invoice_id: payment.invoice_id,
        invoice_number: inv.invoice_number,
        learner_name: inv.learner_name,
        amount: Number(payment.amount || 0),
        method: payment.method,
        reference_no: payment.reference_no,
        paid_at: payment.paid_at,
      }))
    )
    .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());

  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total_amount, 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.amount_paid, 0);
  const balanceDue = invoices.reduce((sum, inv) => sum + inv.balance_due, 0);

  return {
    summary: {
      total_invoiced: Number(totalInvoiced.toFixed(2)),
      total_paid: Number(totalPaid.toFixed(2)),
      balance_due: Number(balanceDue.toFixed(2)),
    },
    invoices,
    payments,
  };
}
