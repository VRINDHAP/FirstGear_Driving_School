export interface LearnerDashboardSummary {
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  kyc_verified: boolean;
  balance_due_inr: number;
  licence_stage: string | null;
}
