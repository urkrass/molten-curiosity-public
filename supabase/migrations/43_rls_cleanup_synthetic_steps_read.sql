drop policy if exists "Synthetic steps read admin" on public.synthetic_steps;

create policy "Synthetic steps read admin" on public.synthetic_steps
  for select using (public.can_manage_accounts());
