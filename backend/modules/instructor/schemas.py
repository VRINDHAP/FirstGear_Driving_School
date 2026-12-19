"""Surya (Instructor Portal) — Pydantic request/response schemas."""

from pydantic import BaseModel


class InstructorDashboardSummary(BaseModel):
    today_lessons_count: int
    completed_this_month: int
    hours_taught_this_month: float
    is_on_leave: bool
