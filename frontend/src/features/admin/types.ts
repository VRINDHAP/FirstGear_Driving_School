export type DashboardPeriod = "today" | "week" | "month";

export interface UrgentBreakdownAlert {
  id: string;
  code: string;
  registration_no: string;
  model_name: string;
  vehicle_kind: "CAR" | "SCOOTER";
  updated_at: string;
}

export interface ExpiringLicenceAlert {
  id: string;
  learner_id: string;
  learner_name: string;
  learner_phone: string | null;
  ll_number: string | null;
  stage: string;
  ll_expiry_date: string;
  days_remaining: number;
}

export interface AdminDashboardSummary {
  period: DashboardPeriod;
  period_start: string;
  total_revenue_inr: number;
  outstanding_dues_inr: number;
  active_learners: number;
  total_vehicles: number;
  cars_count: number;
  scooters_count: number;
  available_vehicles: number;
  in_lesson_vehicles: number;
  maintenance_vehicles: number;
  breakdown_vehicles: number;
  urgent_breakdowns: UrgentBreakdownAlert[];
  expiring_licences_count: number;
  expiring_licences: ExpiringLicenceAlert[];
}

export type KycFilter = "all" | "verified" | "pending";

export interface AdminLearnerSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  parent_name: string | null;
  course_name: string;
  lessons_completed: number;
  total_lessons: number;
  enrollment_status: string | null;
  kyc_verified: boolean;
  docs_uploaded_count: number;
  has_signature: boolean;
  total_paid_inr: number;
  balance_due_inr: number;
  created_at: string;
}

export interface AdminLearnerEnrollment {
  id: string;
  status: string;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  extra_lessons_taken: number;
  start_date: string;
  course: { name: string; code: string } | null;
}

export interface AdminLearnerInvoice {
  id: string;
  invoice_number: string;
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

export interface AdminLearnerLicence {
  id: string;
  stage: string;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  dl_number: string | null;
  attempt_count: number;
}

export interface AdminLearnerDetail {
  id: string;
  user_id: string;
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
  created_at: string;
  user: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    gender: string;
  } | null;
  parent: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
  } | null;
  primary_vehicle: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  } | null;
  enrollments: AdminLearnerEnrollment[];
  invoices: AdminLearnerInvoice[];
  licence_applications: AdminLearnerLicence[];
}

export interface VerifyKycResponse {
  id: string;
  user_id: string;
  kyc_verified: boolean;
  updated_at: string;
}

export type VehicleKind = "CAR" | "SCOOTER";
export type VehicleStatus = "AVAILABLE" | "IN_LESSON" | "MAINTENANCE" | "BREAKDOWN";
export type VehicleLogKind = "FUEL" | "SERVICE" | "REPAIR" | "BREAKDOWN";

export interface AdminVehicleLog {
  id: string;
  vehicle_id: string;
  log_kind: VehicleLogKind;
  amount: number;
  is_resolved: boolean;
  occurred_at: string;
  description: string;
}

export interface AdminVehicleItem {
  id: string;
  code: string;
  registration_no: string;
  model_name: string;
  vehicle_kind: VehicleKind;
  is_dual_control: boolean;
  status: VehicleStatus;
  odometer_km: number;
  insurance_expiry: string;
  puc_expiry: string;
  next_service_due: string;
  breakdown_count: number;
  fuel_cost_inr: number;
  maintenance_cost_inr: number;
  total_cost_inr: number;
  upcoming_lessons_count: number;
  doc_alerts: ("INSURANCE" | "PUC" | "SERVICE")[];
  recent_logs: AdminVehicleLog[];
}

export interface BreakdownLeaderboardItem {
  id: string;
  code: string;
  model_name: string;
  status: VehicleStatus;
  breakdown_count: number;
  maintenance_cost_inr: number;
}

export interface AdminVehiclesResponse {
  vehicles: AdminVehicleItem[];
  breakdown_leaderboard: BreakdownLeaderboardItem[];
  summary: {
    total_vehicles: number;
    available_count: number;
    maintenance_count: number;
    breakdown_count: number;
    doc_alerts_count: number;
  };
}

export interface CreateVehicleLogPayload {
  log_kind: VehicleLogKind;
  amount: number;
  odometer_km?: number;
  location?: string;
  description: string;
}

export interface ReassignBreakdownResult {
  broken_vehicle_code: string;
  reassigned_count: number;
  unassigned_count: number;
  reassigned: {
    lesson_id: string;
    start_time: string;
    end_time: string;
    learner_name: string;
    instructor_name: string;
    from_vehicle_code: string;
    to_vehicle_code: string;
  }[];
  unassigned: {
    lesson_id: string;
    start_time: string;
    end_time: string;
    learner_name: string;
    reason: string;
  }[];
}

export interface TraceTrafficFinePayload {
  vehicle_id: string;
  incident_time: string;
  save_fine: boolean;
  challan_no?: string;
  location?: string;
  violation_type?: string;
  amount?: number;
}

