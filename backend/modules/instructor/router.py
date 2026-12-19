"""Surya (Instructor Portal) — FastAPI routes (/api/v1/instructor/*)."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.instructor.schemas import (
    AvailabilityUpdateRequest,
    AvailabilityUpdateResponse,
    InstructorDashboardSummary,
    InstructorLessonItem,
    StartLessonResponse,
)
from modules.instructor.service import (
    get_instructor_dashboard,
    get_instructor_timetable,
    start_instructor_lesson,
    update_instructor_availability,
)
from shared.models import User, UserRole
from shared.schemas import ApiResponse

router = APIRouter(dependencies=[Depends(require_roles(UserRole.INSTRUCTOR, UserRole.ADMIN))])


@router.get("/dashboard", response_model=ApiResponse[InstructorDashboardSummary])
def instructor_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSTRUCTOR, UserRole.ADMIN)),
) -> ApiResponse[InstructorDashboardSummary]:
    data = get_instructor_dashboard(db, current_user)
    return ApiResponse(data=data)


@router.patch("/availability", response_model=ApiResponse[AvailabilityUpdateResponse])
async def toggle_availability(
    payload: AvailabilityUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSTRUCTOR, UserRole.ADMIN)),
) -> ApiResponse[AvailabilityUpdateResponse]:
    data = await update_instructor_availability(db, current_user, payload)
    message = (
        "Marked as on leave"
        if data.is_on_leave
        else "Availability updated to on duty"
    )
    return ApiResponse(message=message, data=data)


@router.get("/timetable", response_model=ApiResponse[list[InstructorLessonItem]])
def instructor_timetable(
    start: datetime | None = Query(default=None),
    end: datetime | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSTRUCTOR, UserRole.ADMIN)),
) -> ApiResponse[list[InstructorLessonItem]]:
    items = get_instructor_timetable(db, current_user, start=start, end=end)
    return ApiResponse(data=items)


@router.post("/lessons/{lesson_id}/start", response_model=ApiResponse[StartLessonResponse])
async def start_lesson(
    lesson_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSTRUCTOR, UserRole.ADMIN)),
) -> ApiResponse[StartLessonResponse]:
    data = await start_instructor_lesson(db, current_user, lesson_id)
    return ApiResponse(message="Lesson started", data=data)
