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