export interface TraceTrafficFineResponse {
  matched: boolean;
  vehicle: {
    id: string;
    code: string;
    registration_no: string;
    model_name: string;
  };
  incident_time: string;
  lesson: {
    id: string;
    lesson_kind: string;
    status: string;
    start_time: string;
    end_time: string;
    instructor_name: string;
    instructor_phone: string | null;
    learner_name: string;
    learner_phone: string | null;
  } | null;
  saved_fine: {
    id: string;
    challan_no: string;
    amount: number;
  } | null;
}

export type LessonStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "LATE_CANCELLED"
  | "NO_SHOW";

export type LessonKind =
  | "REGULAR"
  | "TRIAL"
  | "SIMULATOR"
  | "THEORY"
  | "EXTRA"
  | "REFRESHER"
  | "RTO_TEST";

export interface AdminTimetableLesson {
  id: string;
  enrollment_id: string | null;
  learner_id: string;
  learner_name: string;
  instructor_id: string;
  instructor_name: string;
  vehicle_id: string;
  vehicle_code: string;
  vehicle_kind: VehicleKind;
  lesson_kind: LessonKind;
  status: LessonStatus;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
}

export interface AdminInstructorOption {
  id: string;
  full_name: string;
  phone: string | null;
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  is_on_leave: boolean;
  leave_note: string | null;
}

export interface AdminVehicleOption {
  id: string;
  code: string;
  model_name: string;
  vehicle_kind: VehicleKind;
  status: VehicleStatus;
}

export interface AdminLearnerOption {
  id: string;
  full_name: string;
  phone: string | null;
}

export interface AdminTimetableResponse {
  lessons: AdminTimetableLesson[];
  instructors: AdminInstructorOption[];
  vehicles: AdminVehicleOption[];
  learners: AdminLearnerOption[];
}

export interface CreateLessonPayload {
  learner_id: string;
  instructor_id: string;
  vehicle_id: string;
  lesson_kind: LessonKind;
  start_time: string;
  end_time: string;
  pickup_required?: boolean;
}

export interface ReassignLessonPayload {
  instructor_id?: string;
  vehicle_id?: string;
  start_time?: string;
  end_time?: string;
  status?: LessonStatus;
}

export type EnquiryStatus =
  | "NEW"
  | "TRIAL_BOOKED"
  | "TRIAL_DONE"
  | "FOLLOW_UP"
  | "CONVERTED"
  | "LOST";

export type EnquirySource = "CALL" | "WALK_IN" | "WHATSAPP" | "WEBSITE";

export interface AdminEnquiryItem {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER";
  source: EnquirySource;
  course_name: string;
  vehicle_kind: VehicleKind;
  preferred_time_slot: string | null;
  needs_pickup: boolean;
  prefers_female_instructor: boolean;
  wants_trial_first: boolean;
  status: EnquiryStatus;
  follow_up_date: string | null;
  notes: string | null;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  converted_learner_id: string | null;
  created_at: string;
}

export interface AdminStaffOption {
  id: string;
  full_name: string;
  role: string;
}

export interface AdminEnquiriesResponse {
  enquiries: AdminEnquiryItem[];
  staff_options: AdminStaffOption[];
  summary: {
    total: number;
    new_count: number;
    trials_count: number;
    follow_up_count: number;
    converted_count: number;
    conversion_rate_pct: number;
  };
}

export interface UpdateEnquiryPayload {
  status?: EnquiryStatus;
  assigned_staff_id?: string | null;
  follow_up_date?: string | null;
  notes?: string | null;
}

export type LicenceStage =
  | "DOCUMENTS_PENDING"
  | "DOCUMENTS_COLLECTED"
  | "LL_APPLIED"
  | "LL_TEST_SCHEDULED"
  | "LL_ISSUED"
  | "DL_ELIGIBLE"
  | "DL_TEST_BOOKED"
  | "DL_PASSED"
  | "DL_FAILED";

export type LicenceExpiryTier = "EXPIRED" | "7_DAYS" | "14_DAYS" | "30_DAYS" | "OK";

export interface AdminLicenceItem {
  id: string;
  learner_id: string;
  learner_name: string;
  learner_phone: string | null;
  primary_vehicle_id: string | null;
  primary_vehicle_code: string | null;
  test_vehicle_id: string | null;
  test_vehicle_code: string | null;
  stage: LicenceStage;
  rto_office: string;
  ll_application_no: string | null;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  dl_number: string | null;
  attempt_count: number;
  notes: string | null;
  days_to_expiry: number | null;
  expiry_tier: LicenceExpiryTier;
  is_dl_eligible: boolean;
  updated_at: string;
}

export interface AdminLicencesResponse {
  licences: AdminLicenceItem[];
  vehicles: AdminVehicleOption[];
  summary: {
    total: number;
    expiring_30d_count: number;
    dl_ready_or_booked_count: number;
    dl_passed_count: number;
  };
}

