"""Member 3 (Learner Portal) — FastAPI routes (/api/v1/learner/*)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.learner.schemas import LearnerDashboardSummary
from modules.learner.service import get_learner_dashboard
from shared.models import User, UserRole
from shared.schemas import ApiResponse

router = APIRouter(dependencies=[Depends(require_roles(UserRole.LEARNER))])


@router.get("/dashboard", response_model=ApiResponse[LearnerDashboardSummary])
def learner_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.LEARNER)),
) -> ApiResponse[LearnerDashboardSummary]:
    data = get_learner_dashboard(db, current_user)
    return ApiResponse(data=data)
