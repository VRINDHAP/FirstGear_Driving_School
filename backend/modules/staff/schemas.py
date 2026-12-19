"""Member 2 (Staff / Tutor Portal) — Pydantic request/response schemas."""

from pydantic import BaseModel


class StaffDashboardSummary(BaseModel):
    today_lessons_count: int
    pending_enquiries_count: int
    is_on_leave: bool
    hours_taught_this_month: float