export interface UpdateLicencePayload {
  stage?: LicenceStage;
  ll_application_no?: string | null;
  ll_number?: string | null;
  ll_issue_date?: string | null;
  dl_test_date?: string | null;
  test_vehicle_id?: string | null;
  dl_number?: string | null;
  notes?: string | null;
}

export type InvoiceStatus = "UNPAID" | "PARTIAL" | "PAID";
export type PaymentMethod = "CASH" | "CARD" | "UPI";

export interface AdminInvoicePayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference_no: string | null;
  paid_at: string;
}

export interface AdminInvoiceItem {
  id: string;
  invoice_number: string;
  learner_id: string;
  learner_name: string;
  learner_phone: string | null;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: InvoiceStatus;
  due_date: string | null;
  created_at: string;
  payments: AdminInvoicePayment[];
}

export interface AdminInvoiceLearnerOption {
  id: string;
  full_name: string;
  phone: string | null;
  active_enrollment_id: string | null;
  default_school_fee: number;
  default_govt_rto_fee: number;
}

export interface AdminInvoicesResponse {
  invoices: AdminInvoiceItem[];
  learners: AdminInvoiceLearnerOption[];
  summary: {
    total_billed_inr: number;
    total_collected_inr: number;
    total_dues_inr: number;
    total_gst_inr: number;
  };
}

export interface CreateInvoicePayload {
  learner_id: string;
  enrollment_id?: string | null;
  school_fee: number;
  govt_rto_fee: number;
  due_date?: string | null;
}

export interface RecordPaymentPayload {
  amount: number;
  method: PaymentMethod;
  reference_no?: string;
}

export type PayrollStatus = "DRAFT" | "APPROVED" | "PAID";

export interface AdminPayrollRecord {
  id: string;
  instructor_id: string;
  instructor_name: string;
  instructor_phone: string | null;
  shift: string | null;
  period_month: string;
  total_lessons: number;
  total_hours: number;
  hourly_rate: number;
  gross_pay: number;
  deductions: number;
  net_pay: number;
  status: PayrollStatus;
  paid_at: string | null;
}

export interface AdminPayrollResponse {
  period_month: string;
  records: AdminPayrollRecord[];
  summary: {
    instructor_count: number;
    total_hours: number;
    total_net_pay_inr: number;
    paid_count: number;
    pending_count: number;
  };
  generated_count?: number;
  skipped_paid_count?: number;
}

export interface AdminReportCourseRow {
  course_code: string;
  course_name: string;
  invoice_count: number;
  billed_inr: number;
  collected_inr: number;
}

export interface AdminReportVehicleRow {
  vehicle_id: string;
  vehicle_code: string;
  model_name: string;
  fuel_cost_inr: number;
  maintenance_cost_inr: number;
  total_cost_inr: number;
}

export interface AdminReportsSummary {
  period: DashboardPeriod;
  period_start: string;
  headline: {
    total_income_inr: number;
    total_running_cost_inr: number;
    first_try_pass_rate_pct: number;
    enquiry_conversion_rate_pct: number;
  };
  income_per_course: AdminReportCourseRow[];
  running_cost_per_vehicle: AdminReportVehicleRow[];
  rto_metrics: {
    decided_count: number;
    passed_count: number;
    failed_count: number;
    first_try_passed_count: number;
    overall_pass_rate_pct: number;
    first_try_pass_rate_pct: number;
  };
  enquiry_metrics: {
    total_enquiries: number;
    converted_count: number;
    conversion_rate_pct: number;
  };
}

export interface CreateTeamMemberPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  role: "INSTRUCTOR" | "STAFF";
  gender: "MALE" | "FEMALE" | "OTHER";
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  hourly_rate: number;
}

export interface CreateTeamMemberResponse {
  user: {
    id: string;
    email: string;
    phone: string;
    full_name: string;
    role: "INSTRUCTOR" | "STAFF";
    gender: "MALE" | "FEMALE" | "OTHER";
    is_active: boolean;
  };
  profile: {
    id: string;
    staff_kind: "INSTRUCTOR" | "OFFICE";
    shift: "MORNING" | "EVENING" | "FULL_DAY";
    can_teach_car: boolean;
    can_teach_scooter: boolean;
    hourly_rate: number;
  };
}

export interface PendingTeamInvite {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  role: "INSTRUCTOR" | "STAFF";
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  hourly_rate: number;
  created_at: string;
}

export interface CreateTeamInvitePayload {
  role: "INSTRUCTOR" | "STAFF";
  email?: string;
  full_name?: string;
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  hourly_rate: number;
  expires_in_hours: number;
}

export interface CreateTeamInviteResponse {
  invite: PendingTeamInvite;
  token: string;
  invite_url: string;
  expires_at: string;
}
