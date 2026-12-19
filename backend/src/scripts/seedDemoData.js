/**
 * Realistic, idempotent FirstGear Driving School (Pune) demo seed script.
 * Safe to run multiple times — checks existing rows by unique keys before inserting.
 *
 * Usage:
 *   cd backend && npm run seed
 *
 * All demo accounts share the password: password123
 */
import bcrypt from "bcryptjs";
import { supabase } from "../config/supabase.js";
import { calculateGstInvoice, computeLicenceDates } from "../utils/businessRules.js";

const DEMO_PASSWORD = "password123";
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

function atIstToday(hour, minute = 0, dayOffset = 0) {
  const istOffsetMs = 5.5 * 60 * MIN;
  const nowIst = new Date(Date.now() + istOffsetMs);
  const utcMs = Date.UTC(
    nowIst.getUTCFullYear(),
    nowIst.getUTCMonth(),
    nowIst.getUTCDate() + dayOffset,
    hour,
    minute
  );
  return new Date(utcMs - istOffsetMs).toISOString();
}

async function ensureUser({ email, phone, full_name, role, gender, passwordHash }) {
  const { data: existing } = await supabase
    .from("users")
    .select("id, email, full_name, role")
    .eq("email", email)
    .maybeSingle();

  if (existing) return existing;

  const { data, error } = await supabase
    .from("users")
    .insert({
      email,
      phone,
      full_name,
      role,
      gender,
      password_hash: passwordHash,
      is_active: true,
    })
    .select("id, email, full_name, role")
    .single();

  if (error) throw new Error(`Failed to create user ${email}: ${error.message}`);
  return data;
}

async function ensureInstructor(userId, fields) {
  const { data: existing } = await supabase
    .from("instructors")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return existing;

  const { data, error } = await supabase
    .from("instructors")
    .insert({ user_id: userId, ...fields })
    .select("id")
    .single();
  if (error) throw new Error(`Failed to create instructor: ${error.message}`);
  return data;
}

async function ensureLearner(userId, fields) {
  const { data: existing } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return existing;

  const { data, error } = await supabase
    .from("learners")
    .insert({ user_id: userId, ...fields })
    .select("id")
    .single();
  if (error) throw new Error(`Failed to create learner: ${error.message}`);
  return data;
}

