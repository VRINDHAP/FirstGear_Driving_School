"""Member 2 (Staff / Tutor Portal) — FastAPI routes (/api/v1/staff/*)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.staff.schemas import StaffDashboardSummary
from modules.staff.service import get_staff_dashboard
from shared.models import User, UserRole
from shared.schemas import ApiResponse

router = APIRouter(dependencies=[Depends(require_roles(UserRole.STAFF, UserRole.ADMIN))])


@router.get("/dashboard", response_model=ApiResponse[StaffDashboardSummary])
def staff_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
) -> ApiResponse[StaffDashboardSummary]:
    data = get_staff_dashboard(db, current_user)
    return ApiResponse(data=data)
