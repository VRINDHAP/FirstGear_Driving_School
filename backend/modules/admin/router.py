"""Nandhana (Admin Portal) — FastAPI routes (/api/v1/admin/*)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.admin.schemas import AdminDashboardSummary
from modules.admin.service import get_dashboard_summary
from shared.models import User, UserRole
from shared.schemas import ApiResponse

router = APIRouter(dependencies=[Depends(require_roles(UserRole.ADMIN))])


@router.get("/dashboard", response_model=ApiResponse[AdminDashboardSummary])
def admin_dashboard(
    period: str = Query(default="month", pattern="^(today|week|month)$"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
) -> ApiResponse[AdminDashboardSummary]:
    summary = get_dashboard_summary(db, period=period)
    return ApiResponse(data=summary)
