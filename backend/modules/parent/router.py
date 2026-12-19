"""Member 4 (Parent Portal) — FastAPI routes (/api/v1/parent/*)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.permissions import require_roles
from database import get_db
from modules.parent.schemas import LinkedChildSummary
from modules.parent.service import get_linked_children
from shared.models import User, UserRole
from shared.schemas import ApiResponse

router = APIRouter(dependencies=[Depends(require_roles(UserRole.PARENT))])


@router.get("/children", response_model=ApiResponse[list[LinkedChildSummary]])
def list_children(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PARENT)),
) -> ApiResponse[list[LinkedChildSummary]]:
    children = get_linked_children(db, current_user)
    return ApiResponse(data=children)
