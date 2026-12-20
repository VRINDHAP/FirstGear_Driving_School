-- ============================================================================
-- FirstGear Driving School Management System (Pune)
-- Supabase PostgreSQL Schema (Single Source of Truth)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================================
-- ENUM TYPES
-- ============================================================================
CREATE TYPE user_role AS ENUM ('ADMIN', 'INSTRUCTOR', 'STAFF', 'LEARNER', 'PARENT');
CREATE TYPE gender_type AS ENUM ('MALE', 'FEMALE', 'OTHER');
CREATE TYPE staff_type AS ENUM ('INSTRUCTOR', 'OFFICE');
CREATE TYPE shift_type AS ENUM ('MORNING', 'EVENING', 'FULL_DAY');
CREATE TYPE vehicle_type AS ENUM ('CAR', 'SCOOTER');
CREATE TYPE vehicle_status AS ENUM ('AVAILABLE', 'IN_LESSON', 'MAINTENANCE', 'BREAKDOWN');
CREATE TYPE course_code AS ENUM ('TWO_WHEELER', 'CAR_LEARNER', 'CAR_LICENCE', 'REFRESHER');
CREATE TYPE enquiry_source AS ENUM ('CALL', 'WALK_IN', 'WHATSAPP', 'WEBSITE');
CREATE TYPE enquiry_status AS ENUM ('NEW', 'TRIAL_BOOKED', 'TRIAL_DONE', 'FOLLOW_UP', 'CONVERTED', 'LOST');
CREATE TYPE enrollment_status AS ENUM ('ACTIVE', 'COMPLETED', 'PAUSED', 'CANCELLED');
CREATE TYPE lesson_type AS ENUM ('REGULAR', 'TRIAL', 'SIMULATOR', 'THEORY', 'EXTRA', 'REFRESHER', 'RTO_TEST');
CREATE TYPE lesson_status AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'LATE_CANCELLED', 'NO_SHOW');
CREATE TYPE licence_stage AS ENUM (
    'DOCUMENTS_PENDING',
    'DOCUMENTS_COLLECTED',
    'LL_APPLIED',
    'LL_TEST_SCHEDULED',
    'LL_ISSUED',
    'DL_ELIGIBLE',
    'DL_TEST_BOOKED',
    'DL_PASSED',
    'DL_FAILED'
);
CREATE TYPE vehicle_log_type AS ENUM ('FUEL', 'SERVICE', 'REPAIR', 'BREAKDOWN');
CREATE TYPE payment_method AS ENUM ('CASH', 'CARD', 'UPI');
CREATE TYPE invoice_status AS ENUM ('UNPAID', 'PARTIAL', 'PAID');
CREATE TYPE payroll_status AS ENUM ('DRAFT', 'APPROVED', 'PAID');

-- ============================================================================
-- 1. USERS (Authentication & RBAC)
-- ============================================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20) NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role user_role NOT NULL,
    gender gender_type NOT NULL DEFAULT 'OTHER',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

-- ============================================================================
-- 2. STAFF / INSTRUCTORS
-- ============================================================================
CREATE TABLE instructors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    staff_kind staff_type NOT NULL DEFAULT 'INSTRUCTOR',
    shift shift_type NOT NULL DEFAULT 'MORNING',
    can_teach_car BOOLEAN NOT NULL DEFAULT TRUE,
    can_teach_scooter BOOLEAN NOT NULL DEFAULT FALSE,
    hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 300.00,
    is_on_leave BOOLEAN NOT NULL DEFAULT FALSE,
    leave_note TEXT,
    joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. COURSES
-- ============================================================================
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code course_code UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    vehicle_kind vehicle_type NOT NULL,
    school_fee NUMERIC(10, 2) NOT NULL,
    govt_rto_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total_lessons INTEGER NOT NULL,
    lesson_duration_mins INTEGER NOT NULL,
    includes_pickup BOOLEAN NOT NULL DEFAULT FALSE,
    includes_theory BOOLEAN NOT NULL DEFAULT TRUE,
    simulator_sessions INTEGER NOT NULL DEFAULT 0,
    includes_licence_support BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 4. VEHICLES (12 Dual-Control Cars + 6 Scooters)
-- ============================================================================
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) UNIQUE NOT NULL,              -- e.g., 'CAR-07', 'SCOOT-02'
    registration_no VARCHAR(30) UNIQUE NOT NULL,   -- e.g., 'MH-12-TR-4507'
    model_name VARCHAR(100) NOT NULL,              -- e.g., 'Maruti Swift Dual-Control'
    vehicle_kind vehicle_type NOT NULL,
    is_dual_control BOOLEAN NOT NULL DEFAULT TRUE,
    status vehicle_status NOT NULL DEFAULT 'AVAILABLE',
    odometer_km INTEGER NOT NULL DEFAULT 0,
    insurance_expiry DATE NOT NULL,
    puc_expiry DATE NOT NULL,
    next_service_due DATE NOT NULL,
    rc_doc_url TEXT,
    insurance_doc_url TEXT,
    puc_doc_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. LEARNERS
