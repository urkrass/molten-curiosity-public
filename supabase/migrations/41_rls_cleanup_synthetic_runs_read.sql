drop policy if exists "Synthetic runs read admin" on public.synthetic_runs;

create policy "Synthetic runs read admin" on public.synthetic_runs
  for select using (public.can_manage_accounts());
