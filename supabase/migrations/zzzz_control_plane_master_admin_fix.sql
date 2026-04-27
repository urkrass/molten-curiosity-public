-- Final control-plane override for lexical migration order.
-- Admin console and probe records must remain master-admin only even though
-- legacy admin-console and synthetic-check migrations run later lexically.

do $$
declare
  rec record;
begin
  for rec in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'health_snapshots',
        'synthetic_runs',
        'synthetic_steps',
        'integrity_checks',
        'integrity_runs',
        'integrity_violations',
        'admin_audit_logs',
        'system_errors'
      )
  loop
    execute format('drop policy if exists %I on public.%I', rec.policyname, rec.tablename);
  end loop;
end $$;

alter table if exists public.health_snapshots enable row level security;
alter table if exists public.synthetic_runs enable row level security;
alter table if exists public.synthetic_steps enable row level security;
alter table if exists public.integrity_checks enable row level security;
alter table if exists public.integrity_runs enable row level security;
alter table if exists public.integrity_violations enable row level security;
alter table if exists public.admin_audit_logs enable row level security;
alter table if exists public.system_errors enable row level security;

create policy "Control plane health snapshots master-admin"
  on public.health_snapshots
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane synthetic runs master-admin"
  on public.synthetic_runs
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane synthetic steps master-admin"
  on public.synthetic_steps
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane integrity checks master-admin"
  on public.integrity_checks
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane integrity runs master-admin"
  on public.integrity_runs
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane integrity violations master-admin"
  on public.integrity_violations
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane audit logs master-admin"
  on public.admin_audit_logs
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "Control plane system errors master-admin"
  on public.system_errors
  for all
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());
