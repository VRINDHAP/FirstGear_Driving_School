export type UserRole = "ADMIN" | "INSTRUCTOR" | "STAFF" | "LEARNER" | "PARENT";

export type GenderType = "MALE" | "FEMALE" | "OTHER";

export type VehicleType = "CAR" | "SCOOTER";

export type VehicleStatus = "AVAILABLE" | "IN_LESSON" | "MAINTENANCE" | "BREAKDOWN";

export type LessonStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "LATE_CANCELLED"
  | "NO_SHOW";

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

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface UserPublic {
  id: string;
  email: string;
  phone: string;
  full_name: string;
  role: UserRole;
  gender: GenderType;
  is_active: boolean;
}

export interface CalendarLessonEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  status: LessonStatus;
  instructorName?: string;
  vehicleCode?: string;
  learnerName?: string;
  pickupRequired?: boolean;
  slotData?: {
    start_time: string;
    end_time: string;
    duration_mins: number;
    available_instructors: { id: string; full_name: string; gender: string }[];
    available_vehicles: { id: string; code: string; model_name: string; registration_no: string }[];
  };
}
