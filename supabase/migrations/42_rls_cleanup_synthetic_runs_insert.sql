drop policy if exists "Synthetic runs insert admin" on public.synthetic_runs;

create policy "Synthetic runs insert admin" on public.synthetic_runs
  for insert with check (public.can_manage_accounts());
