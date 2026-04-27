alter table public.material_containers
  add column if not exists serial_number text,
  add column if not exists condition_state text not null default 'new';

do $$
begin
  alter table public.material_containers drop constraint if exists material_containers_condition_state_check;
  alter table public.material_containers add constraint material_containers_condition_state_check
    check (condition_state in ('new', 'good', 'used', 'damaged', 'needs_service', 'quarantined'));
exception
  when duplicate_object then null;
end $$;

create table if not exists public.receiving_shipments (
  id uuid default uuid_generate_v4() primary key,
  supplier_id uuid references public.suppliers(id) on delete set null,
  shipment_reference text,
  received_at timestamptz not null default now(),
  received_by uuid references auth.users(id) on delete set null,
  received_by_name text,
  responsible_department text,
  status text not null default 'draft',
  notes text,
  attachment_meta jsonb not null default '[]'::jsonb,
  printer_name text,
  committed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.receiving_shipments drop constraint if exists receiving_shipments_status_check;
  alter table public.receiving_shipments add constraint receiving_shipments_status_check
    check (status in ('draft', 'ready', 'in_progress', 'needs_review', 'ready_to_receive', 'committed', 'partially_quarantined', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists receiving_shipments_touch_updated_at on public.receiving_shipments;
create trigger receiving_shipments_touch_updated_at
  before update on public.receiving_shipments
  for each row execute function public.touch_updated_at_column();

create index if not exists idx_receiving_shipments_status_updated
  on public.receiving_shipments(status, updated_at desc);

create table if not exists public.receiving_shipment_lines (
  id uuid default uuid_generate_v4() primary key,
  shipment_id uuid not null references public.receiving_shipments(id) on delete cascade,
  item_id uuid references public.inventory(id) on delete set null,
  item_name_snapshot text,
  item_category_snapshot text,
  line_kind text not null default 'chemical',
  received_count integer not null default 1,
  quantity_per_unit numeric not null default 1,
  unit text,
  supplier_lot_number text,
  manufacturer text,
  packaging text,
  concentration text,
  expiry_date date,
  sds_url text,
  acceptance_status text not null default 'accepted',
  label_state text not null default 'verified',
  target_location_id uuid references public.locations(id) on delete set null,
  responsible_department text,
  notes text,
  draft_item_payload jsonb not null default '{}'::jsonb,
  position integer not null default 1,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.receiving_shipment_lines drop constraint if exists receiving_shipment_lines_line_kind_check;
  alter table public.receiving_shipment_lines add constraint receiving_shipment_lines_line_kind_check
    check (line_kind in ('chemical', 'equipment', 'glassware', 'disposable'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_shipment_lines drop constraint if exists receiving_shipment_lines_acceptance_status_check;
  alter table public.receiving_shipment_lines add constraint receiving_shipment_lines_acceptance_status_check
    check (acceptance_status in ('received', 'quarantined', 'accepted', 'closed'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_shipment_lines drop constraint if exists receiving_shipment_lines_label_state_check;
  alter table public.receiving_shipment_lines add constraint receiving_shipment_lines_label_state_check
    check (label_state in ('missing', 'draft', 'verified'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_shipment_lines drop constraint if exists receiving_shipment_lines_status_check;
  alter table public.receiving_shipment_lines add constraint receiving_shipment_lines_status_check
    check (status in ('draft', 'ready', 'committed', 'quarantined', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists receiving_shipment_lines_touch_updated_at on public.receiving_shipment_lines;
create trigger receiving_shipment_lines_touch_updated_at
  before update on public.receiving_shipment_lines
  for each row execute function public.touch_updated_at_column();

create index if not exists idx_receiving_shipment_lines_shipment
  on public.receiving_shipment_lines(shipment_id, position, created_at);

create table if not exists public.receiving_line_units (
  id uuid default uuid_generate_v4() primary key,
  line_id uuid not null references public.receiving_shipment_lines(id) on delete cascade,
  sequence integer not null,
  proposed_internal_id text,
  serial_number text,
  label_state text not null default 'verified',
  condition_state text not null default 'new',
  target_location_id uuid references public.locations(id) on delete set null,
  status text not null default 'draft',
  resulting_lot_id uuid references public.lots(id) on delete set null,
  resulting_container_id uuid references public.material_containers(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.receiving_line_units drop constraint if exists receiving_line_units_label_state_check;
  alter table public.receiving_line_units add constraint receiving_line_units_label_state_check
    check (label_state in ('missing', 'draft', 'verified'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_line_units drop constraint if exists receiving_line_units_condition_state_check;
  alter table public.receiving_line_units add constraint receiving_line_units_condition_state_check
    check (condition_state in ('new', 'good', 'used', 'damaged', 'needs_service', 'quarantined'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_line_units drop constraint if exists receiving_line_units_status_check;
  alter table public.receiving_line_units add constraint receiving_line_units_status_check
    check (status in ('draft', 'ready', 'committed', 'quarantined', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists receiving_line_units_touch_updated_at on public.receiving_line_units;
create trigger receiving_line_units_touch_updated_at
  before update on public.receiving_line_units
  for each row execute function public.touch_updated_at_column();

create unique index if not exists idx_receiving_line_units_sequence
  on public.receiving_line_units(line_id, sequence);

create or replace function public.touch_receiving_shipment_from_children()
returns trigger
language plpgsql
as $$
declare
  v_shipment_id uuid;
  v_line_id uuid;
begin
  if tg_table_name = 'receiving_shipment_lines' then
    v_shipment_id := coalesce(new.shipment_id, old.shipment_id);
  else
    v_line_id := coalesce(new.line_id, old.line_id);
    select shipment_id into v_shipment_id
    from public.receiving_shipment_lines
    where id = v_line_id;
  end if;

  if v_shipment_id is not null then
    update public.receiving_shipments
    set updated_at = now()
    where id = v_shipment_id;
  end if;

  return null;
end;
$$;

drop trigger if exists receiving_shipment_lines_touch_parent on public.receiving_shipment_lines;
create trigger receiving_shipment_lines_touch_parent
  after insert or update or delete on public.receiving_shipment_lines
  for each row execute function public.touch_receiving_shipment_from_children();

drop trigger if exists receiving_line_units_touch_parent on public.receiving_line_units;
create trigger receiving_line_units_touch_parent
  after insert or update or delete on public.receiving_line_units
  for each row execute function public.touch_receiving_shipment_from_children();

alter table public.label_prints
  add column if not exists shipment_id uuid references public.receiving_shipments(id) on delete set null,
  add column if not exists container_id uuid references public.material_containers(id) on delete set null;

create index if not exists idx_label_prints_shipment_id
  on public.label_prints(shipment_id);

create index if not exists idx_label_prints_container_id
  on public.label_prints(container_id);

alter table public.receiving_shipments enable row level security;
alter table public.receiving_shipment_lines enable row level security;
alter table public.receiving_line_units enable row level security;

drop policy if exists "Receiving shipments read" on public.receiving_shipments;
create policy "Receiving shipments read" on public.receiving_shipments
  for select using (public.can_write_materials_waste());

drop policy if exists "Receiving shipments insert" on public.receiving_shipments;
create policy "Receiving shipments insert" on public.receiving_shipments
  for insert with check (public.can_write_materials_waste());

drop policy if exists "Receiving shipments update" on public.receiving_shipments;
create policy "Receiving shipments update" on public.receiving_shipments
  for update using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Receiving shipments delete" on public.receiving_shipments;
create policy "Receiving shipments delete" on public.receiving_shipments
  for delete using (public.can_write_materials_waste());

drop policy if exists "Receiving shipment lines read" on public.receiving_shipment_lines;
create policy "Receiving shipment lines read" on public.receiving_shipment_lines
  for select using (public.can_write_materials_waste());

drop policy if exists "Receiving shipment lines insert" on public.receiving_shipment_lines;
create policy "Receiving shipment lines insert" on public.receiving_shipment_lines
  for insert with check (public.can_write_materials_waste());

drop policy if exists "Receiving shipment lines update" on public.receiving_shipment_lines;
create policy "Receiving shipment lines update" on public.receiving_shipment_lines
  for update using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Receiving shipment lines delete" on public.receiving_shipment_lines;
create policy "Receiving shipment lines delete" on public.receiving_shipment_lines
  for delete using (public.can_write_materials_waste());

drop policy if exists "Receiving line units read" on public.receiving_line_units;
create policy "Receiving line units read" on public.receiving_line_units
  for select using (public.can_write_materials_waste());

drop policy if exists "Receiving line units insert" on public.receiving_line_units;
create policy "Receiving line units insert" on public.receiving_line_units
  for insert with check (public.can_write_materials_waste());

drop policy if exists "Receiving line units update" on public.receiving_line_units;
create policy "Receiving line units update" on public.receiving_line_units
  for update using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Receiving line units delete" on public.receiving_line_units;
create policy "Receiving line units delete" on public.receiving_line_units
  for delete using (public.can_write_materials_waste());
