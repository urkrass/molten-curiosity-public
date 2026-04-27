-- Migration 29: Synthetic transaction checks
-- Purpose: Persist synthetic run results and step-level telemetry

create table if not exists public.synthetic_runs (
  id uuid default uuid_generate_v4() primary key,
  flow_name text not null,
  status text not null,
  duration_ms integer,
  error_message text,
  source text default 'manual',
  environment text,
  details jsonb default '{}'::jsonb,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.synthetic_steps (
  id uuid default uuid_generate_v4() primary key,
  run_id uuid references public.synthetic_runs(id) on delete cascade,
  step_name text not null,
  status text not null,
  latency_ms integer,
  error_message text,
  details jsonb default '{}'::jsonb,
  step_order integer,
  created_at timestamptz default now()
);

alter table public.synthetic_runs enable row level security;
alter table public.synthetic_steps enable row level security;

alter table public.synthetic_runs
  drop constraint if exists synthetic_runs_status_check;

alter table public.synthetic_runs
  add constraint synthetic_runs_status_check
  check (status in ('running', 'ok', 'warn', 'fail'));

alter table public.synthetic_steps
  drop constraint if exists synthetic_steps_status_check;

alter table public.synthetic_steps
  add constraint synthetic_steps_status_check
  check (status in ('running', 'ok', 'warn', 'fail'));

drop policy if exists "Synthetic runs read admin" on public.synthetic_runs;
create policy "Synthetic runs read admin" on public.synthetic_runs
  for select using (public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Synthetic runs insert admin" on public.synthetic_runs;
create policy "Synthetic runs insert admin" on public.synthetic_runs
  for insert with check (public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Synthetic steps read admin" on public.synthetic_steps;
create policy "Synthetic steps read admin" on public.synthetic_steps
  for select using (public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Synthetic steps insert admin" on public.synthetic_steps;
create policy "Synthetic steps insert admin" on public.synthetic_steps
  for insert with check (public.profile_role(auth.uid()) = 'admin');

create index if not exists idx_synthetic_runs_created_at
  on public.synthetic_runs(created_at desc);

create index if not exists idx_synthetic_runs_flow_time
  on public.synthetic_runs(flow_name, created_at desc);

create index if not exists idx_synthetic_runs_status
  on public.synthetic_runs(status);

create index if not exists idx_synthetic_steps_run
  on public.synthetic_steps(run_id);

create index if not exists idx_synthetic_steps_created_at
  on public.synthetic_steps(created_at desc);
