"""Member 3 (Learner Portal) — Pydantic request/response schemas."""

from decimal import Decimal
from pydantic import BaseModel


class LearnerDashboardSummary(BaseModel):
    total_lessons: int
    lessons_completed: int
    lessons_remaining: int
    kyc_verified: bool
    balance_due_inr: Decimal
    licence_stage: str | None = None
