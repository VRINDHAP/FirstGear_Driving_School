import type { LessonStatus, VehicleStatus, VehicleType } from "@/types/shared";

export type ShiftType = "MORNING" | "EVENING" | "FULL_DAY";

export type LessonType =
  | "REGULAR"
  | "TRIAL"
  | "SIMULATOR"
  | "THEORY"
  | "EXTRA"
  | "REFRESHER"
  | "RTO_TEST";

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
}

export interface InstructorDashboardSummary {
  today_lessons_count: number;
  completed_this_month: number;
  hours_taught_this_month: number;
  is_on_leave: boolean;
  leave_note: string | null;
  shift: ShiftType | null;
  today_lessons: InstructorLessonItem[];
}

export interface AvailabilityUpdateRequest {
  is_on_leave: boolean;
  leave_note?: string | null;
}

export interface AvailabilityUpdateResponse {
  is_on_leave: boolean;
  leave_note: string | null;
  affected_lessons_count: number;
}

export interface StartLessonResponse {
  lesson_id: string;
  status: LessonStatus;
}

export interface LessonProgressPayload {
  steering_score: number;
  clutch_control_score: number;
  gear_shifting_score: number;
  reverse_parking_score: number;
  hill_start_score: number;
  traffic_rules_score: number;
  overall_rating: number;
  skills_practised?: string[];
  instructor_notes?: string | null;
  next_lesson_focus?: string | null;
}

export interface LessonProgressResponse {
  lesson_status: LessonStatus;
  lessons_remaining: number | null;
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

export interface LessonProgressLogItem {
  id: string;
  lesson_id: string;
  instructor_name: string;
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

export interface LearnerHistoryDetail {
  learner_id: string;
  full_name: string;
  phone: string;
  course_name: string;
  lessons_completed: number;
  lessons_remaining: number;
  skill_averages: Record<string, number | null>;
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

export interface InstructorPayrollResponse {
  hourly_rate: number;
  records: InstructorPayrollRecord[];
}
