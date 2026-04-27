-- Migration: Session Readiness Engine
-- Purpose: Add checklist and state fields to module_plans

alter table public.module_plans
  add column if not exists readiness_state text default 'pending',
  add column if not exists check_fume_hood boolean default false,
  add column if not exists check_extinguisher boolean default false,
  add column if not exists check_first_aid boolean default false,
  add column if not exists check_reagents_locked boolean default false,
  add column if not exists check_students_briefed boolean default false,
  add column if not exists briefing_notes text,
  add column if not exists checklists_completed_at timestamptz,
  add column if not exists checklists_completed_by uuid references auth.users(id) on delete set null;
