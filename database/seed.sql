-- ============================================================================
-- FirstGear Driving School (Pune) — Initial Seed Data
-- Includes: 4 Courses, 12 Dual-Control Cars, 6 Scooters, Sample Road Sign Quiz
-- Note: Demo user passwords should be hashed via backend/seed script (bcrypt).
-- ============================================================================

-- 1. Four Official FirstGear Courses
INSERT INTO courses (
    code, name, vehicle_kind, school_fee, govt_rto_fee,
    total_lessons, lesson_duration_mins, includes_pickup,
    includes_theory, simulator_sessions, includes_licence_support, description
) VALUES
(
    'TWO_WHEELER',
    'Two-Wheeler Course',
    'SCOOTER',
    3500.00, 0.00, 10, 30, FALSE, TRUE, 0, FALSE,
    '10 riding lessons of 30 minutes on a scooter plus road signs class.'
),
(
    'CAR_LEARNER',
    'Car Learner Course',
    'CAR',
    7500.00, 0.00, 20, 45, TRUE, TRUE, 4, FALSE,
    '20 driving lessons of 45 minutes in a dual-control car, home pick-up, theory classes, and 4 simulator sessions.'
),
(
    'CAR_LICENCE',
    'Car + Licence Complete Package',
    'CAR',
    8500.00, 2000.00, 20, 45, TRUE, TRUE, 4, TRUE,
    'Everything in Car Learner plus RTO licence forms, driving test booking, and school car on test day (₹10,500 total base before GST on school fee).'
),
(
    'REFRESHER',
    'Refresher Confidence Lesson',
    'CAR',
    700.00, 0.00, 1, 60, FALSE, FALSE, 0, FALSE,
    'One-hour practical lesson for existing licence holders who want their driving confidence back.'
)
ON CONFLICT (code) DO NOTHING;

-- 2. Fleet: 12 Dual-Control Cars + 6 Scooters (Pune MH-12 registrations)
INSERT INTO vehicles (
    code, registration_no, model_name, vehicle_kind, is_dual_control,
    status, odometer_km, insurance_expiry, puc_expiry, next_service_due
) VALUES
('CAR-01', 'MH-12-FG-1001', 'Maruti Swift LXi Dual-Control', 'CAR', TRUE, 'AVAILABLE', 34200, CURRENT_DATE + INTERVAL '180 days', CURRENT_DATE + INTERVAL '90 days', CURRENT_DATE + INTERVAL '45 days'),
('CAR-02', 'MH-12-FG-1002', 'Maruti Swift LXi Dual-Control', 'CAR', TRUE, 'AVAILABLE', 41100, CURRENT_DATE + INTERVAL '140 days', CURRENT_DATE + INTERVAL '75 days', CURRENT_DATE + INTERVAL '30 days'),
('CAR-03', 'MH-12-FG-1003', 'Maruti WagonR Dual-Control', 'CAR', TRUE, 'AVAILABLE', 28900, CURRENT_DATE + INTERVAL '210 days', CURRENT_DATE + INTERVAL '120 days', CURRENT_DATE + INTERVAL '60 days'),
('CAR-04', 'MH-12-FG-1004', 'Maruti WagonR Dual-Control', 'CAR', TRUE, 'AVAILABLE', 52400, CURRENT_DATE + INTERVAL '95 days', CURRENT_DATE + INTERVAL '40 days', CURRENT_DATE + INTERVAL '5 days'),
('CAR-05', 'MH-12-FG-1005', 'Hyundai Grand i10 Dual-Control', 'CAR', TRUE, 'AVAILABLE', 31800, CURRENT_DATE + INTERVAL '200 days', CURRENT_DATE + INTERVAL '110 days', CURRENT_DATE + INTERVAL '50 days'),
('CAR-06', 'MH-12-FG-1006', 'Hyundai Grand i10 Dual-Control', 'CAR', TRUE, 'MAINTENANCE', 61200, CURRENT_DATE + INTERVAL '120 days', CURRENT_DATE + INTERVAL '60 days', CURRENT_DATE + INTERVAL '1 day'),
('CAR-07', 'MH-12-FG-1007', 'Maruti Alto K10 Dual-Control', 'CAR', TRUE, 'BREAKDOWN', 78400, CURRENT_DATE + INTERVAL '60 days', CURRENT_DATE + INTERVAL '30 days', CURRENT_DATE - INTERVAL '2 days'),
('CAR-08', 'MH-12-FG-1008', 'Maruti Alto K10 Dual-Control', 'CAR', TRUE, 'AVAILABLE', 44500, CURRENT_DATE + INTERVAL '150 days', CURRENT_DATE + INTERVAL '85 days', CURRENT_DATE + INTERVAL '25 days'),
('CAR-09', 'MH-12-FG-1009', 'Tata Tiago Dual-Control', 'CAR', TRUE, 'AVAILABLE', 19300, CURRENT_DATE + INTERVAL '300 days', CURRENT_DATE + INTERVAL '160 days', CURRENT_DATE + INTERVAL '80 days'),
('CAR-10', 'MH-12-FG-1010', 'Tata Tiago Dual-Control', 'CAR', TRUE, 'AVAILABLE', 22100, CURRENT_DATE + INTERVAL '280 days', CURRENT_DATE + INTERVAL '150 days', CURRENT_DATE + INTERVAL '70 days'),
('CAR-11', 'MH-12-FG-1011', 'Maruti Baleno Dual-Control', 'CAR', TRUE, 'AVAILABLE', 16800, CURRENT_DATE + INTERVAL '320 days', CURRENT_DATE + INTERVAL '170 days', CURRENT_DATE + INTERVAL '90 days'),
('CAR-12', 'MH-12-FG-1012', 'Honda Amaze Dual-Control', 'CAR', TRUE, 'AVAILABLE', 25600, CURRENT_DATE + INTERVAL '240 days', CURRENT_DATE + INTERVAL '130 days', CURRENT_DATE + INTERVAL '55 days'),
('SCOOT-01', 'MH-12-FG-2001', 'Honda Activa 6G', 'SCOOTER', FALSE, 'AVAILABLE', 14200, CURRENT_DATE + INTERVAL '6 days', CURRENT_DATE + INTERVAL '90 days', CURRENT_DATE + INTERVAL '30 days'),
('SCOOT-02', 'MH-12-FG-2002', 'Honda Activa 6G', 'SCOOTER', FALSE, 'AVAILABLE', 11800, CURRENT_DATE + INTERVAL '190 days', CURRENT_DATE + INTERVAL '100 days', CURRENT_DATE + INTERVAL '45 days'),
('SCOOT-03', 'MH-12-FG-2003', 'TVS Jupiter 110', 'SCOOTER', FALSE, 'AVAILABLE', 9400, CURRENT_DATE + INTERVAL '220 days', CURRENT_DATE + INTERVAL '110 days', CURRENT_DATE + INTERVAL '60 days'),
('SCOOT-04', 'MH-12-FG-2004', 'TVS Jupiter 110', 'SCOOTER', FALSE, 'AVAILABLE', 12900, CURRENT_DATE + INTERVAL '160 days', CURRENT_DATE + INTERVAL '80 days', CURRENT_DATE + INTERVAL '40 days'),
('SCOOT-05', 'MH-12-FG-2005', 'Suzuki Access 125', 'SCOOTER', FALSE, 'AVAILABLE', 8700, CURRENT_DATE + INTERVAL '260 days', CURRENT_DATE + INTERVAL '140 days', CURRENT_DATE + INTERVAL '75 days'),
('SCOOT-06', 'MH-12-FG-2006', 'Honda Activa 6G', 'SCOOTER', FALSE, 'AVAILABLE', 16400, CURRENT_DATE + INTERVAL '110 days', CURRENT_DATE + INTERVAL '50 days', CURRENT_DATE + INTERVAL '20 days')
ON CONFLICT (code) DO NOTHING;

