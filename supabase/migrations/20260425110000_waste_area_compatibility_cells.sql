create table if not exists public.waste_area_cells (
  id uuid default uuid_generate_v4() primary key,
  waste_area_id uuid not null references public.waste_areas(id) on delete cascade,
  name text not null,
  status text not null default 'active',
  allowed_waste_stream_ids uuid[] not null default '{}'::uuid[],
  allowed_hazard_groups text[] not null default '{}'::text[],
  incompatible_hazard_groups text[] not null default '{}'::text[],
  max_volume_ml numeric not null default 0,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (waste_area_id, name)
);

do $$
begin
  alter table public.waste_area_cells drop constraint if exists waste_area_cells_status_check;
  alter table public.waste_area_cells add constraint waste_area_cells_status_check
    check (status in ('active', 'blocked'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists waste_area_cells_touch_updated_at on public.waste_area_cells;
create trigger waste_area_cells_touch_updated_at
  before update on public.waste_area_cells
  for each row execute function public.touch_updated_at_column();

create index if not exists idx_waste_area_cells_area_status
  on public.waste_area_cells(waste_area_id, status, display_order);

alter table public.waste_containers
  add column if not exists waste_area_cell_id uuid references public.waste_area_cells(id) on delete set null,
  add column if not exists first_waste_at timestamptz,
  add column if not exists satellite_excess_at timestamptz,
  add column if not exists central_accumulation_start timestamptz;

update public.waste_containers
set first_waste_at = accumulation_start
where first_waste_at is null
  and accumulation_start is not null;

create index if not exists idx_waste_containers_area_cell
  on public.waste_containers(waste_area_cell_id);

alter table public.waste_area_cells enable row level security;

drop policy if exists "Waste area cells read materials roles" on public.waste_area_cells;
create policy "Waste area cells read materials roles" on public.waste_area_cells
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste area cells write ops roles" on public.waste_area_cells;
create policy "Waste area cells write ops roles" on public.waste_area_cells
  for all using (public.can_manage_central_waste())
  with check (public.can_manage_central_waste());

insert into public.waste_area_cells (
  waste_area_id,
  name,
  allowed_waste_stream_ids,
  allowed_hazard_groups,
  incompatible_hazard_groups,
  max_volume_ml,
  display_order
)
select
  area.id,
  case
    when area.area_type = 'central_storage' then 'Central general cell'
    else 'Satellite general cell'
  end,
  coalesce(area.allowed_waste_stream_ids, '{}'::uuid[]),
  '{}'::text[],
  '{}'::text[],
  coalesce(area.max_volume_ml, 0),
  0
from public.waste_areas area
where not exists (
  select 1
  from public.waste_area_cells cell
  where cell.waste_area_id = area.id
);

with first_cell as (
  select distinct on (waste_area_id)
    waste_area_id,
    id
  from public.waste_area_cells
  where status = 'active'
  order by waste_area_id, display_order asc, created_at asc
)
update public.waste_containers container
set waste_area_cell_id = first_cell.id
from first_cell
where container.waste_area_id = first_cell.waste_area_id
  and container.waste_area_cell_id is null;
