drop policy if exists "Admin audit read" on public.admin_audit_logs;

create policy "Admin audit read" on public.admin_audit_logs
  for select using (public.can_manage_accounts());
