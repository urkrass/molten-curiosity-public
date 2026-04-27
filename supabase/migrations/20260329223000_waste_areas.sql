create or replace function public.can_use_local_waste_area(target_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher'], target_id);
$$;

create or replace function public.can_manage_central_waste(target_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech'], target_id);
$$;

create table if not exists public.waste_areas (
  id uuid default uuid_generate_v4() primary key,
  name text not null unique,
  area_type text not null,
  location_id uuid references public.locations(id) on delete set null,
  status text not null default 'active',
  responsible_user_id uuid references auth.users(id) on delete set null,
  responsible_name text,
  allowed_waste_stream_ids uuid[] not null default '{}'::uuid[],
  max_volume_ml numeric not null default 5000,
  inspection_frequency_days integer not null default 7,
  access_roles text[] not null default array['teacher', 'lab_tech', 'admin', 'master_admin'],
  hazard_profile jsonb not null default '{}'::jsonb,
  signage_profile jsonb not null default '{}'::jsonb,
  scene_layout jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.waste_areas drop constraint if exists waste_areas_area_type_check;
  alter table public.waste_areas add constraint waste_areas_area_type_check
    check (area_type in ('local_accumulation', 'central_storage'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.waste_areas drop constraint if exists waste_areas_status_check;
  alter table public.waste_areas add constraint waste_areas_status_check
    check (status in ('active', 'blocked'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists waste_areas_touch_updated_at on public.waste_areas;
create trigger waste_areas_touch_updated_at
  before update on public.waste_areas
  for each row execute function public.touch_updated_at_column();

create index if not exists idx_waste_areas_type_status
  on public.waste_areas(area_type, status);

create table if not exists public.waste_area_inspections (
  id uuid default uuid_generate_v4() primary key,
  waste_area_id uuid not null references public.waste_areas(id) on delete cascade,
  inspected_at timestamptz not null default now(),
  inspector_user_id uuid references auth.users(id) on delete set null,
  inspector_name text,
  result text not null default 'pass',
  notes text,
  next_due_date timestamptz,
  created_at timestamptz not null default now()
);

do $$
begin
  alter table public.waste_area_inspections drop constraint if exists waste_area_inspections_result_check;
  alter table public.waste_area_inspections add constraint waste_area_inspections_result_check
    check (result in ('pass', 'warning', 'fail'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_waste_area_inspections_area_date
  on public.waste_area_inspections(waste_area_id, inspected_at desc);

create table if not exists public.waste_area_transfers (
  id uuid default uuid_generate_v4() primary key,
  waste_container_id uuid not null references public.waste_containers(id) on delete cascade,
  from_area_id uuid references public.waste_areas(id) on delete set null,
  to_area_id uuid not null references public.waste_areas(id) on delete cascade,
  transferred_at timestamptz not null default now(),
  transferred_by uuid references auth.users(id) on delete set null,
  transferred_by_name text,
  reason text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_waste_area_transfers_container_date
  on public.waste_area_transfers(waste_container_id, transferred_at desc);

alter table public.waste_containers
  add column if not exists waste_area_id uuid references public.waste_areas(id) on delete set null;

create index if not exists idx_waste_containers_area
  on public.waste_containers(waste_area_id);

create or replace function public.validate_waste_container_area()
returns trigger
language plpgsql
as $$
declare
  target_area public.waste_areas%rowtype;
begin
  if new.waste_area_id is null then
    return new;
  end if;

  select *
  into target_area
  from public.waste_areas
  where id = new.waste_area_id;

  if not found then
    raise exception 'Unknown waste area %.', new.waste_area_id;
  end if;

  if target_area.status = 'blocked' then
    raise exception 'Blocked waste area cannot accept new containers.';
  end if;

  if cardinality(target_area.allowed_waste_stream_ids) > 0
     and new.waste_stream_id is not null
     and not (new.waste_stream_id = any(target_area.allowed_waste_stream_ids)) then
    raise exception 'Waste stream is not allowed in the selected waste area.';
  end if;

  if target_area.location_id is not null then
    new.location_id := target_area.location_id;
    new.approved_location_id := target_area.location_id;
  end if;

  if new.status = 'closed' and target_area.area_type = 'local_accumulation' then
    raise exception 'Containers in local hazardous waste stations must transfer to central storage before closure.';
  end if;

  return new;
end;
$$;

drop trigger if exists waste_containers_validate_area on public.waste_containers;
create trigger waste_containers_validate_area
  before insert or update on public.waste_containers
  for each row execute function public.validate_waste_container_area();

alter table public.waste_areas enable row level security;
alter table public.waste_area_inspections enable row level security;
alter table public.waste_area_transfers enable row level security;

drop policy if exists "Waste areas read materials roles" on public.waste_areas;
create policy "Waste areas read materials roles" on public.waste_areas
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste areas write ops roles" on public.waste_areas;
create policy "Waste areas write ops roles" on public.waste_areas
  for all using (public.can_manage_central_waste())
  with check (public.can_manage_central_waste());

drop policy if exists "Waste area inspections read materials roles" on public.waste_area_inspections;
create policy "Waste area inspections read materials roles" on public.waste_area_inspections
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste area inspections write ops roles" on public.waste_area_inspections;
create policy "Waste area inspections write ops roles" on public.waste_area_inspections
  for all using (public.can_manage_central_waste())
  with check (public.can_manage_central_waste());

drop policy if exists "Waste area transfers read materials roles" on public.waste_area_transfers;
create policy "Waste area transfers read materials roles" on public.waste_area_transfers
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste area transfers insert ops roles" on public.waste_area_transfers;
create policy "Waste area transfers insert ops roles" on public.waste_area_transfers
  for insert with check (public.can_manage_central_waste());

drop policy if exists "Waste area transfers update ops roles" on public.waste_area_transfers;
create policy "Waste area transfers update ops roles" on public.waste_area_transfers
  for update using (public.can_manage_central_waste())
  with check (public.can_manage_central_waste());

drop policy if exists "Waste containers insert local or ops roles" on public.waste_containers;
create policy "Waste containers insert local or ops roles" on public.waste_containers
  for insert with check (
    public.can_write_materials_waste()
    or (
      public.can_use_local_waste_area()
      and exists (
        select 1
        from public.waste_areas area
        where area.id = waste_area_id
          and area.area_type = 'local_accumulation'
          and area.status = 'active'
      )
    )
  );

drop policy if exists "Waste containers update local or ops roles" on public.waste_containers;
create policy "Waste containers update local or ops roles" on public.waste_containers
  for update using (
    public.can_write_materials_waste()
    or (
      public.can_use_local_waste_area()
      and exists (
        select 1
        from public.waste_areas area
        where area.id = waste_area_id
          and area.area_type = 'local_accumulation'
      )
    )
  )
  with check (
    public.can_write_materials_waste()
    or (
      public.can_use_local_waste_area()
      and exists (
        select 1
        from public.waste_areas area
        where area.id = waste_area_id
          and area.area_type = 'local_accumulation'
          and area.status = 'active'
      )
    )
  );

drop policy if exists "Waste entries insert local or ops roles" on public.waste_entries;
create policy "Waste entries insert local or ops roles" on public.waste_entries
  for insert with check (
    public.can_write_materials_waste()
    or (
      public.can_use_local_waste_area()
      and exists (
        select 1
        from public.waste_containers container
        join public.waste_areas area on area.id = container.waste_area_id
        where container.id = container_id
          and area.area_type = 'local_accumulation'
          and area.status = 'active'
      )
    )
  );

insert into public.waste_areas (
  name,
  area_type,
  location_id,
  status,
  responsible_name,
  allowed_waste_stream_ids,
  max_volume_ml,
  inspection_frequency_days,
  access_roles,
  hazard_profile,
  signage_profile,
  scene_layout
)
select
  seed.name,
  seed.area_type,
  seed.location_id,
  'active',
  seed.responsible_name,
  coalesce((select array_agg(id) from public.waste_streams where active = true), '{}'::uuid[]),
  seed.max_volume_ml,
  seed.inspection_frequency_days,
  seed.access_roles,
  seed.hazard_profile,
  seed.signage_profile,
  seed.scene_layout
from (
  select
    'Local hazardous waste station A'::text as name,
    'local_accumulation'::text as area_type,
    (select id from public.locations order by name asc limit 1) as location_id,
    'Science Department'::text as responsible_name,
    4000::numeric as max_volume_ml,
    7::integer as inspection_frequency_days,
    array['teacher', 'lab_tech', 'admin', 'master_admin']::text[] as access_roles,
    '{"tone":"amber","label":"Local station"}'::jsonb as hazard_profile,
    '{"sign":"hazardous waste","kind":"local"}'::jsonb as signage_profile,
    '{"x":-7,"z":0,"width":7,"depth":5}'::jsonb as scene_layout
  union all
  select
    'Local hazardous waste station B',
    'local_accumulation',
    (select id from public.locations order by name asc offset 1 limit 1),
    'Science Department',
    4000::numeric,
    7::integer,
    array['teacher', 'lab_tech', 'admin', 'master_admin']::text[],
    '{"tone":"amber","label":"Local station"}'::jsonb,
    '{"sign":"hazardous waste","kind":"local"}'::jsonb,
    '{"x":0,"z":0,"width":7,"depth":5}'::jsonb
  union all
  select
    'Central hazardous waste storage',
    'central_storage',
    (select id from public.locations order by name asc offset 2 limit 1),
    'Lab Operations',
    24000::numeric,
    7::integer,
    array['lab_tech', 'admin', 'master_admin']::text[],
    '{"tone":"slate","label":"Central storage"}'::jsonb,
    '{"sign":"hazardous waste","kind":"central"}'::jsonb,
    '{"x":8,"z":0,"width":10,"depth":6}'::jsonb
) as seed
where not exists (
  select 1 from public.waste_areas existing where existing.name = seed.name
);

with defaults as (
  select
    (select id from public.waste_areas where area_type = 'local_accumulation' order by created_at asc limit 1) as local_id,
    (select id from public.waste_areas where area_type = 'central_storage' order by created_at asc limit 1) as central_id
)
update public.waste_containers container
set waste_area_id = case
  when container.status in ('ready_for_pickup', 'picked_up', 'closed') then defaults.central_id
  else defaults.local_id
end
from defaults
where container.waste_area_id is null
  and (
    (container.status in ('ready_for_pickup', 'picked_up', 'closed') and defaults.central_id is not null)
    or (container.status not in ('ready_for_pickup', 'picked_up', 'closed') and defaults.local_id is not null)
  );
