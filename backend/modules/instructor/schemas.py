"""Surya (Instructor Portal) — Pydantic request/response schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from shared.models import LessonStatus, LessonType, ShiftType


class InstructorLessonItem(BaseModel):
    id: UUID
    learner_id: UUID
    learner_name: str
    learner_phone: str
    vehicle_id: UUID
    vehicle_code: str
    vehicle_reg_no: str
    lesson_kind: LessonType
    status: LessonStatus
    start_time: datetime
    end_time: datetime
    duration_mins: int
    pickup_required: bool
    pickup_address: str | None = None


class InstructorDashboardSummary(BaseModel):
    today_lessons_count: int
    completed_this_month: int
    hours_taught_this_month: float
    is_on_leave: bool
    leave_note: str | None = None
    shift: ShiftType | None = None
    today_lessons: list[InstructorLessonItem] = Field(default_factory=list)


class AvailabilityUpdateRequest(BaseModel):
    is_on_leave: bool
    leave_note: str | None = Field(default=None, max_length=300)


class AvailabilityUpdateResponse(BaseModel):
    is_on_leave: bool
    leave_note: str | None = None
    affected_lessons_count: int


class StartLessonResponse(BaseModel):
    lesson_id: UUID
    status: LessonStatus
