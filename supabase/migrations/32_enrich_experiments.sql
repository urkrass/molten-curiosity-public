-- Migration 32: Enrich experiments with metadata and pedagogy
-- Purpose: Add description, duration, difficulty, tags, learning objectives, and variables

ALTER TABLE public.experiments
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS duration integer, -- in minutes
  ADD COLUMN IF NOT EXISTS difficulty text, -- 'Easy', 'Medium', 'Hard'
  ADD COLUMN IF NOT EXISTS tags text[],
  ADD COLUMN IF NOT EXISTS learning_outcomes text[],
  ADD COLUMN IF NOT EXISTS variables jsonb DEFAULT '{"independent": "", "dependent": "", "control": ""}'::jsonb;

-- Update existing experiments with default empty values if needed (optional, null is fine)
