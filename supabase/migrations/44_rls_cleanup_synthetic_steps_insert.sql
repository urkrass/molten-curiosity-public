drop policy if exists "Synthetic steps insert admin" on public.synthetic_steps;

create policy "Synthetic steps insert admin" on public.synthetic_steps
  for insert with check (public.can_manage_accounts());
