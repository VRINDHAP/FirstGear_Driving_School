"""Member 4 (Parent Portal) — Pydantic request/response schemas."""

from decimal import Decimal
from uuid import UUID
from pydantic import BaseModel


class LinkedChildSummary(BaseModel):
    learner_id: UUID
    full_name: str
    lessons_completed: int
    lessons_remaining: int
    balance_due_inr: Decimal
    licence_stage: str | None = None
