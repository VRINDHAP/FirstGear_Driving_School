export interface LearnerCourseInfo {
  id: string;
  code: string;
  name: string;
  vehicle_kind: "CAR" | "SCOOTER";
  school_fee: number;
  govt_rto_fee: number;
  total_lessons: number;
  lesson_duration_mins: number;
  includes_pickup: boolean;
  includes_theory: boolean;
  simulator_sessions: number;
  includes_licence_support: boolean;
  description: string | null;
}

export interface LessonPaymentAccess {
  total_lessons: number;
  unlocked_lessons: number;
  used_lessons: number;
  bookable_lessons_remaining: number;
  locked_lessons: number;
  overbooked_by?: number;
  has_overbooking_alert?: boolean;
  paid_ratio: number;
  paid_percent: number;
  payment_status: "PAID" | "PARTIAL" | "UNPAID";
  can_book: boolean;
  block_reason: string | null;
  block_message: string | null;
}

export interface LearnerEnrolledCourse {
  enrollment_id: string;
  status: string;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  extra_lessons_taken: number;
  start_date: string;
  payment_access?: LessonPaymentAccess;
  course: LearnerCourseInfo | null;
}

export interface LearnerPaymentSummary {
  has_invoice: boolean;
  latest_invoice_id: string | null;
  latest_invoice_number: string | null;
  due_date: string | null;
  is_overdue?: boolean;
  days_overdue?: number;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  gst_rate_percent: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  paid_percent: number;
  min_partial_amount: number;
  payment_status: "PAID" | "PARTIAL" | "UNPAID" | "NO_COURSE";
  lesson_access_status: "FULL_ACCESS" | "ACTIVE_PARTIAL" | "PAYMENT_REQUIRED" | "NO_COURSE";
}

export interface LearnerDashboardSummary {
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  kyc_verified: boolean;
  balance_due_inr: number;
  licence_stage: string | null;
  address: string | null;
  pickup_address: string | null;
  enrolled_courses: LearnerEnrolledCourse[];
  allowed_vehicle_kinds: ("CAR" | "SCOOTER")[];
  has_multiple_courses: boolean;
  available_courses: LearnerCourseInfo[];
  payment_summary: LearnerPaymentSummary;
}

export interface KycSummary {
  kyc_status: "VERIFIED" | "UNDER_REVIEW" | "INCOMPLETE";
  completed_count: number;
  total_required: number;
  completion_percent: number;
  missing_items: string[];
  checklist: { key: string; label: string; done: boolean }[];
}

export interface LearnerProfile {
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
  id_proof_url: string | null;
  address_proof_url: string | null;
  photo_url: string | null;
  digital_signature_url: string | null;
  enrollment_signed_at: string | null;
  kyc_verified: boolean;
  kyc_summary?: KycSummary;
}

export interface LearnerProfileUpdate {
  date_of_birth?: string | null;
  address?: string | null;
  pickup_address?: string | null;
  needs_pickup?: boolean;
  prefers_female_instructor?: boolean;
  has_existing_ll?: boolean;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
}

export interface LearnerLesson {
  id: string;
  lesson_kind: string;
  status: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
  pickup_address: string | null;
  is_extra_lesson: boolean;
  extra_fee_charged: number;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  vehicles: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
    vehicle_kind: string;
  } | null;
  instructors: {
    id: string;
    shift?: string;
    users: {
      full_name: string;
      phone: string;
      gender: string;
    } | null;
  } | null;
}

export interface LearnerPayment {
  id: string;
  amount: number;
  method: string;
  reference_no: string | null;
  paid_at: string;
}

export interface LearnerInvoice {
  id: string;
  invoice_number: string;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: string;
  due_date: string | null;
  created_at: string;
  payments: LearnerPayment[];
}

export interface LearnerDocumentsPayload {
  id_proof_url?: string;
  address_proof_url?: string;
  photo_url?: string;
}

export interface AvailableSlot {
  start_time: string;
  end_time: string;
  duration_mins: number;
  available_instructors: {
    id: string;
    full_name: string;
    gender: string;
  }[];
  available_vehicles: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  }[];
}

export interface BookLessonPayload {
  instructor_id: string;
  vehicle_id: string;
  start_time: string;
  duration_mins?: number;
  lesson_kind?: string;
  pickup_required?: boolean;
  pickup_address?: string;
}

export interface CancelLessonResponse {
  lesson: LearnerLesson;
  is_late_cancellation: boolean;
  quota_refunded: boolean;
  message: string;
}

export interface LearnerProgressLog {
  id: string;
  lesson_id: string;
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
  lessons: {
    start_time: string;
    end_time: string;
    lesson_kind: string;
  } | null;
  instructors: {
    id: string;
    users: {
      full_name: string;
    } | null;
  } | null;
}

export interface QuizQuestion {
  id: string;
  category: string;
  question_text: string;
  image_url: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
}

export interface QuizAttempt {
  id: string;
  total_questions: number;
  correct_answers: number;
  score_percent: number;
  passed: boolean;
  duration_seconds: number;
  attempted_at: string;
}

export interface QuizSubmitResponse {
  attempt: QuizAttempt;
  feedback: {
    question_id: string;
    selected_option: string;
    correct_option: string | null;
    is_correct: boolean;
    explanation: string | null;
  }[];
}

export interface QuizAttemptsResponse {
  attempts: QuizAttempt[];
  is_test_ready: boolean;
}

export interface LearnerLicence {
  id: string;
  stage: string;
  rto_office: string;
  ll_application_no: string | null;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  dl_number: string | null;
  attempt_count: number;
  review_rating: number | null;
  review_text: string | null;
  next_course_offered: boolean;
  notes: string | null;
  updated_at: string;
  vehicles: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  } | null;
}
