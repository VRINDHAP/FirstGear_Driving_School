"""Member 4 (Parent Portal) — Business logic & strict parent-child ownership guard."""

from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.parent.schemas import LinkedChildSummary
from shared.models import (
    Enrollment,
    EnrollmentStatus,
    Invoice,
    Learner,
    LicenceApplication,
    User,
)


def verify_parent_owns_learner(db: Session, parent_user: User, learner_id: UUID) -> Learner:
    learner = db.execute(
        select(Learner).where(Learner.id == learner_id, Learner.parent_user_id == parent_user.id)
    ).scalar_one_or_none()
    if not learner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view this learner's records",
        )
    return learner


def get_linked_children(db: Session, parent_user: User) -> list[LinkedChildSummary]:
    learners = db.execute(
        select(Learner).where(Learner.parent_user_id == parent_user.id)
    ).scalars().all()

    results: list[LinkedChildSummary] = []
    for learner in learners:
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

        results.append(
            LinkedChildSummary(
                learner_id=learner.id,
                full_name=learner.user.full_name,
                lessons_completed=enrollment.lessons_completed if enrollment else 0,
                lessons_remaining=enrollment.lessons_remaining if enrollment else 0,
                balance_due_inr=Decimal(str(balance_due)),
                licence_stage=licence.stage.value if licence else None,
            )
        )
    return results
