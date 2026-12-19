"""Surya (Instructor Portal) — FastAPI routes (/api/v1/instructor/*)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.instructor.schemas import InstructorDashboardSummary
from modules.instructor.service import get_instructor_dashboard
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
