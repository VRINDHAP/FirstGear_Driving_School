export interface AdminDashboardSummary {
  period: "today" | "week" | "month";
  total_revenue_inr: number;
  outstanding_dues_inr: number;
  active_learners: number;
  available_vehicles: number;
  breakdown_vehicles: number;
  expiring_licences_count: number;
}
