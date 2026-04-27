-- Create Profiles table to store Roles
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  role text default 'student', -- 'admin', 'lab_tech', 'teacher', 'student'
  email text,
  display_name text,
  created_at timestamptz default now()
);

-- Robustness: Ensure email column exists if table was already created by a previous run
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'email') then
    alter table public.profiles add column email text;
  end if;
end $$;

alter table public.profiles enable row level security;

-- Policies for Profiles
-- Users can read their own profile
create policy "Users can read own profile" on public.profiles
  for select using (auth.uid() = id);

-- Admins can view all profiles
create policy "Admins can view all profiles" on public.profiles
  for select using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role::text = 'admin'
    )
  );

-- Users can update their own profile
create policy "Users can update own profile" on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    AND role = (
      select role from public.profiles
      where id = auth.uid()
    )
  );

-- Admins can update all profiles
create policy "Admins can update all profiles" on public.profiles
  for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- Helper function to check for write access (Admin or Lab Tech)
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

-- ========================================================
-- INVENTORY & LOTS POLICIES
-- ========================================================

-- Read: All authenticated users
create policy "Enable read for authenticated users" on public.inventory
  for select using (auth.role() = 'authenticated');

create policy "Enable read for authenticated users" on public.lots
  for select using (auth.role() = 'authenticated');

create policy "Enable read for authenticated users" on public.locations
  for select using (auth.role() = 'authenticated');

-- Write: Admins and Lab Techs only
create policy "Enable write for admin/tech" on public.inventory
  for all using (public.is_admin_or_tech());

create policy "Enable write for admin/tech" on public.lots
  for all using (public.is_admin_or_tech());

create policy "Enable write for admin/tech" on public.locations
  for all using (public.is_admin_or_tech());

-- ========================================================
-- LOGS POLICIES
-- ========================================================

-- Activity Logs: Read all, Insert (system/all), No Update/Delete
create policy "Read logs all" on public.activity_logs
  for select using (auth.role() = 'authenticated');

create policy "Insert logs all" on public.activity_logs
  for insert with check (auth.role() = 'authenticated');

-- Waste Logs: Read all, Write Admin/Tech
create policy "Read waste logs all" on public.waste_logs
  for select using (auth.role() = 'authenticated');

create policy "Write waste logs admin/tech" on public.waste_logs
  for all using (public.is_admin_or_tech());

-- ========================================================
-- SDS POLICIES
-- ========================================================
create policy "Read SDS all" on public.sds_docs
  for select using (auth.role() = 'authenticated');

create policy "Write SDS admin/tech" on public.sds_docs
  for all using (public.is_admin_or_tech());
