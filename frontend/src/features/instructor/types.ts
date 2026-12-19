import type { LessonStatus } from "@/types/shared";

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
