drop policy if exists "Admin audit insert" on public.admin_audit_logs;

create policy "Admin audit insert" on public.admin_audit_logs
  for insert with check (public.can_manage_accounts());
