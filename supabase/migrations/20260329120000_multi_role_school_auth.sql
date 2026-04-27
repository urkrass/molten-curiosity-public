-- Migration 36: Multi-role school auth and strict school-local access
-- Purpose: move authorization to public.user_roles, keep profiles as identity state,
-- and tighten access for school deployment.

create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (user_id, role)
);

alter table public.user_roles enable row level security;

alter table public.profiles
  add column if not exists account_status text not null default 'active',
  add column if not exists must_change_password boolean not null default false,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.normalize_app_role(input_role text)
returns text
language plpgsql
immutable
as $$
declare
  normalized text;
begin
  normalized := lower(trim(coalesce(input_role, '')));

  if normalized = '' then
    return null;
  end if;

  if normalized = 'lab_technician' then
    return 'lab_tech';
  end if;

  if normalized in ('master_admin', 'admin', 'lab_tech', 'director', 'teacher', 'student') then
    return normalized;
  end if;

  return null;
end;
$$;

create or replace function public.legacy_profile_role(input_role text)
returns text
language plpgsql
immutable
as $$
declare
  normalized text;
begin
  normalized := public.normalize_app_role(input_role);
  if normalized = 'master_admin' then
    return 'admin';
  end if;
  return coalesce(normalized, 'student');
end;
$$;

update public.profiles
set role = public.legacy_profile_role(role)
where role is distinct from public.legacy_profile_role(role);

