-- Migration 05c: RLS function and profile policies
-- Purpose: Ensure is_admin_or_tech handles role enums and add profile update policies

-- Update helper function (role enum-safe)
create or replace function public.is_admin_or_tech()
returns boolean as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid()
    and role::text in ('admin', 'lab_tech', 'lab_technician')
  );
end;
$$ language plpgsql security definer;

-- Users can update their own profile (no role changes)
do $$
begin
  drop policy if exists "Users can update own profile" on public.profiles;
  create policy "Users can update own profile" on public.profiles
    for update
    using (auth.uid() = id)
    with check (
      auth.uid() = id
      and role::text = (
        select role::text from public.profiles
        where id = auth.uid()
      )
    );
end $$;

-- Admins can update all profiles
do $$
begin
  drop policy if exists "Admins can update all profiles" on public.profiles;
  create policy "Admins can update all profiles" on public.profiles
    for update
    using (
      exists (
        select 1 from public.profiles
        where id = auth.uid() and role::text = 'admin'
      )
    )
    with check (
      exists (
        select 1 from public.profiles
        where id = auth.uid() and role::text = 'admin'
      )
    );
end $$;
