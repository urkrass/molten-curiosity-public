-- Migration 18: Activity log location tracking
-- Purpose: Support movement report filters by location

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS from_location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS to_location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_activity_logs_from_location
  ON public.activity_logs(from_location_id, timestamp DESC)
  WHERE from_location_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_activity_logs_to_location
  ON public.activity_logs(to_location_id, timestamp DESC)
  WHERE to_location_id IS NOT NULL;
