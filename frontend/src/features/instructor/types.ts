// Surya (Instructor Portal) — types mirroring the Express API responses
// (backend/src/modules/instructor). Keep these in sync with instructor.service.js.
import type { LessonStatus, VehicleStatus, VehicleType, GenderType } from "@/types/shared";

export type ShiftType = "MORNING" | "EVENING" | "FULL_DAY";

export type LessonType =
  | "REGULAR"
  | "TRIAL"
  | "SIMULATOR"
  | "THEORY"
  | "EXTRA"
  | "REFRESHER"
  | "RTO_TEST";

/** One lesson card. `can_*` flags are computed by the server so UI and API never disagree. */
export interface InstructorLessonItem {
  id: string;
  learner_id: string;
  learner_name: string;
  learner_phone: string;
  vehicle_id: string;
  vehicle_code: string;
  vehicle_reg_no: string;
  lesson_kind: LessonType;
  status: LessonStatus;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
  pickup_address: string | null;
  /** True when the Start button should be enabled right now. */
  can_start: boolean;
  /** Why Start is disabled (e.g. "Opens at 6:45 AM."), or null when not applicable. */
  start_blocked_reason: string | null;
  /** True when progress notes may be logged for this lesson. */
  can_log_notes: boolean;
}

export interface InstructorDashboardSummary {
  today_lessons_count: number;
  completed_this_month: number;
  hours_taught_this_month: number;
  pending_notes_count: number;
  is_on_leave: boolean;
  leave_note: string | null;
  shift: ShiftType | null;
  gender: GenderType;
  /** Lesson to highlight as "Up next" on the dashboard. */
  next_lesson_id: string | null;
  today_lessons: InstructorLessonItem[];
}

/** A lesson that needs Admin attention (instructor leave or vehicle breakdown). */
export interface AffectedLesson {
  lesson_id: string;
  learner_name: string;
  vehicle_code?: string;
  start_time: string;
}

export interface AvailabilityUpdateRequest {
  is_on_leave: boolean;
  leave_note?: string | null;
}

export interface AvailabilityUpdateResponse {
  is_on_leave: boolean;
  leave_note: string | null;
  affected_lessons_count: number;
  affected_lessons: AffectedLesson[];
}

export interface StartLessonResponse {
  lesson_id: string;
  status: LessonStatus;
}

/** The six rated skills. `null` / omitted = "not practised in this lesson". */
export type SkillKey =
  | "steering_score"
  | "clutch_control_score"
  | "gear_shifting_score"
  | "reverse_parking_score"
  | "hill_start_score"
  | "traffic_rules_score";

export type SkillScores = Partial<Record<SkillKey, number | null>>;

export interface LessonProgressPayload extends SkillScores {
  instructor_notes?: string | null;
  next_lesson_focus?: string | null;
}

export interface LessonProgressResponse {
  lesson_status: LessonStatus;
  /** Server-computed: rounded average of the rated skills. */
  overall_rating: number;
  lessons_remaining: number | null;
  course_completed: boolean;
}

export interface InstructorLearnerListItem {
  learner_id: string;
  full_name: string;
  phone: string;
  course_name: string;
  lessons_completed: number;
  lessons_remaining: number;
  latest_rating: number | null;
}

export interface LessonProgressLogItem extends SkillScores {
  id: string;
  lesson_id: string;
  instructor_name: string;
  overall_rating: number;
  skills_practised: string[];
  instructor_notes: string | null;
  next_lesson_focus: string | null;
  created_at: string;
}

export interface LearnerHistoryDetail {
  learner_id: string;
  full_name: string;
  phone: string;
  course_name: string;
  lessons_completed: number;
  lessons_remaining: number;
  skill_averages: Record<SkillKey, number | null>;
  /** Skills averaging below 3 over the learner's most recent lessons. */
  weak_skills: string[];
  best_quiz_score: number | null;
  quiz_ready: boolean;
  logs: LessonProgressLogItem[];
}

export interface InstructorVehicleItem {
  id: string;
  code: string;
  registration_no: string;
  model_name: string;
  vehicle_kind: VehicleType;
  status: VehicleStatus;
  /** True when this instructor teaches in the vehicle today (listed first). */
  assigned_today: boolean;
}

export interface ReportBreakdownPayload {
  location: string;
  description: string;
}

export interface ReportBreakdownResponse {
  log_id: string;
  vehicle_id: string;
  vehicle_code: string;
  affected_lessons_count: number;
  affected_lessons: AffectedLesson[];
}

export interface InstructorPayrollRecord {
  id: string;
  period_month: string;
  total_lessons: number;
  total_hours: number;
  hourly_rate: number;
  gross_pay: number;
  deductions: number;
  net_pay: number;
  status: "DRAFT" | "APPROVED" | "PAID";
  paid_at: string | null;
}

/** Live estimate for the running month, computed from completed lessons. */
export interface PayrollCurrentMonth {
  period_month: string;
  total_lessons: number;
  total_hours: number;
  hourly_rate: number;
  estimated_gross: number;
}

export interface InstructorPayrollResponse {
  hourly_rate: number;
  current_month: PayrollCurrentMonth | null;
  records: InstructorPayrollRecord[];
}
