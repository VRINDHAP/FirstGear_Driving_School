import enum
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    INSTRUCTOR = "INSTRUCTOR"
    STAFF = "STAFF"
    LEARNER = "LEARNER"
    PARENT = "PARENT"


class GenderType(str, enum.Enum):
    MALE = "MALE"
    FEMALE = "FEMALE"
    OTHER = "OTHER"


class StaffType(str, enum.Enum):
    INSTRUCTOR = "INSTRUCTOR"
    OFFICE = "OFFICE"


class ShiftType(str, enum.Enum):
    MORNING = "MORNING"
    EVENING = "EVENING"
    FULL_DAY = "FULL_DAY"


class VehicleType(str, enum.Enum):
    CAR = "CAR"
    SCOOTER = "SCOOTER"


class VehicleStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    IN_LESSON = "IN_LESSON"
    MAINTENANCE = "MAINTENANCE"
    BREAKDOWN = "BREAKDOWN"


class CourseCode(str, enum.Enum):
    TWO_WHEELER = "TWO_WHEELER"
    CAR_LEARNER = "CAR_LEARNER"
    CAR_LICENCE = "CAR_LICENCE"
    REFRESHER = "REFRESHER"


class EnquirySource(str, enum.Enum):
    CALL = "CALL"
    WALK_IN = "WALK_IN"
    WHATSAPP = "WHATSAPP"
    WEBSITE = "WEBSITE"


class EnquiryStatus(str, enum.Enum):
    NEW = "NEW"
    TRIAL_BOOKED = "TRIAL_BOOKED"
    TRIAL_DONE = "TRIAL_DONE"
    FOLLOW_UP = "FOLLOW_UP"
    CONVERTED = "CONVERTED"
    LOST = "LOST"


class EnrollmentStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    PAUSED = "PAUSED"
    CANCELLED = "CANCELLED"


class LessonType(str, enum.Enum):
    REGULAR = "REGULAR"
    TRIAL = "TRIAL"
    SIMULATOR = "SIMULATOR"
    THEORY = "THEORY"
    EXTRA = "EXTRA"
    REFRESHER = "REFRESHER"
    RTO_TEST = "RTO_TEST"


class LessonStatus(str, enum.Enum):
    SCHEDULED = "SCHEDULED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    LATE_CANCELLED = "LATE_CANCELLED"
    NO_SHOW = "NO_SHOW"


class LicenceStage(str, enum.Enum):
    DOCUMENTS_PENDING = "DOCUMENTS_PENDING"
    DOCUMENTS_COLLECTED = "DOCUMENTS_COLLECTED"
    LL_APPLIED = "LL_APPLIED"
    LL_TEST_SCHEDULED = "LL_TEST_SCHEDULED"
    LL_ISSUED = "LL_ISSUED"
    DL_ELIGIBLE = "DL_ELIGIBLE"
    DL_TEST_BOOKED = "DL_TEST_BOOKED"
    DL_PASSED = "DL_PASSED"
    DL_FAILED = "DL_FAILED"


class VehicleLogType(str, enum.Enum):
    FUEL = "FUEL"
    SERVICE = "SERVICE"
    REPAIR = "REPAIR"
    BREAKDOWN = "BREAKDOWN"


class PaymentMethod(str, enum.Enum):
    CASH = "CASH"
    CARD = "CARD"
    UPI = "UPI"


class InvoiceStatus(str, enum.Enum):
    UNPAID = "UNPAID"
    PARTIAL = "PARTIAL"
    PAID = "PAID"


class PayrollStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    APPROVED = "APPROVED"
    PAID = "PAID"


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="user_role"), nullable=False)
    gender: Mapped[GenderType] = mapped_column(
        Enum(GenderType, name="gender_type"), default=GenderType.OTHER, nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Instructor(Base):
    __tablename__ = "instructors"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    staff_kind: Mapped[StaffType] = mapped_column(
        Enum(StaffType, name="staff_type"), default=StaffType.INSTRUCTOR, nullable=False
    )
    shift: Mapped[ShiftType] = mapped_column(
        Enum(ShiftType, name="shift_type"), default=ShiftType.MORNING, nullable=False
    )
    can_teach_car: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    can_teach_scooter: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("300.00"), nullable=False)
    is_on_leave: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    leave_note: Mapped[str | None] = mapped_column(Text)
    joined_date: Mapped[date] = mapped_column(Date, server_default=func.current_date())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship("User")


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    code: Mapped[CourseCode] = mapped_column(Enum(CourseCode, name="course_code"), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    vehicle_kind: Mapped[VehicleType] = mapped_column(Enum(VehicleType, name="vehicle_type"), nullable=False)
    school_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    govt_rto_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    total_lessons: Mapped[int] = mapped_column(Integer, nullable=False)
    lesson_duration_mins: Mapped[int] = mapped_column(Integer, nullable=False)
    includes_pickup: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    includes_theory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    simulator_sessions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    includes_licence_support: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    registration_no: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    vehicle_kind: Mapped[VehicleType] = mapped_column(Enum(VehicleType, name="vehicle_type"), nullable=False)
    is_dual_control: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    status: Mapped[VehicleStatus] = mapped_column(
        Enum(VehicleStatus, name="vehicle_status"), default=VehicleStatus.AVAILABLE, nullable=False
    )
    odometer_km: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    insurance_expiry: Mapped[date] = mapped_column(Date, nullable=False)
    puc_expiry: Mapped[date] = mapped_column(Date, nullable=False)
    next_service_due: Mapped[date] = mapped_column(Date, nullable=False)
    rc_doc_url: Mapped[str | None] = mapped_column(Text)
    insurance_doc_url: Mapped[str | None] = mapped_column(Text)
    puc_doc_url: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Learner(Base):
    __tablename__ = "learners"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    parent_user_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    address: Mapped[str | None] = mapped_column(Text)
    pickup_address: Mapped[str | None] = mapped_column(Text)
    needs_pickup: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    prefers_female_instructor: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_existing_ll: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    primary_vehicle_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="SET NULL")
    )
    id_proof_url: Mapped[str | None] = mapped_column(Text)
    address_proof_url: Mapped[str | None] = mapped_column(Text)
    photo_url: Mapped[str | None] = mapped_column(Text)
    digital_signature_url: Mapped[str | None] = mapped_column(Text)
    enrollment_signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    kyc_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship("User", foreign_keys=[user_id])
    parent: Mapped[User | None] = relationship("User", foreign_keys=[parent_user_id])


