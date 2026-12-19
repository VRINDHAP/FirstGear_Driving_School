"""Surya (Instructor Portal) — Business logic & database queries."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core.websocket import ws_manager
from modules.instructor.schemas import (
    AvailabilityUpdateRequest,
    AvailabilityUpdateResponse,
    InstructorDashboardSummary,
    InstructorLessonItem,
    StartLessonResponse,
)
from shared.models import Instructor, Learner, Lesson, LessonStatus, User, Vehicle


def _get_instructor_profile(db: Session, current_user: User) -> Instructor | None:
    return db.execute(
        select(Instructor).where(Instructor.user_id == current_user.id)
    ).scalar_one_or_none()


def _serialize_lesson_rows(
    db: Session,
    instructor_id: UUID,
    start: datetime,
    end: datetime,
    statuses: list[LessonStatus] | None = None,
) -> list[InstructorLessonItem]:
    stmt = (
        select(Lesson, Learner, User, Vehicle)
        .join(Learner, Lesson.learner_id == Learner.id)
        .join(User, Learner.user_id == User.id)
        .join(Vehicle, Lesson.vehicle_id == Vehicle.id)
        .where(
            Lesson.instructor_id == instructor_id,
            Lesson.start_time >= start,
            Lesson.start_time < end,
        )
        .order_by(Lesson.start_time.asc())
    )
    if statuses:
        stmt = stmt.where(Lesson.status.in_(statuses))

    rows = db.execute(stmt).all()
    return [
        InstructorLessonItem(
            id=lesson.id,
            learner_id=learner.id,
            learner_name=user.full_name,
            learner_phone=user.phone,
            vehicle_id=vehicle.id,
            vehicle_code=vehicle.code,
            vehicle_reg_no=vehicle.registration_no,
            lesson_kind=lesson.lesson_kind,
            status=lesson.status,
            start_time=lesson.start_time,
            end_time=lesson.end_time,
            duration_mins=lesson.duration_mins,
            pickup_required=lesson.pickup_required,
            pickup_address=lesson.pickup_address or learner.pickup_address,
        )
        for lesson, learner, user, vehicle in rows
    ]


def get_instructor_dashboard(db: Session, current_user: User) -> InstructorDashboardSummary:
    instructor = _get_instructor_profile(db, current_user)
    if not instructor:
        return InstructorDashboardSummary(
            today_lessons_count=0,
            completed_this_month=0,
            hours_taught_this_month=0.0,
            is_on_leave=False,
            leave_note=None,
            shift=None,
            today_lessons=[],
        )

    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    today_lessons = _serialize_lesson_rows(
        db=db,
        instructor_id=instructor.id,
        start=today_start,
        end=today_end,
        statuses=[LessonStatus.SCHEDULED, LessonStatus.IN_PROGRESS, LessonStatus.COMPLETED],
    )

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
        today_lessons_count=len(today_lessons),
        completed_this_month=int(completed_count),
        hours_taught_this_month=round(float(completed_mins) / 60.0, 2),
        is_on_leave=bool(instructor.is_on_leave),
        leave_note=instructor.leave_note,
        shift=instructor.shift,
        today_lessons=today_lessons,
    )


async def update_instructor_availability(
    db: Session,
    current_user: User,
    payload: AvailabilityUpdateRequest,
) -> AvailabilityUpdateResponse:
    instructor = _get_instructor_profile(db, current_user)
    if not instructor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Instructor profile not found for this user.",
        )

    instructor.is_on_leave = payload.is_on_leave
    instructor.leave_note = payload.leave_note.strip() if payload.leave_note else None
    if not payload.is_on_leave:
        instructor.leave_note = None

    db.commit()
    db.refresh(instructor)

    now = datetime.now(timezone.utc)
    affected_lessons_count = 0
    if instructor.is_on_leave:
        affected_lessons_count = int(
            db.execute(
                select(func.count(Lesson.id)).where(
                    Lesson.instructor_id == instructor.id,
                    Lesson.start_time >= now,
                    Lesson.status == LessonStatus.SCHEDULED,
                )
            ).scalar_one()
        )

        if affected_lessons_count > 0:
            await ws_manager.broadcast_event(
                event="lesson.rescheduled",
                payload={
                    "instructor_id": str(instructor.id),
                    "instructor_name": current_user.full_name,
                    "is_on_leave": True,
                    "leave_note": instructor.leave_note,
                    "affected_lessons_count": affected_lessons_count,
                },
                target_roles=["ADMIN"],
            )

    return AvailabilityUpdateResponse(
        is_on_leave=instructor.is_on_leave,
        leave_note=instructor.leave_note,
        affected_lessons_count=affected_lessons_count,
    )


def get_instructor_timetable(
    db: Session,
    current_user: User,
    start: datetime | None = None,
    end: datetime | None = None,
) -> list[InstructorLessonItem]:
    instructor = _get_instructor_profile(db, current_user)
    if not instructor:
        return []

    now = datetime.now(timezone.utc)
    range_start = start or (now - timedelta(days=7)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    range_end = end or (now + timedelta(days=30)).replace(
        hour=23, minute=59, second=59, microsecond=0
    )

    if range_end <= range_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="'end' timestamp must be after 'start' timestamp.",
        )

    return _serialize_lesson_rows(
        db=db,
        instructor_id=instructor.id,
        start=range_start,
        end=range_end,
    )


async def start_instructor_lesson(
    db: Session,
    current_user: User,
    lesson_id: UUID,
) -> StartLessonResponse:
    instructor = _get_instructor_profile(db, current_user)
    if not instructor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Instructor profile not found.",
        )

    lesson = db.execute(
        select(Lesson).where(
            Lesson.id == lesson_id,
            Lesson.instructor_id == instructor.id,
        )
    ).scalar_one_or_none()

    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found or not assigned to you.",
        )

    if lesson.status != LessonStatus.SCHEDULED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only SCHEDULED lessons can be started (current status: {lesson.status.value}).",
        )

    lesson.status = LessonStatus.IN_PROGRESS
    db.commit()
    db.refresh(lesson)

    await ws_manager.broadcast_event(
        event="lesson.rescheduled",
        payload={
            "lesson_id": str(lesson.id),
            "status": lesson.status.value,
        },
        target_roles=["ADMIN", "LEARNER", "PARENT"],
    )

    return StartLessonResponse(lesson_id=lesson.id, status=lesson.status)