do $$
begin
  alter table public.profiles drop constraint if exists profiles_role_check;
  alter table public.profiles add constraint profiles_role_check
    check (role::text in ('master_admin', 'admin', 'lab_tech', 'director', 'teacher', 'student'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.profiles drop constraint if exists profiles_account_status_check;
  alter table public.profiles add constraint profiles_account_status_check
    check (account_status in ('active', 'disabled'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.user_roles drop constraint if exists user_roles_role_check;
  alter table public.user_roles add constraint user_roles_role_check
    check (role in ('master_admin', 'admin', 'lab_tech', 'director', 'teacher', 'student'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_user_roles_role
  on public.user_roles(role);

create index if not exists idx_user_roles_user
  on public.user_roles(user_id);

create or replace function public.touch_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_profile_updated_at();

insert into public.user_roles (user_id, role)
select p.id, public.normalize_app_role(p.role)
from public.profiles p
where public.normalize_app_role(p.role) is not null
on conflict (user_id, role) do nothing;

create or replace function public.user_roles_for(target_id uuid default auth.uid())
returns text[]
language sql
security definer
set search_path = public
set row_security = off
as $$
  select coalesce(
    array_agg(role order by
      case role
        when 'master_admin' then 0
        when 'admin' then 1
        when 'lab_tech' then 2
        when 'teacher' then 3
        when 'director' then 4
        when 'student' then 5
        else 99
      end
    ),
    array[]::text[]
  )
  from (
    select distinct public.normalize_app_role(ur.role) as role
    from public.user_roles ur
    where ur.user_id = target_id
      and public.normalize_app_role(ur.role) is not null
  ) ordered_roles
$$;

create or replace function public.has_role(required_role text, target_id uuid default auth.uid())
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = target_id
      and ur.role = public.normalize_app_role(required_role)
  )
$$;

create or replace function public.has_any_role(required_roles text[], target_id uuid default auth.uid())
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = target_id
      and ur.role = any(
        array(
          select public.normalize_app_role(value)
          from unnest(required_roles) as value
          where public.normalize_app_role(value) is not null
        )
      )
  )
$$;

create or replace function public.is_master_admin()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select public.has_role('master_admin')
$$;

create or replace function public.can_manage_accounts()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select public.is_master_admin()
$$;

create or replace function public.profile_role(target_id uuid)
returns text
language sql
security definer
set search_path = public
set row_security = off
as $$
  select coalesce(
    (
      select case
        when public.normalize_app_role(ur.role) in ('master_admin', 'admin') then 'admin'
        else public.normalize_app_role(ur.role)
      end
      from public.user_roles ur
      where ur.user_id = target_id
        and public.normalize_app_role(ur.role) is not null
      order by
        case public.normalize_app_role(ur.role)
          when 'master_admin' then 0
          when 'admin' then 1
          when 'lab_tech' then 2
          when 'teacher' then 3
          when 'director' then 4
          when 'student' then 5
          else 99
        end
      limit 1
    ),
    (
      select public.legacy_profile_role(p.role)
      from public.profiles p
      where p.id = target_id
      limit 1
    ),
    'student'
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select public.has_any_role(array['master_admin', 'admin'])
$$;

create or replace function public.is_admin_or_tech()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech'])
$$;

create or replace function public.is_teacher_or_admin()
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher'])
$$;

create or replace function public.sync_profile_legacy_role(target_id uuid)
returns void
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  computed_role text;
begin
  select coalesce(
    (
      select case
        when public.normalize_app_role(ur.role) in ('master_admin', 'admin') then 'admin'
        else public.normalize_app_role(ur.role)
      end
      from public.user_roles ur
      where ur.user_id = target_id
        and public.normalize_app_role(ur.role) is not null
      order by
        case public.normalize_app_role(ur.role)
          when 'master_admin' then 0
          when 'admin' then 1
          when 'lab_tech' then 2
          when 'teacher' then 3
          when 'director' then 4
          when 'student' then 5
          else 99
        end
      limit 1
    ),
    'student'
  )
  into computed_role;

  update public.profiles
  set role = computed_role,
      updated_at = now()
  where id = target_id;
end;
$$;

create or replace function public.handle_user_roles_sync()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
begin
  perform public.sync_profile_legacy_role(coalesce(new.user_id, old.user_id));
  return coalesce(new, old);
end;
$$;

drop trigger if exists user_roles_sync_profile_role on public.user_roles;
create trigger user_roles_sync_profile_role
  after insert or update or delete on public.user_roles
  for each row execute function public.handle_user_roles_sync();

update public.profiles p
set role = public.profile_role(p.id)
where p.role is distinct from public.profile_role(p.id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  metadata_roles text[];
  derived_role text;
  creator_id uuid;
begin
  metadata_roles := array(
    select public.normalize_app_role(value)
    from jsonb_array_elements_text(coalesce(new.raw_user_meta_data->'roles', '[]'::jsonb)) as value
    where public.normalize_app_role(value) is not null
  );

  derived_role := coalesce(
    public.legacy_profile_role(metadata_roles[1]),
    public.legacy_profile_role(new.raw_user_meta_data->>'role'),
    'student'
  );

  creator_id := nullif(new.raw_user_meta_data->>'created_by', '')::uuid;

  insert into public.profiles (
    id,
    email,
    full_name,
    display_name,
    role,
    account_status,
    must_change_password,
    created_by,
    updated_at
  )
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name'),
    derived_role,
    coalesce(new.raw_user_meta_data->>'account_status', 'active'),
    coalesce((new.raw_user_meta_data->>'must_change_password')::boolean, false),
    creator_id,
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        account_status = excluded.account_status,
        must_change_password = excluded.must_change_password,
        updated_at = now();

  if metadata_roles is not null and array_length(metadata_roles, 1) > 0 then
    insert into public.user_roles (user_id, role, assigned_by)
    select new.id, role_value, creator_id
    from unnest(metadata_roles) as role_value
    on conflict (user_id, role) do nothing;
  else
    insert into public.user_roles (user_id, role, assigned_by)
    values (
      new.id,
      coalesce(public.normalize_app_role(new.raw_user_meta_data->>'role'), 'student'),
      creator_id
    )
    on conflict (user_id, role) do nothing;
  end if;

  perform public.sync_profile_legacy_role(new.id);

  return new;
end;
$$;

drop policy if exists "User roles read own" on public.user_roles;
drop policy if exists "User roles read master-admin" on public.user_roles;
drop policy if exists "User roles insert master-admin" on public.user_roles;
drop policy if exists "User roles update master-admin" on public.user_roles;
drop policy if exists "User roles delete master-admin" on public.user_roles;

create policy "User roles read own" on public.user_roles
  for select using (auth.uid() = user_id);

create policy "User roles read master-admin" on public.user_roles
  for select using (public.can_manage_accounts());

create policy "User roles insert master-admin" on public.user_roles
  for insert with check (public.can_manage_accounts());

create policy "User roles update master-admin" on public.user_roles
  for update using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

create policy "User roles delete master-admin" on public.user_roles
  for delete using (public.can_manage_accounts());

do $$
declare
  rec record;
begin
  for rec in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', rec.policyname);
  end loop;
end $$;

create policy "Profiles read own" on public.profiles
  for select using (auth.uid() = id);

create policy "Profiles read all master-admin" on public.profiles
  for select using (public.can_manage_accounts());

create policy "Profiles update own" on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (
      select role from public.profiles current_profile
      where current_profile.id = auth.uid()
    )
    and account_status = (
      select account_status from public.profiles current_profile
      where current_profile.id = auth.uid()
    )
    and must_change_password = (
      select must_change_password from public.profiles current_profile
      where current_profile.id = auth.uid()
    )
    and created_by is not distinct from (
      select created_by from public.profiles current_profile
      where current_profile.id = auth.uid()
    )
  );

create policy "Profiles update all master-admin" on public.profiles
  for update
  using (public.can_manage_accounts())
  with check (public.can_manage_accounts());

do $$
declare
  rec record;
begin
  for rec in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'inventory',
        'lots',
        'locations',
        'activity_logs',
        'waste_logs',
        'sds_docs',
        'modules',
        'experiments',
        'experiment_requirements',
        'module_plans'
      )
  loop
    execute format('drop policy if exists %I on public.%I', rec.policyname, rec.tablename);
  end loop;
end $$;

create policy "Inventory read school roles" on public.inventory
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Inventory insert ops roles" on public.inventory
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Inventory update ops roles" on public.inventory
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Inventory delete ops roles" on public.inventory
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Lots read school roles" on public.lots
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Lots insert ops roles" on public.lots
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Lots update ops roles" on public.lots
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Lots delete ops roles" on public.lots
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Locations read school roles" on public.locations
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Locations insert ops roles" on public.locations
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Locations update ops roles" on public.locations
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Locations delete ops roles" on public.locations
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Activity logs read school roles" on public.activity_logs
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Activity logs insert authenticated" on public.activity_logs
  for insert with check (auth.role() = 'authenticated');

create policy "Waste logs read school roles" on public.waste_logs
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Waste logs insert ops roles" on public.waste_logs
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Waste logs update ops roles" on public.waste_logs
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "Waste logs delete ops roles" on public.waste_logs
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "SDS read school roles" on public.sds_docs
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "SDS insert ops roles" on public.sds_docs
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "SDS update ops roles" on public.sds_docs
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));
create policy "SDS delete ops roles" on public.sds_docs
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Modules read school staff" on public.modules
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Modules write curriculum roles" on public.modules
  for all using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

create policy "Experiments read school staff" on public.experiments
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Experiments write curriculum roles" on public.experiments
  for all using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

create policy "Experiment requirements read school staff" on public.experiment_requirements
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Experiment requirements write curriculum roles" on public.experiment_requirements
  for all using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

create policy "Module plans read school staff" on public.module_plans
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));
create policy "Module plans insert curriculum roles" on public.module_plans
  for insert with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));
