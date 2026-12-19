// Types for the Parent Portal (Vrindha).
// Field names match the exact column names in database/schema.sql.

export interface LinkedChildSummary {
  learner_id: string;
  full_name: string;
  lessons_completed: number;
  lessons_remaining: number;
  balance_due_inr: number;
  licence_stage: string | null;
}

export interface ParentAttendanceSummary {
  total: number;
  attended: number;
  scheduled: number;
  cancelled: number;
  late_cancelled: number;
  no_show?: number;
  missed?: number;
}

export interface ParentUpcomingLesson {
  id: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  lesson_kind: string;
  status: string;
  instructor_name: string;
  vehicle_code: string;
  vehicle_model: string;
}

export interface ParentDashboardChild {
  learner_id: string;
  full_name: string;
  phone: string;
  email: string;
  kyc_verified: boolean;
  course_name: string | null;
  enrollment_status: string | null;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  upcoming_lesson: ParentUpcomingLesson | null;
  attendance_summary: {
    total: number;
    attended: number;
    scheduled: number;
    cancelled: number;
    late_cancelled: number;
    no_show: number;
  };
  licence_stage: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  total_paid: number;
  balance_due: number;
}

export interface ParentDashboardResponse {
  children: ParentDashboardChild[];
}

export interface ParentLearnerProfile {
  learner_id: string;
  full_name: string;
  email: string;
  phone: string;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  date_of_birth: string | null;
  address: string | null;
  pickup_address: string | null;
  needs_pickup: boolean;
  prefers_female_instructor: boolean;
  has_existing_ll: boolean;
  kyc_verified: boolean;
  enrollment_signed_at: string | null;
  joined_at: string;
  primary_vehicle: {
    id?: string;
    code: string;
    model_name: string;
    registration_no: string;
    vehicle_kind: "CAR" | "SCOOTER";
  } | null;
  enrollment: {
    id: string;
    status: string;
    total_lessons: number;
    lessons_completed: number;
    lessons_remaining: number;
    start_date: string;
    completed_at: string | null;
    course_name: string;
    course_code: string;
    vehicle_kind: "CAR" | "SCOOTER" | null;
    lesson_duration_mins: number | null;
    includes_pickup: boolean;
    includes_licence_support: boolean;
  } | null;
  assigned_instructor: {
    id: string;
    full_name: string;
    phone: string;
    shift: string;
  } | null;
}

export interface ParentLearnerProfileResponse {
  profiles: ParentLearnerProfile[];
}

export interface ParentScheduleLesson {
  id: string;
  learner_id: string;
  learner_name: string;
  instructor_name: string;
  instructor_phone: string;
  vehicle_code: string;
  vehicle_model: string;
  vehicle_kind: "CAR" | "SCOOTER" | null;
  lesson_kind: string;
  status: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
  pickup_address: string | null;
  cancellation_reason: string | null;
}

export interface ParentScheduleResponse {
  upcoming: ParentScheduleLesson[];
  past: ParentScheduleLesson[];
  lessons: ParentScheduleLesson[];
}

export interface ParentAttendanceLesson {
  id: string;
  learner_id: string;
  learner_name: string;
  instructor_name: string;
  vehicle_code: string;
  lesson_kind: string;
  status: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  cancelled_at: string | null;
  cancellation_reason: string | null;
}

export interface ParentAttendanceResponse {
  summary: {
    total: number;
    attended: number;
    scheduled: number;
    missed: number;
    cancelled: number;
    late_cancelled: number;
  };
  lessons: ParentAttendanceLesson[];
}

export interface ParentProgressFeedback {
  id: string;
  lesson_id: string;
  learner_id: string;
  learner_name: string;
  instructor_name: string;
  lesson_date: string;
  lesson_kind: string;
  steering_score: number | null;
  clutch_control_score: number | null;
  gear_shifting_score: number | null;
  reverse_parking_score: number | null;
  hill_start_score: number | null;
  traffic_rules_score: number | null;
  overall_rating: number;
  skills_practised: string[];
  instructor_notes: string | null;
  next_lesson_focus: string | null;
  created_at: string;
}

export interface ParentQuizAttempt {
  id: string;
  learner_id: string;
  total_questions: number;
  correct_answers: number;
  score_percent: number;
  passed: boolean;
  duration_seconds: number;
  attempted_at: string;
}

export interface ParentProgressResponse {
  summary: {
    lessons_completed: number;
    lessons_remaining: number;
    total_lessons: number;
    average_rating: number;
    total_feedback_entries: number;
    quiz_attempts_count: number;
    quiz_best_score: number | null;
    quiz_passed: boolean;
  };
  feedback: ParentProgressFeedback[];
  quiz_attempts: ParentQuizAttempt[];
}

export interface ParentLicenceItem {
  id: string;
  learner_id: string;
  learner_name: string;
  course_name: string | null;
  stage: string;
  rto_office: string;
  ll_application_no: string | null;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  days_until_ll_expiry: number | null;
  dl_test_date: string | null;
  test_vehicle: {
    code: string;
    model_name: string;
    registration_no: string;
  } | null;
  dl_number: string | null;
  attempt_count: number;
  notes: string | null;
  updated_at: string;
}

export interface ParentLicenceResponse {
  licences: ParentLicenceItem[];
}

export interface ParentInvoiceItem {
  id: string;
  invoice_number: string;
  learner_id: string;
  learner_name: string;
  course_name: string | null;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  due_date: string | null;
  created_at: string;
}

export interface ParentPaymentReceipt {
  id: string;
  invoice_id: string;
  invoice_number: string;
  learner_name: string;
  amount: number;
  method: "CASH" | "CARD" | "UPI";
  reference_no: string | null;
  paid_at: string;
}

export interface ParentPaymentsResponse {
  summary: {
    total_invoiced: number;
    total_paid: number;
    balance_due: number;
  };
  invoices: ParentInvoiceItem[];
  payments: ParentPaymentReceipt[];
}