class Enquiry(Base):
    __tablename__ = "enquiries"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255))
    source: Mapped[EnquirySource] = mapped_column(
        Enum(EnquirySource, name="enquiry_source"), default=EnquirySource.CALL, nullable=False
    )
    interested_course_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("courses.id", ondelete="SET NULL")
    )
    vehicle_kind: Mapped[VehicleType] = mapped_column(
        Enum(VehicleType, name="vehicle_type"), default=VehicleType.CAR, nullable=False
    )
    has_existing_ll: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    preferred_time_slot: Mapped[str | None] = mapped_column(String(50))
    pickup_address: Mapped[str | None] = mapped_column(Text)
    needs_pickup: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    prefers_female_instructor: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    wants_trial_first: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    parent_name: Mapped[str | None] = mapped_column(String(150))
    parent_phone: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[EnquiryStatus] = mapped_column(
        Enum(EnquiryStatus, name="enquiry_status"), default=EnquiryStatus.NEW, nullable=False
    )
    follow_up_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    assigned_staff_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    converted_learner_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Enrollment(Base):
    __tablename__ = "enrollments"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    course_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("courses.id"), nullable=False)
    status: Mapped[EnrollmentStatus] = mapped_column(
        Enum(EnrollmentStatus, name="enrollment_status"), default=EnrollmentStatus.ACTIVE, nullable=False
    )
    total_lessons: Mapped[int] = mapped_column(Integer, nullable=False)
    lessons_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lessons_remaining: Mapped[int] = mapped_column(Integer, nullable=False)
    extra_lessons_taken: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, server_default=func.current_date())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    enrollment_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("enrollments.id", ondelete="SET NULL")
    )
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    instructor_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("instructors.id"), nullable=False
    )
    vehicle_id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("vehicles.id"), nullable=False)
    lesson_kind: Mapped[LessonType] = mapped_column(
        Enum(LessonType, name="lesson_type"), default=LessonType.REGULAR, nullable=False
    )
    status: Mapped[LessonStatus] = mapped_column(
        Enum(LessonStatus, name="lesson_status"), default=LessonStatus.SCHEDULED, nullable=False
    )
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_mins: Mapped[int] = mapped_column(Integer, nullable=False)
    pickup_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    pickup_address: Mapped[str | None] = mapped_column(Text)
    is_extra_lesson: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    extra_fee_charged: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancellation_reason: Mapped[str | None] = mapped_column(Text)
    reminder_sent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class LessonProgress(Base):
    __tablename__ = "lesson_progress"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    lesson_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("lessons.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    instructor_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("instructors.id"), nullable=False
    )
    steering_score: Mapped[int | None] = mapped_column(SmallInteger)
    clutch_control_score: Mapped[int | None] = mapped_column(SmallInteger)
    gear_shifting_score: Mapped[int | None] = mapped_column(SmallInteger)
    reverse_parking_score: Mapped[int | None] = mapped_column(SmallInteger)
    hill_start_score: Mapped[int | None] = mapped_column(SmallInteger)
    traffic_rules_score: Mapped[int | None] = mapped_column(SmallInteger)
    overall_rating: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    skills_practised: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list, nullable=False)
    instructor_notes: Mapped[str | None] = mapped_column(Text)
    next_lesson_focus: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RoadSignQuestion(Base):
    __tablename__ = "road_sign_questions"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    image_url: Mapped[str | None] = mapped_column(Text)
    option_a: Mapped[str] = mapped_column(Text, nullable=False)
    option_b: Mapped[str] = mapped_column(Text, nullable=False)
    option_c: Mapped[str] = mapped_column(Text, nullable=False)
    option_d: Mapped[str] = mapped_column(Text, nullable=False)
    correct_option: Mapped[str] = mapped_column(String(1), nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False)
    correct_answers: Mapped[int] = mapped_column(Integer, nullable=False)
    score_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    attempted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LicenceApplication(Base):
    __tablename__ = "licence_applications"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    enrollment_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("enrollments.id", ondelete="SET NULL")
    )
    stage: Mapped[LicenceStage] = mapped_column(
        Enum(LicenceStage, name="licence_stage"), default=LicenceStage.DOCUMENTS_PENDING, nullable=False
    )
    rto_office: Mapped[str] = mapped_column(String(100), default="Pune RTO (MH-12)", nullable=False)
    ll_application_no: Mapped[str | None] = mapped_column(String(80))
    ll_number: Mapped[str | None] = mapped_column(String(80))
    ll_issue_date: Mapped[date | None] = mapped_column(Date)
    dl_eligible_date: Mapped[date | None] = mapped_column(Date)
    ll_expiry_date: Mapped[date | None] = mapped_column(Date)
    dl_test_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    test_vehicle_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="SET NULL")
    )
    dl_number: Mapped[str | None] = mapped_column(String(80))
    attempt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    review_rating: Mapped[int | None] = mapped_column(SmallInteger)
    review_text: Mapped[str | None] = mapped_column(Text)
    next_course_offered: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class VehicleLog(Base):
    __tablename__ = "vehicle_logs"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    vehicle_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False
    )
    reported_by_user_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    log_kind: Mapped[VehicleLogType] = mapped_column(
        Enum(VehicleLogType, name="vehicle_log_type"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    odometer_km: Mapped[int | None] = mapped_column(Integer)
    location: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    receipt_url: Mapped[str | None] = mapped_column(Text)
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class TrafficFine(Base):
    __tablename__ = "traffic_fines"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    vehicle_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False
    )
    challan_no: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    incident_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    location: Mapped[str | None] = mapped_column(Text)
    violation_type: Mapped[str] = mapped_column(String(120), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    traced_lesson_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("lessons.id", ondelete="SET NULL")
    )
    traced_instructor_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("instructors.id", ondelete="SET NULL")
    )
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    invoice_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    learner_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
    )
    enrollment_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("enrollments.id", ondelete="SET NULL")
    )
    school_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    cgst_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    sgst_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    govt_rto_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    balance_due: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus, name="invoice_status"), default=InvoiceStatus.UNPAID, nullable=False
    )
    due_date: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    invoice_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    method: Mapped[PaymentMethod] = mapped_column(Enum(PaymentMethod, name="payment_method"), nullable=False)
    reference_no: Mapped[str | None] = mapped_column(String(100))
    received_by_user_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    paid_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class InstructorPayroll(Base):
    __tablename__ = "instructor_payroll"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    instructor_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("instructors.id", ondelete="CASCADE"), nullable=False
    )
    period_month: Mapped[str] = mapped_column(String(7), nullable=False)
    total_lessons: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_hours: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("0.00"), nullable=False)
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    gross_pay: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    deductions: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    net_pay: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[PayrollStatus] = mapped_column(
        Enum(PayrollStatus, name="payroll_status"), default=PayrollStatus.DRAFT, nullable=False
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(40), default="GENERAL", nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
