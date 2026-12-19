from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from config import settings
from shared.models import Lesson, LessonStatus


def calculate_gst_invoice(
    school_fee: Decimal,
    govt_rto_fee: Decimal = Decimal("0.00"),
) -> dict[str, Decimal]:
    """
    FirstGear GST Rule:
    - School fees attract 18% GST (9% CGST + 9% SGST).
    - Government RTO licence fees are pass-through (0% GST) and shown separately.
    """
    half_rate = Decimal(str(settings.gst_rate_percent)) / Decimal("200")
    cgst = (school_fee * half_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    sgst = (school_fee * half_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = (school_fee + cgst + sgst + govt_rto_fee).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return {
        "school_fee": school_fee,
        "cgst_amount": cgst,
        "sgst_amount": sgst,
        "govt_rto_fee": govt_rto_fee,
        "total_amount": total,
    }


def is_late_cancellation(lesson_start_time: datetime, cancelled_at: datetime | None = None) -> bool:
    """Returns True if cancellation occurs less than 3 hours before lesson start."""
    now = cancelled_at or datetime.now(timezone.utc)
    if lesson_start_time.tzinfo is None:
        lesson_start_time = lesson_start_time.replace(tzinfo=timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    return (lesson_start_time - now) < timedelta(hours=settings.late_cancellation_hours)


def compute_licence_dates(ll_issue_date: date) -> dict[str, date]:
    """
    RTO Rules:
    - Permanent Driving Licence test eligible after 30 days.
    - Learner's Licence expires after 6 months (~180 days).
    """
    dl_eligible_date = ll_issue_date + timedelta(days=settings.ll_min_wait_days)
    ll_expiry_date = ll_issue_date + timedelta(days=settings.ll_validity_months * 30)
    return {
        "dl_eligible_date": dl_eligible_date,
        "ll_expiry_date": ll_expiry_date,
    }


def has_schedule_conflict(
    db: Session,
    start_time: datetime,
    end_time: datetime,
    instructor_id: UUID | None = None,
    vehicle_id: UUID | None = None,
    exclude_lesson_id: UUID | None = None,
) -> bool:
    """App-layer zero-double-booking guard complementing the PostgreSQL EXCLUDE constraint."""
    active_statuses = [LessonStatus.SCHEDULED, LessonStatus.IN_PROGRESS]
    conditions = [
        Lesson.status.in_(active_statuses),
        Lesson.start_time < end_time,
        Lesson.end_time > start_time,
    ]
    if exclude_lesson_id:
        conditions.append(Lesson.id != exclude_lesson_id)

    if instructor_id:
        inst_stmt = select(Lesson.id).where(and_(*conditions, Lesson.instructor_id == instructor_id)).limit(1)
        if db.execute(inst_stmt).first():
            return True

    if vehicle_id:
        veh_stmt = select(Lesson.id).where(and_(*conditions, Lesson.vehicle_id == vehicle_id)).limit(1)
        if db.execute(veh_stmt).first():
            return True

    return False
