-- Migration 27: Admin console foundation
-- Purpose: Admin-only audit logs and helper function

create or replace function public.is_admin()
returns boolean as $$
begin
  return public.profile_role(auth.uid()) = 'admin';
end;
$$ language plpgsql security definer;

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

alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admin audit read" on public.admin_audit_logs;
create policy "Admin audit read" on public.admin_audit_logs
  for select using (public.is_admin());

drop policy if exists "Admin audit insert" on public.admin_audit_logs;
create policy "Admin audit insert" on public.admin_audit_logs
  for insert with check (public.is_admin() and actor_user_id = auth.uid());

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs(created_at desc);

create index if not exists idx_admin_audit_logs_actor
  on public.admin_audit_logs(actor_user_id)
  where actor_user_id is not null;

create index if not exists idx_admin_audit_logs_action
  on public.admin_audit_logs(action);
