-- Restore control-plane prerequisites before master-admin policy hardening.
-- Short migrations 27 and 29 still own their full admin-console and
-- synthetic-check definitions. This earlier migration only makes zero-state
-- replay possible for 20260329133000 without weakening its policies.

create table if not exists public.admin_audit_logs (
  id uuid default uuid_generate_v4() primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text,
  actor_role text,
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs(created_at desc);

create index if not exists idx_admin_audit_logs_actor
  on public.admin_audit_logs(actor_user_id)
  where actor_user_id is not null;

create index if not exists idx_admin_audit_logs_action
  on public.admin_audit_logs(action);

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