-- ============================================================================
CREATE TABLE learners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    date_of_birth DATE,
    address TEXT,
    pickup_address TEXT,
    needs_pickup BOOLEAN NOT NULL DEFAULT FALSE,
    prefers_female_instructor BOOLEAN NOT NULL DEFAULT FALSE,
    has_existing_ll BOOLEAN NOT NULL DEFAULT FALSE,
    primary_vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
    -- Supabase Storage paths (collected once)
    id_proof_url TEXT,
    address_proof_url TEXT,
    photo_url TEXT,
    digital_signature_url TEXT,
    enrollment_signed_at TIMESTAMPTZ,
    kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. ENQUIRIES (Calls, Walk-ins, WhatsApp)
-- ============================================================================
CREATE TABLE enquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    gender gender_type NOT NULL DEFAULT 'OTHER',
    source enquiry_source NOT NULL DEFAULT 'CALL',
    interested_course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
    vehicle_kind vehicle_type NOT NULL DEFAULT 'CAR',
    has_existing_ll BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_time_slot VARCHAR(50),
    pickup_address TEXT,
    needs_pickup BOOLEAN NOT NULL DEFAULT FALSE,
    prefers_female_instructor BOOLEAN NOT NULL DEFAULT FALSE,
    wants_trial_first BOOLEAN NOT NULL DEFAULT FALSE,
    parent_name VARCHAR(150),
    parent_phone VARCHAR(20),
    status enquiry_status NOT NULL DEFAULT 'NEW',
    follow_up_date DATE,
    notes TEXT,
    assigned_staff_id UUID REFERENCES users(id) ON DELETE SET NULL,
    converted_learner_id UUID REFERENCES learners(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. ENROLLMENTS (Auto Quota Countdown)
-- ============================================================================
CREATE TABLE enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id),
    status enrollment_status NOT NULL DEFAULT 'ACTIVE',
    total_lessons INTEGER NOT NULL,
    lessons_completed INTEGER NOT NULL DEFAULT 0,
    lessons_remaining INTEGER NOT NULL,
    extra_lessons_taken INTEGER NOT NULL DEFAULT 0,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. LESSONS (Timetable with Hard Zero-Double-Booking Constraints)
-- ============================================================================
CREATE TABLE lessons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    enrollment_id UUID REFERENCES enrollments(id) ON DELETE SET NULL,
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    instructor_id UUID NOT NULL REFERENCES instructors(id),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id),
    lesson_kind lesson_type NOT NULL DEFAULT 'REGULAR',
    status lesson_status NOT NULL DEFAULT 'SCHEDULED',
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    duration_mins INTEGER NOT NULL,
    pickup_required BOOLEAN NOT NULL DEFAULT FALSE,
    pickup_address TEXT,
    is_extra_lesson BOOLEAN NOT NULL DEFAULT FALSE,
    extra_fee_charged NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_lesson_time CHECK (end_time > start_time),
    -- Hard DB guarantee: same instructor cannot be booked for overlapping active lessons
    CONSTRAINT no_instructor_overlap EXCLUDE USING gist (
        instructor_id WITH =,
        tstzrange(start_time, end_time) WITH &&
    ) WHERE (status IN ('SCHEDULED', 'IN_PROGRESS')),
    -- Hard DB guarantee: same vehicle cannot be booked for overlapping active lessons
    CONSTRAINT no_vehicle_overlap EXCLUDE USING gist (
        vehicle_id WITH =,
        tstzrange(start_time, end_time) WITH &&
    ) WHERE (status IN ('SCHEDULED', 'IN_PROGRESS'))
);

CREATE INDEX idx_lessons_time ON lessons (start_time, end_time);
CREATE INDEX idx_lessons_learner ON lessons (learner_id);
CREATE INDEX idx_lessons_instructor ON lessons (instructor_id);
CREATE INDEX idx_lessons_vehicle ON lessons (vehicle_id);

