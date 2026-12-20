-- ============================================================================
-- Add gender column to enquiries (idempotent — safe to re-run in Supabase)
-- ============================================================================
ALTER TABLE enquiries
  ADD COLUMN IF NOT EXISTS gender gender_type NOT NULL DEFAULT 'OTHER';
