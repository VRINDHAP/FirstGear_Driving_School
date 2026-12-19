"""Member 2 (Staff / Tutor Portal) — Business logic & database queries."""

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.staff.schemas import StaffDashboardSummary
from shared.models import Enquiry, EnquiryStatus, Instructor, Lesson, LessonStatus, User


def get_staff_dashboard(db: Session, current_user: User) -> StaffDashboardSummary:
    instructor = db.execute(
        select(Instructor).where(Instructor.user_id == current_user.id)
    ).scalar_one_or_none()

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_lessons = 0
    if instructor:
        today_lessons = db.execute(
            select(func.count(Lesson.id)).where(
                Lesson.instructor_id == instructor.id,
                Lesson.start_time >= today_start,
                Lesson.status.in_([LessonStatus.SCHEDULED, LessonStatus.IN_PROGRESS]),
            )
        ).scalar_one()

    pending_enquiries = db.execute(
        select(func.count(Enquiry.id)).where(
            Enquiry.status.in_([EnquiryStatus.NEW, EnquiryStatus.FOLLOW_UP, EnquiryStatus.TRIAL_BOOKED])
        )
    ).scalar_one()

    return StaffDashboardSummary(
        today_lessons_count=int(today_lessons),
        pending_enquiries_count=int(pending_enquiries),
        is_on_leave=bool(instructor.is_on_leave) if instructor else False,
        hours_taught_this_month=0.0,
    )
