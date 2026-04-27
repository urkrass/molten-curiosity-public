-- Migration 28: Health probes v1
-- Purpose: Persist health check snapshots + storage probe policies

create table if not exists public.health_snapshots (
  id uuid default uuid_generate_v4() primary key,
  run_id uuid not null,
  check_name text not null,
  status text not null,
  latency_ms integer,
  error_message text,
  details jsonb default '{}'::jsonb,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

alter table public.health_snapshots enable row level security;

alter table public.health_snapshots
  drop constraint if exists health_snapshots_status_check;

alter table public.health_snapshots
  add constraint health_snapshots_status_check
  check (status in ('ok', 'warn', 'fail'));

drop policy if exists "Health snapshots read admin" on public.health_snapshots;
create policy "Health snapshots read admin" on public.health_snapshots
  for select using (public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health snapshots insert admin" on public.health_snapshots;
create policy "Health snapshots insert admin" on public.health_snapshots
  for insert with check (public.profile_role(auth.uid()) = 'admin' and actor_user_id = auth.uid());

create index if not exists idx_health_snapshots_created_at
  on public.health_snapshots(created_at desc);

create index if not exists idx_health_snapshots_check_time
  on public.health_snapshots(check_name, created_at desc);

create index if not exists idx_health_snapshots_run_id
  on public.health_snapshots(run_id);

insert into storage.buckets (id, name, public)
values ('health-probes', 'health-probes', false)
on conflict (id) do nothing;

drop policy if exists "Health probes storage read" on storage.objects;
create policy "Health probes storage read" on storage.objects
  for select using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage insert" on storage.objects;
create policy "Health probes storage insert" on storage.objects
  for insert with check (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage update" on storage.objects;
create policy "Health probes storage update" on storage.objects
  for update using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin')
  with check (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage delete" on storage.objects;
create policy "Health probes storage delete" on storage.objects
  for delete using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');
