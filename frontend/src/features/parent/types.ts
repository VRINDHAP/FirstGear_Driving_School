export interface LinkedChildSummary {
  learner_id: string;
  full_name: string;
  lessons_completed: number;
  lessons_remaining: number;
  balance_due_inr: number;
  licence_stage: string | null;
}