create policy "Module plans update curriculum roles" on public.module_plans
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));
create policy "Module plans delete curriculum roles" on public.module_plans
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

do $$
declare
  rec record;
begin
  for rec in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('incidents', 'incident_links', 'incident_attachments')
  loop
    execute format('drop policy if exists %I on public.%I', rec.policyname, rec.tablename);
  end loop;
end $$;

create policy "Incidents read school roles or reporter" on public.incidents
  for select using (
    public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
    or auth.uid() = reported_by
  );

create policy "Incidents insert reporter" on public.incidents
  for insert with check (auth.uid() = reported_by);

create policy "Incidents update ops roles" on public.incidents
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Incidents update reporter open" on public.incidents
  for update using (auth.uid() = reported_by and status = 'open')
  with check (auth.uid() = reported_by and status = 'open');

create policy "Incidents delete ops roles" on public.incidents
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Incident links read permitted incidents" on public.incident_links
  for select using (
    exists (
      select 1
      from public.incidents incident
      where incident.id = incident_links.incident_id
        and (
          public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
          or incident.reported_by = auth.uid()
        )
    )
  );

create policy "Incident links insert authenticated" on public.incident_links
  for insert with check (auth.role() = 'authenticated');

create policy "Incident links update ops roles" on public.incident_links
  for update using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Incident links delete ops roles" on public.incident_links
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