-- 3. Sample Road Signs & Traffic Rules Quiz Questions (RTO Learner's Licence Prep)
INSERT INTO road_sign_questions (
    category, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
) VALUES
(
    'MANDATORY',
    'What does an octagonal red sign with white borders indicate?',
    'Give Way',
    'Stop completely before the stop line',
    'No Parking',
    'Speed Limit Ahead',
    'B',
    'An octagonal red sign is universally the mandatory STOP sign.'
),
(
    'TRAFFIC_RULES',
    'How many days must a learner wait after receiving a Learner''s Licence before taking the RTO permanent Driving Licence test?',
    '7 days',
    '15 days',
    '30 days',
    '90 days',
    'C',
    'Under the Motor Vehicles Act, a Learner''s Licence holder must wait at least 30 days and take the test within 6 months.'
),
(
    'TRAFFIC_RULES',
    'What is the validity period of an Indian Learner''s Licence?',
    '3 months',
    '6 months',
    '1 year',
    '2 years',
    'B',
    'A Learner''s Licence is valid for 6 months from the date of issue.'
),
(
    'CAUTIONARY',
    'Triangular road signs with a red border are used for which purpose?',
    'Mandatory orders',
    'Cautionary warnings about hazards ahead',
    'Informatory directions and facilities',
    'Parking zones',
    'B',
    'Triangular signs with red borders warn drivers of upcoming road hazards such as sharp turns, schools, or pedestrian crossings.'
),
(
    'TRAFFIC_RULES',
    'When approaching an uncontrolled pedestrian crossing with people waiting to cross, you should:',
    'Honk continuously and pass quickly',
    'Slow down, stop, and give way to pedestrians',
    'Flash headlights and maintain speed',
    'Overtake from the left side',
    'B',
    'Pedestrians always have right of way at zebra crossings.'
),
(
    'TRAFFIC_RULES',
    'When parking a vehicle facing uphill on a slope, you should turn the front wheels:',
    'Away from the kerb and engage first gear + handbrake',
    'Towards the kerb and keep in neutral',
    'Straight ahead with only gear engaged',
    'Does not matter on paved roads',
    'A',
    'Turning wheels away from the kerb ensures the tyre catches the kerb if the vehicle rolls back.'
);