async function run() {
  console.log("Seeding FirstGear Driving School demo data...");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Lookup existing seeded courses & vehicles
  const [{ data: courses }, { data: vehicles }] = await Promise.all([
    supabase.from("courses").select("id, code, name, school_fee, govt_rto_fee, total_lessons, lesson_duration_mins"),
    supabase.from("vehicles").select("id, code, registration_no"),
  ]);

  if (!courses?.length || !vehicles?.length) {
    throw new Error("Run database/seed.sql first so courses and vehicles exist.");
  }

  const courseByCode = Object.fromEntries(courses.map((c) => [c.code, c]));
  const vehicleByCode = Object.fromEntries(vehicles.map((v) => [v.code, v]));

  // 2. Demo Users (all 5 roles)
  const adminUser = await ensureUser({
    email: "nandana@firstgear.in",
    phone: "+919820000001",
    full_name: "Nandana Nair",
    role: "ADMIN",
    gender: "FEMALE",
    passwordHash,
  });

  const suryaUser = await ensureUser({
    email: "surya@firstgear.in",
    phone: "+919820000002",
    full_name: "Surya Menon",
    role: "INSTRUCTOR",
    gender: "MALE",
    passwordHash,
  });

  const anitaUser = await ensureUser({
    email: "anita@firstgear.in",
    phone: "+919820000003",
    full_name: "Anita Kulkarni",
    role: "INSTRUCTOR",
    gender: "FEMALE",
    passwordHash,
  });

  await ensureUser({
    email: "vrindha.staff@firstgear.in",
    phone: "+919820000004",
    full_name: "Vrindha Rao",
    role: "STAFF",
    gender: "FEMALE",
    passwordHash,
  });

  const parentUser = await ensureUser({
    email: "parent@firstgear.in",
    phone: "+919820000005",
    full_name: "Rajesh Deshmukh",
    role: "PARENT",
    gender: "MALE",
    passwordHash,
  });

  const soorajUser = await ensureUser({
    email: "sooraj@firstgear.in",
    phone: "+919820000011",
    full_name: "Sooraj Deshmukh",
    role: "LEARNER",
    gender: "MALE",
    passwordHash,
  });

  const meeraUser = await ensureUser({
    email: "meera@firstgear.in",
    phone: "+919820000012",
    full_name: "Meera Joshi",
    role: "LEARNER",
    gender: "FEMALE",
    passwordHash,
  });

  const rohanUser = await ensureUser({
    email: "rohan@firstgear.in",
    phone: "+919820000013",
    full_name: "Rohan Patil",
    role: "LEARNER",
    gender: "MALE",
    passwordHash,
  });

  // 3. Instructor & Learner Profiles
  const suryaInst = await ensureInstructor(suryaUser.id, {
    staff_kind: "INSTRUCTOR",
    shift: "FULL_DAY",
    can_teach_car: true,
    can_teach_scooter: true,
    hourly_rate: 300,
    is_on_leave: false,
  });

  const anitaInst = await ensureInstructor(anitaUser.id, {
    staff_kind: "INSTRUCTOR",
    shift: "EVENING",
    can_teach_car: true,
    can_teach_scooter: true,
    hourly_rate: 320,
    is_on_leave: false,
  });

  const car01 = vehicleByCode["CAR-01"];
  const car02 = vehicleByCode["CAR-02"];
  const scoot01 = vehicleByCode["SCOOT-01"];

  const soorajLearner = await ensureLearner(soorajUser.id, {
    parent_user_id: parentUser.id,
    address: "Kothrud, Pune",
    pickup_address: "Flat 402, Karishma Society, Kothrud, Pune",
    needs_pickup: true,
    prefers_female_instructor: false,
    has_existing_ll: true,
    primary_vehicle_id: car01.id,
    kyc_verified: true,
  });

  const meeraLearner = await ensureLearner(meeraUser.id, {
    address: "Baner, Pune",
    pickup_address: "Balewadi High Street Gate 2, Baner, Pune",
    needs_pickup: true,
    prefers_female_instructor: true,
    has_existing_ll: false,
    primary_vehicle_id: car02.id,
    kyc_verified: true,
  });

  const rohanLearner = await ensureLearner(rohanUser.id, {
    address: "Shivajinagar, Pune",
    pickup_address: "FC Road Bus Stop, Shivajinagar, Pune",
    needs_pickup: false,
    prefers_female_instructor: false,
    has_existing_ll: false,
    primary_vehicle_id: scoot01.id,
    kyc_verified: false,
  });

  // 4. Enrollments (skip if already created)
  async function ensureEnrollment(learnerId, courseCode, completed, total) {
    const { data: existing } = await supabase
      .from("enrollments")
      .select("id")
      .eq("learner_id", learnerId)
      .eq("course_id", courseByCode[courseCode].id)
      .maybeSingle();
    if (existing) return existing;

    const { data, error } = await supabase
      .from("enrollments")
      .insert({
        learner_id: learnerId,
        course_id: courseByCode[courseCode].id,
        status: "ACTIVE",
        total_lessons: total,
        lessons_completed: completed,
        lessons_remaining: total - completed,
      })
      .select("id")
      .single();
    if (error) throw new Error(`Enrollment failed: ${error.message}`);
    return data;
  }

  const soorajEnroll = await ensureEnrollment(soorajLearner.id, "CAR_LICENCE", 11, 20);
  const meeraEnroll = await ensureEnrollment(meeraLearner.id, "CAR_LEARNER", 6, 20);
  const rohanEnroll = await ensureEnrollment(rohanLearner.id, "TWO_WHEELER", 3, 10);

  // 5. Lessons & Progress (only seed if lessons table is currently empty)
  const { count: existingLessons } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true });

  if ((existingLessons || 0) === 0) {
    const now = Date.now();
    const lessonSpecs = [
      // Past completed lessons for Surya (shows realistic history & weak skills)
      {
        enrollment_id: soorajEnroll.id,
        learner_id: soorajLearner.id,
        instructor_id: suryaInst.id,
        vehicle_id: car01.id,
        lesson_kind: "REGULAR",
        status: "COMPLETED",
        start_time: atIstToday(8, 0, -4),
        end_time: atIstToday(8, 45, -4),
        duration_mins: 45,
        pickup_required: true,
        pickup_address: "Karishma Society, Kothrud, Pune",
        progress: {
          steering_score: 4,
          clutch_control_score: 3,
          gear_shifting_score: 3,
          reverse_parking_score: 2,
          hill_start_score: 2,
          traffic_rules_score: 4,
          overall_rating: 3,
          skills_practised: ["Steering", "Clutch Control", "Reverse Parking", "Hill Start"],
          instructor_notes: "Steering is steady. Reverse parking and hill start still need practice.",
          next_lesson_focus: "Hill start bite point on Karve slope",
        },
      },
      {
        enrollment_id: soorajEnroll.id,
        learner_id: soorajLearner.id,
        instructor_id: suryaInst.id,
        vehicle_id: car01.id,
        lesson_kind: "REGULAR",
        status: "COMPLETED",
        start_time: atIstToday(8, 0, -2),
        end_time: atIstToday(8, 45, -2),
        duration_mins: 45,
        pickup_required: true,
        pickup_address: "Karishma Society, Kothrud, Pune",
        progress: {
          steering_score: 4,
          clutch_control_score: 4,
          gear_shifting_score: 4,
          reverse_parking_score: 2,
          hill_start_score: 2,
          traffic_rules_score: 4,
          overall_rating: 3,
          skills_practised: ["Steering", "Clutch Control", "Gear Shifting", "Reverse Parking", "Hill Start"],
          instructor_notes: "Gear shifts are much smoother. Still rolls back slightly on hill start.",
          next_lesson_focus: "Reverse parking between cones",
        },
      },
      // Today's completed lesson
      {
        enrollment_id: meeraEnroll.id,
        learner_id: meeraLearner.id,
        instructor_id: suryaInst.id,
        vehicle_id: car02.id,
        lesson_kind: "REGULAR",
        status: "COMPLETED",
        start_time: atIstToday(7, 0, 0),
        end_time: atIstToday(7, 45, 0),
        duration_mins: 45,
        pickup_required: true,
        pickup_address: "Balewadi High Street Gate 2, Baner, Pune",
        progress: {
          steering_score: 4,
          clutch_control_score: 3,
          gear_shifting_score: 4,
          reverse_parking_score: 3,
          hill_start_score: 3,
          traffic_rules_score: 5,
          overall_rating: 4,
          skills_practised: ["Steering", "Traffic Rules", "Gear Shifting"],
          instructor_notes: "Great traffic awareness and calm braking in Baner junction.",
          next_lesson_focus: "Smooth 2nd-to-3rd gear upshifts",
        },
      },
      // Currently IN_PROGRESS (ready to test Log Progress Notes right now!)
      {
        enrollment_id: soorajEnroll.id,
        learner_id: soorajLearner.id,
        instructor_id: suryaInst.id,
        vehicle_id: car01.id,
        lesson_kind: "REGULAR",
        status: "IN_PROGRESS",
        start_time: new Date(now - 10 * MIN).toISOString(),
        end_time: new Date(now + 35 * MIN).toISOString(),
        duration_mins: 45,
        pickup_required: true,
        pickup_address: "Karishma Society, Kothrud, Pune",
      },
      // Upcoming SCHEDULED lesson in 60 min
      {
        enrollment_id: rohanEnroll.id,
        learner_id: rohanLearner.id,
        instructor_id: suryaInst.id,
        vehicle_id: scoot01.id,
        lesson_kind: "REGULAR",
        status: "SCHEDULED",
        start_time: new Date(now + 60 * MIN).toISOString(),
        end_time: new Date(now + 90 * MIN).toISOString(),
        duration_mins: 30,
        pickup_required: false,
      },
      // Upcoming lesson in 2 days (with Anita)
      {
        enrollment_id: meeraEnroll.id,
        learner_id: meeraLearner.id,
        instructor_id: anitaInst.id,
        vehicle_id: car02.id,
        lesson_kind: "REGULAR",
        status: "SCHEDULED",
        start_time: atIstToday(17, 0, 2),
        end_time: atIstToday(17, 45, 2),
        duration_mins: 45,
        pickup_required: true,
        pickup_address: "Balewadi High Street Gate 2, Baner, Pune",
      },
    ];

    for (const spec of lessonSpecs) {
      const { progress, ...lessonData } = spec;
      const { data: inserted, error } = await supabase
        .from("lessons")
        .insert(lessonData)
        .select("id")
        .single();
      if (error) {
        console.warn("Skipping lesson insert:", error.message);
        continue;
      }
      if (progress) {
        await supabase.from("lesson_progress").insert({
          lesson_id: inserted.id,
          learner_id: lessonData.learner_id,
          instructor_id: lessonData.instructor_id,
          ...progress,
        });
      }
    }
    console.log("  Seeded demo lessons & progress notes.");
  }

  // 6. Road-sign quiz attempts (shows "Quiz Ready" badge for Sooraj)
  const { count: existingQuiz } = await supabase
    .from("quiz_attempts")
    .select("id", { count: "exact", head: true });
  if ((existingQuiz || 0) === 0) {
    await supabase.from("quiz_attempts").insert([
      { learner_id: soorajLearner.id, total_questions: 10, correct_answers: 9, score_percent: 90, passed: true, duration_seconds: 185 },
      { learner_id: soorajLearner.id, total_questions: 10, correct_answers: 8, score_percent: 80, passed: true, duration_seconds: 210 },
      { learner_id: meeraLearner.id, total_questions: 10, correct_answers: 6, score_percent: 60, passed: false, duration_seconds: 240 },
    ]);
    console.log("  Seeded quiz attempts.");
  }

  // 7. Enquiries (Calls, Walk-ins, WhatsApp)
  const { count: existingEnq } = await supabase
    .from("enquiries")
    .select("id", { count: "exact", head: true });
  if ((existingEnq || 0) === 0) {
    await supabase.from("enquiries").insert([
      {
        full_name: "Priya Kulkarni",
        phone: "+919820000101",
        source: "WHATSAPP",
        interested_course_id: courseByCode["CAR_LEARNER"].id,
        vehicle_kind: "CAR",
        prefers_female_instructor: true,
        wants_trial_first: true,
        status: "NEW",
        notes: "Office worker in Hinjewadi, wants 7 AM slot.",
      },
      {
        full_name: "Siddharth Naik",
        phone: "+919820000102",
        source: "WALK_IN",
        interested_course_id: courseByCode["TWO_WHEELER"].id,
        vehicle_kind: "SCOOTER",
        status: "TRIAL_BOOKED",
        notes: "College student turning 18 next week.",
      },
      {
        full_name: "Kavita Sharma",
        phone: "+919820000103",
        source: "CALL",
        interested_course_id: courseByCode["REFRESHER"].id,
        vehicle_kind: "CAR",
        has_existing_ll: true,
        status: "FOLLOW_UP",
        notes: "Already has DL, wants 3 confidence lessons in Pune traffic.",
      },
    ]);
    console.log("  Seeded enquiries.");
  }

  // 8. Licence applications (30-day wait & 6-month expiry tracking)
  const { count: existingLic } = await supabase
    .from("licence_applications")
    .select("id", { count: "exact", head: true });
  if ((existingLic || 0) === 0) {
    const llIssue = new Date(Date.now() - 40 * DAY).toISOString().slice(0, 10);
    const { dl_eligible_date, ll_expiry_date } = computeLicenceDates(llIssue);

    await supabase.from("licence_applications").insert([
      {
        learner_id: soorajLearner.id,
        enrollment_id: soorajEnroll.id,
        stage: "DL_ELIGIBLE",
        ll_number: "MH12-LL-2026-8841",
        ll_issue_date: llIssue,
        dl_eligible_date,
        ll_expiry_date,
        test_vehicle_id: car01.id,
        notes: "Ready for Pune RTO driving test slot in CAR-01.",
      },
      {
        learner_id: meeraLearner.id,
        enrollment_id: meeraEnroll.id,
        stage: "DOCUMENTS_COLLECTED",
        notes: "Aadhaar and address proof collected.",
      },
    ]);
    console.log("  Seeded licence applications.");
  }

  // 9. Invoices & Payments (split 18% GST school fee vs 0% GST govt RTO fee)
  const invSpecs = [
    {
      number: "FG-2026-0001",
      learnerId: soorajLearner.id,
      enrollId: soorajEnroll.id,
      course: courseByCode["CAR_LICENCE"],
      paid: 6000,
      method: "UPI",
    },
    {
      number: "FG-2026-0002",
      learnerId: meeraLearner.id,
      enrollId: meeraEnroll.id,
      course: courseByCode["CAR_LEARNER"],
      paid: 8850,
      method: "CARD",
    },
  ];

  for (const spec of invSpecs) {
    const { data: existing } = await supabase
      .from("invoices")
      .select("id")
      .eq("invoice_number", spec.number)
      .maybeSingle();
    if (existing) continue;

    const totals = calculateGstInvoice(spec.course.school_fee, spec.course.govt_rto_fee);
    const balance = Math.max(0, Number((totals.total_amount - spec.paid).toFixed(2)));
    const status = balance === 0 ? "PAID" : spec.paid > 0 ? "PARTIAL" : "UNPAID";

    const { data: inv, error } = await supabase
      .from("invoices")
      .insert({
        invoice_number: spec.number,
        learner_id: spec.learnerId,
        enrollment_id: spec.enrollId,
        ...totals,
        amount_paid: spec.paid,
        balance_due: balance,
        status,
      })
      .select("id")
      .single();

    if (!error && spec.paid > 0) {
      await supabase.from("payments").insert({
        invoice_id: inv.id,
        amount: spec.paid,
        method: spec.method,
        reference_no: `DEMO-${spec.number}`,
        received_by_user_id: adminUser.id,
      });
    }
  }

  // 10. Previous month payroll record for Surya
  const prevMonth = new Date();
  prevMonth.setUTCMonth(prevMonth.getUTCMonth() - 1);
  const periodMonth = `${prevMonth.getUTCFullYear()}-${String(prevMonth.getUTCMonth() + 1).padStart(2, "0")}`;

  const { data: existingPayroll } = await supabase
    .from("instructor_payroll")
    .select("id")
    .eq("instructor_id", suryaInst.id)
    .eq("period_month", periodMonth)
    .maybeSingle();

  if (!existingPayroll) {
    await supabase.from("instructor_payroll").insert({
      instructor_id: suryaInst.id,
      period_month: periodMonth,
      total_lessons: 64,
      total_hours: 48.0,
      hourly_rate: 300.0,
      gross_pay: 14400.0,
      deductions: 0.0,
      net_pay: 14400.0,
      status: "PAID",
      paid_at: new Date().toISOString(),
    });
    console.log("  Seeded previous month instructor payroll.");
  }

  console.log("\nDone! Demo logins (all use password: password123):");
  console.log("  Admin:      nandana@firstgear.in");
  console.log("  Instructor: surya@firstgear.in");
  console.log("  Instructor: anita@firstgear.in");
  console.log("  Staff:      vrindha.staff@firstgear.in");
  console.log("  Parent:     parent@firstgear.in");
  console.log("  Learner:    sooraj@firstgear.in");
  console.log("  Learner:    meera@firstgear.in");
  console.log("  Learner:    rohan@firstgear.in");
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
