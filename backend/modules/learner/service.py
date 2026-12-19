"""Member 3 (Learner Portal) — Business logic & database queries."""

from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.learner.schemas import LearnerDashboardSummary
from shared.models import (
    Enrollment,
    EnrollmentStatus,
    Invoice,
    Learner,
    LicenceApplication,
    User,
)


def get_learner_dashboard(db: Session, current_user: User) -> LearnerDashboardSummary:
    learner = db.execute(select(Learner).where(Learner.user_id == current_user.id)).scalar_one_or_none()
    if not learner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Learner profile not found")

    enrollment = db.execute(
        select(Enrollment).where(
            Enrollment.learner_id == learner.id,
            Enrollment.status == EnrollmentStatus.ACTIVE,
        )
    ).scalar_one_or_none()

    balance_due = db.execute(
        select(func.coalesce(func.sum(Invoice.balance_due), 0)).where(Invoice.learner_id == learner.id)
    ).scalar_one()

    licence = db.execute(
        select(LicenceApplication).where(LicenceApplication.learner_id == learner.id).limit(1)
    ).scalar_one_or_none()

    return LearnerDashboardSummary(
        total_lessons=enrollment.total_lessons if enrollment else 0,
        lessons_completed=enrollment.lessons_completed if enrollment else 0,
        lessons_remaining=enrollment.lessons_remaining if enrollment else 0,
        kyc_verified=learner.kyc_verified,
        balance_due_inr=Decimal(str(balance_due)),
        licence_stage=licence.stage.value if licence else None,
    )
