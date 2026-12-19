"""Surya (Instructor Portal) — Business logic & database queries."""

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.instructor.schemas import InstructorDashboardSummary
from shared.models import Instructor, Lesson, LessonStatus, User


def get_instructor_dashboard(db: Session, current_user: User) -> InstructorDashboardSummary:
    instructor = db.execute(
        select(Instructor).where(Instructor.user_id == current_user.id)
    ).scalar_one_or_none()

    if not instructor:
        return InstructorDashboardSummary(
            today_lessons_count=0,
            completed_this_month=0,
            hours_taught_this_month=0.0,
            is_on_leave=False,
        )

    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    today_lessons = db.execute(
        select(func.count(Lesson.id)).where(
            Lesson.instructor_id == instructor.id,
            Lesson.start_time >= today_start,
            Lesson.status.in_([LessonStatus.SCHEDULED, LessonStatus.IN_PROGRESS]),
        )
    ).scalar_one()

    completed_count, completed_mins = db.execute(
        select(
            func.count(Lesson.id),
            func.coalesce(func.sum(Lesson.duration_mins), 0),
        ).where(
            Lesson.instructor_id == instructor.id,
            Lesson.start_time >= month_start,
            Lesson.status == LessonStatus.COMPLETED,
        )
    ).one()

    return InstructorDashboardSummary(
        today_lessons_count=int(today_lessons),
        completed_this_month=int(completed_count),
        hours_taught_this_month=round(float(completed_mins) / 60.0, 2),
        is_on_leave=bool(instructor.is_on_leave),
    )
