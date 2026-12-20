-- ============================================================================
-- FirstGear Driving School — Email Uniqueness, Duplicate UTR & Integrity Fixes
-- Run once in Supabase SQL Editor. Safe to re-run (idempotent).
-- ============================================================================

-- #6: Allow families (parents/children) to share a phone number; email is sole unique identity.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_phone_key;

-- #21: Case-insensitive unique email index so uppercase/lowercase duplicates cannot exist.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

-- #2: Prevent reusing the exact same transaction reference / UTR across two payments.
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_reference_no_unique
  ON payments (LOWER(reference_no))
  WHERE reference_no IS NOT NULL AND reference_no <> '';

-- Helpful index for overdue invoice & enrollment lookups
CREATE INDEX IF NOT EXISTS idx_invoices_enrollment_id ON invoices (enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date_status ON invoices (due_date, status);
