-- Migration 08: Reset core RLS policies
-- Purpose: Remove legacy permissive policies and enforce current rules

DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'profiles',
        'inventory',
        'lots',
        'locations',
        'activity_logs',
        'waste_logs',
        'sds_docs'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', rec.policyname, rec.tablename);
  END LOOP;
END $$;

-- Ensure RLS enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sds_docs ENABLE ROW LEVEL SECURITY;

-- Helper functions
create or replace function public.profile_role(target_id uuid)
returns text
language sql
security definer
set row_security = off
as $$
  select role::text from public.profiles where id = target_id
$$;

create or replace function public.is_admin_or_tech()
returns boolean as $$
begin
  return public.profile_role(auth.uid()) in ('admin', 'lab_tech', 'lab_technician');
end;
$$ language plpgsql security definer;

-- ========================================================
-- PROFILES
-- ========================================================

create policy "Profiles read own" on public.profiles
  for select using (auth.uid() = id);

create policy "Profiles read all (admin)" on public.profiles
  for select using (public.profile_role(auth.uid()) = 'admin');

create policy "Profiles update own" on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role::text = public.profile_role(auth.uid())
  );

create policy "Profiles update all (admin)" on public.profiles
  for update
  using (public.profile_role(auth.uid()) = 'admin')
  with check (public.profile_role(auth.uid()) = 'admin');

-- ========================================================
-- INVENTORY
-- ========================================================

create policy "Inventory read" on public.inventory
  for select using (auth.role() = 'authenticated');

create policy "Inventory insert admin/tech" on public.inventory
  for insert with check (public.is_admin_or_tech());

create policy "Inventory update admin/tech" on public.inventory
  for update using (public.is_admin_or_tech())
  with check (public.is_admin_or_tech());

create policy "Inventory delete admin/tech" on public.inventory
  for delete using (public.is_admin_or_tech());

-- ========================================================
-- LOTS
-- ========================================================

create policy "Lots read" on public.lots
  for select using (auth.role() = 'authenticated');

create policy "Lots insert admin/tech" on public.lots
  for insert with check (public.is_admin_or_tech());

create policy "Lots update admin/tech" on public.lots
  for update using (public.is_admin_or_tech())
  with check (public.is_admin_or_tech());

create policy "Lots delete admin/tech" on public.lots
  for delete using (public.is_admin_or_tech());

-- ========================================================
-- LOCATIONS
-- ========================================================

create policy "Locations read" on public.locations
  for select using (auth.role() = 'authenticated');

create policy "Locations insert admin/tech" on public.locations
  for insert with check (public.is_admin_or_tech());

create policy "Locations update admin/tech" on public.locations
  for update using (public.is_admin_or_tech())
  with check (public.is_admin_or_tech());

create policy "Locations delete admin/tech" on public.locations
  for delete using (public.is_admin_or_tech());

-- ========================================================
-- ACTIVITY LOGS
-- ========================================================

create policy "Activity logs read" on public.activity_logs
  for select using (auth.role() = 'authenticated');

create policy "Activity logs insert" on public.activity_logs
  for insert with check (auth.role() = 'authenticated');

-- ========================================================
-- WASTE LOGS
-- ========================================================

create policy "Waste logs read" on public.waste_logs
  for select using (auth.role() = 'authenticated');

create policy "Waste logs insert admin/tech" on public.waste_logs
  for insert with check (public.is_admin_or_tech());

create policy "Waste logs update admin/tech" on public.waste_logs
  for update using (public.is_admin_or_tech())
  with check (public.is_admin_or_tech());

create policy "Waste logs delete admin/tech" on public.waste_logs
  for delete using (public.is_admin_or_tech());

-- ========================================================
-- SDS DOCS
-- ========================================================

create policy "SDS read" on public.sds_docs
  for select using (auth.role() = 'authenticated');

create policy "SDS insert admin/tech" on public.sds_docs
  for insert with check (public.is_admin_or_tech());

create policy "SDS update admin/tech" on public.sds_docs
  for update using (public.is_admin_or_tech())
  with check (public.is_admin_or_tech());

create policy "SDS delete admin/tech" on public.sds_docs
  for delete using (public.is_admin_or_tech());