-- ============================================================================
-- 9. LESSON PROGRESS (Structured Skills Rated After Every Lesson)
-- ============================================================================
CREATE TABLE lesson_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lesson_id UUID UNIQUE NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    instructor_id UUID NOT NULL REFERENCES instructors(id),
    steering_score SMALLINT CHECK (steering_score BETWEEN 1 AND 5),
    clutch_control_score SMALLINT CHECK (clutch_control_score BETWEEN 1 AND 5),
    gear_shifting_score SMALLINT CHECK (gear_shifting_score BETWEEN 1 AND 5),
    reverse_parking_score SMALLINT CHECK (reverse_parking_score BETWEEN 1 AND 5),
    hill_start_score SMALLINT CHECK (hill_start_score BETWEEN 1 AND 5),
    traffic_rules_score SMALLINT CHECK (traffic_rules_score BETWEEN 1 AND 5),
    overall_rating SMALLINT NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
    skills_practised TEXT[] NOT NULL DEFAULT '{}',
    instructor_notes TEXT,
    next_lesson_focus TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 10. ROAD SIGN & TRAFFIC RULES PRACTICE QUIZ
-- ============================================================================
CREATE TABLE road_sign_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category VARCHAR(60) NOT NULL,                 -- 'MANDATORY', 'CAUTIONARY', 'INFORMATORY', 'TRAFFIC_RULES'
    question_text TEXT NOT NULL,
    image_url TEXT,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    explanation TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE quiz_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    total_questions INTEGER NOT NULL,
    correct_answers INTEGER NOT NULL,
    score_percent NUMERIC(5, 2) NOT NULL,
    passed BOOLEAN NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 11. RTO LICENCE PIPELINE (30-Day Wait + 6-Month Expiry Tracking)
-- ============================================================================
CREATE TABLE licence_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    enrollment_id UUID REFERENCES enrollments(id) ON DELETE SET NULL,
    stage licence_stage NOT NULL DEFAULT 'DOCUMENTS_PENDING',
    rto_office VARCHAR(100) NOT NULL DEFAULT 'Pune RTO (MH-12)',
    ll_application_no VARCHAR(80),
    ll_number VARCHAR(80),
    ll_issue_date DATE,
    dl_eligible_date DATE,                         -- Auto: ll_issue_date + 30 days
    ll_expiry_date DATE,                           -- Auto: ll_issue_date + 6 months
    dl_test_date TIMESTAMPTZ,
    test_vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
    dl_number VARCHAR(80),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    review_rating SMALLINT CHECK (review_rating BETWEEN 1 AND 5),
    review_text TEXT,
    next_course_offered BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 12. VEHICLE LOGS (Fuel, Service, Repair, Breakdown)
-- ============================================================================
CREATE TABLE vehicle_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    reported_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    log_kind vehicle_log_type NOT NULL,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    odometer_km INTEGER,
    location TEXT,
    description TEXT NOT NULL,
    receipt_url TEXT,
    is_resolved BOOLEAN NOT NULL DEFAULT TRUE,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- ============================================================================
-- 13. TRAFFIC FINES (Traceable to Active Instructor / Learner)
-- ============================================================================
CREATE TABLE traffic_fines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    challan_no VARCHAR(80) UNIQUE NOT NULL,
    incident_time TIMESTAMPTZ NOT NULL,
    location TEXT,
    violation_type VARCHAR(120) NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    traced_lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
    traced_instructor_id UUID REFERENCES instructors(id) ON DELETE SET NULL,
    is_paid BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 14. INVOICES & PAYMENTS (Split School GST Fee vs 0% GST Govt RTO Fee)
-- ============================================================================
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,    -- e.g., 'FG-2026-0001'
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    enrollment_id UUID REFERENCES enrollments(id) ON DELETE SET NULL,
    school_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    cgst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,      -- 9% of school_fee
    sgst_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,      -- 9% of school_fee
    govt_rto_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,     -- 0% GST pass-through
    total_amount NUMERIC(10, 2) NOT NULL,
    amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(10, 2) NOT NULL,
    status invoice_status NOT NULL DEFAULT 'UNPAID',
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    method payment_method NOT NULL,
    reference_no VARCHAR(100),
    received_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 15. INSTRUCTOR PAYROLL
-- ============================================================================
CREATE TABLE instructor_payroll (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    instructor_id UUID NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
    period_month CHAR(7) NOT NULL,                 -- 'YYYY-MM'
    total_lessons INTEGER NOT NULL DEFAULT 0,
    total_hours NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    hourly_rate NUMERIC(10, 2) NOT NULL,
    gross_pay NUMERIC(10, 2) NOT NULL,
    deductions NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    net_pay NUMERIC(10, 2) NOT NULL,
    status payroll_status NOT NULL DEFAULT 'DRAFT',
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (instructor_id, period_month)
);

-- ============================================================================
-- 16. NOTIFICATIONS (Reminders, Expiry Alerts, Breakdown Reassignments)
-- ============================================================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'GENERAL',  -- 'LESSON', 'BREAKDOWN', 'LICENCE', 'PAYMENT', 'FLEET'
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
