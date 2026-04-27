-- Migration 33: Add Risk Assessment field
-- Purpose: Store 5x5 Matrix values (Likelihood, Severity, Score)

ALTER TABLE public.experiments
  ADD COLUMN IF NOT EXISTS risk_assessment jsonb DEFAULT '{"likelihood": 1, "severity": 1, "score": 1}'::jsonb;