create policy "Incident attachments read permitted incidents" on public.incident_attachments
  for select using (
    exists (
      select 1
      from public.incidents incident
      where incident.id = incident_attachments.incident_id
        and (
          public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
          or incident.reported_by = auth.uid()
        )
    )
  );

create policy "Incident attachments insert authenticated" on public.incident_attachments
  for insert with check (auth.role() = 'authenticated');

create policy "Incident attachments delete ops or owner" on public.incident_attachments
  for delete using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']) or auth.uid() = uploaded_by);

drop policy if exists "Incident attachments storage read" on storage.objects;
drop policy if exists "Incident attachments storage insert" on storage.objects;
drop policy if exists "Incident attachments storage delete" on storage.objects;

create policy "Incident attachments storage read" on storage.objects
  for select using (
    bucket_id = 'incident-attachments'
    and auth.role() = 'authenticated'
  );

create policy "Incident attachments storage insert" on storage.objects
  for insert with check (
    bucket_id = 'incident-attachments'
    and auth.role() = 'authenticated'
  );

create policy "Incident attachments storage delete" on storage.objects
  for delete using (
    bucket_id = 'incident-attachments'
    and (public.has_any_role(array['master_admin', 'admin', 'lab_tech']) or auth.uid() = owner)
  );

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'director', true, 365
from public.training_modules
where slug in ('basic_lab_safety', 'chemical_handling')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'master_admin', true, 365
from public.training_modules
where slug in ('basic_lab_safety', 'chemical_handling', 'storage_compatibility', 'waste_handling', 'equipment_safety', 'inventory_receiving')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.onboarding_checklists (role, title_key, active)
values
  ('director', 'onboarding.checklists.director.title', true),
  ('master_admin', 'onboarding.checklists.master_admin.title', true)
on conflict (role) do update set
  title_key = excluded.title_key,
  active = excluded.active;

insert into public.onboarding_items (checklist_id, item_key, description_key, order_index, required)
select c.id, i.item_key, i.description_key, i.order_index, i.required
from public.onboarding_checklists c
join (
  values
    ('director', 'director_review_safety', 'onboarding.items.director_review_safety.description', 1, true),
    ('director', 'director_review_readiness', 'onboarding.items.director_review_readiness.description', 2, true),
    ('director', 'director_review_incidents', 'onboarding.items.director_review_incidents.description', 3, true),
    ('master_admin', 'master_admin_access_review', 'onboarding.items.master_admin_access_review.description', 1, true),
    ('master_admin', 'master_admin_credential_policy', 'onboarding.items.master_admin_credential_policy.description', 2, true),
    ('master_admin', 'master_admin_backup_review', 'onboarding.items.master_admin_backup_review.description', 3, true)
) as i(role, item_key, description_key, order_index, required)
on c.role = i.role
on conflict (checklist_id, item_key) do update set
  description_key = excluded.description_key,
  order_index = excluded.order_index,
  required = excluded.required;
