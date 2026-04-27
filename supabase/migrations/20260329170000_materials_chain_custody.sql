-- Materials & Waste chain-of-custody overlay
-- Introduces stock containers, custody events, stricter waste closure, and
-- compatibility-safe links to the existing inventory/lots/waste model.

create or replace function public.is_lab_material_staff(target_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech'], target_id);
$$;

create or replace function public.can_read_materials_waste(target_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'], target_id);
$$;

create or replace function public.can_write_materials_waste(target_id uuid default auth.uid())
returns boolean
language sql
stable
as $$
  select public.has_any_role(array['master_admin', 'admin', 'lab_tech'], target_id);
$$;

create table if not exists public.suppliers (
  id uuid default uuid_generate_v4() primary key,
  name text not null unique,
  approved_status text not null default 'approved',
  contact_info jsonb not null default '{}'::jsonb,
  sds_reliability text,
  permits_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.suppliers drop constraint if exists suppliers_status_check;
  alter table public.suppliers add constraint suppliers_status_check
    check (approved_status in ('approved', 'pending', 'blocked'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists suppliers_touch_updated_at on public.suppliers;
create trigger suppliers_touch_updated_at
  before update on public.suppliers
  for each row execute function public.touch_updated_at_column();

alter table public.inventory
  add column if not exists material_kind text not null default 'regulated_material',
  add column if not exists cas_number text,
  add column if not exists formula text,
  add column if not exists concentration_form text,
  add column if not exists hazard_classes text[] default '{}'::text[],
  add column if not exists incompatibility_group text,
  add column if not exists storage_group text,
  add column if not exists ppe_profile jsonb not null default '[]'::jsonb,
  add column if not exists ventilation_requirement text not null default 'general',
  add column if not exists waste_profile text,
  add column if not exists restricted_flag boolean not null default false,
  add column if not exists restricted_user_group text;

alter table public.sds_docs
  add column if not exists version text,
  add column if not exists language text not null default 'en',
  add column if not exists uploader_user_id uuid references auth.users(id) on delete set null,
  add column if not exists review_due_date date,
  add column if not exists is_current boolean not null default false;

with ranked_docs as (
  select
    id,
    row_number() over (
      partition by item_id
      order by coalesce(revision_date, date(created_at)) desc, created_at desc
    ) as ranking
  from public.sds_docs
)
update public.sds_docs d
set is_current = ranked_docs.ranking = 1
from ranked_docs
where ranked_docs.id = d.id
  and d.is_current is distinct from (ranked_docs.ranking = 1);

create unique index if not exists idx_sds_docs_one_current_per_item
  on public.sds_docs(item_id)
  where is_current = true;

alter table public.lots
  add column if not exists supplier_id uuid references public.suppliers(id) on delete set null,
  add column if not exists manufacturer text,
  add column if not exists packaging text,
  add column if not exists coa_document_path text,
  add column if not exists sds_document_id uuid references public.sds_docs(id) on delete set null,
  add column if not exists acceptance_status text not null default 'accepted',
  add column if not exists responsible_department text,
  add column if not exists accepted_at timestamptz,
  add column if not exists last_inspected_at timestamptz;

do $$
begin
  alter table public.lots drop constraint if exists lots_acceptance_status_check;
  alter table public.lots add constraint lots_acceptance_status_check
    check (acceptance_status in ('received', 'quarantined', 'accepted', 'closed'));
exception
  when duplicate_object then null;
end $$;

create table if not exists public.material_containers (
  id uuid default uuid_generate_v4() primary key,
  item_id uuid not null references public.inventory(id) on delete cascade,
  lot_id uuid references public.lots(id) on delete set null,
  parent_container_id uuid references public.material_containers(id) on delete set null,
  internal_id text,
  label_state text not null default 'verified',
  container_type text,
  original_quantity numeric not null default 0,
  current_quantity numeric not null default 0,
  unit text not null,
  location_id uuid references public.locations(id) on delete set null,
  status text not null default 'received',
  current_custodian_user_id uuid references auth.users(id) on delete set null,
  current_custodian_name text,
  responsible_department text,
  last_verified_by uuid references auth.users(id) on delete set null,
  last_verified_at timestamptz,
  last_inspection_at timestamptz,
  quarantine_approved_by uuid references auth.users(id) on delete set null,
  disposal_approved_by uuid references auth.users(id) on delete set null,
  declared_waste_container_id uuid references public.waste_containers(id) on delete set null,
  declared_waste_at timestamptz,
  session_id uuid references public.lab_sessions(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.material_containers drop constraint if exists material_containers_label_state_check;
  alter table public.material_containers add constraint material_containers_label_state_check
    check (label_state in ('missing', 'draft', 'verified'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.material_containers drop constraint if exists material_containers_status_check;
  alter table public.material_containers add constraint material_containers_status_check
    check (status in ('received', 'labeled', 'stored', 'issued', 'returned', 'quarantined', 'declared_waste', 'closed', 'broken', 'lost'));
exception
  when duplicate_object then null;
end $$;

create unique index if not exists idx_material_containers_internal_id
  on public.material_containers(internal_id)
  where internal_id is not null;

create index if not exists idx_material_containers_lot
  on public.material_containers(lot_id);

create index if not exists idx_material_containers_status_location
  on public.material_containers(status, location_id, updated_at desc);

drop trigger if exists material_containers_touch_updated_at on public.material_containers;
create trigger material_containers_touch_updated_at
  before update on public.material_containers
  for each row execute function public.touch_updated_at_column();

create table if not exists public.container_events (
  id uuid default uuid_generate_v4() primary key,
  container_id uuid not null references public.material_containers(id) on delete cascade,
  lot_id uuid references public.lots(id) on delete set null,
  item_id uuid references public.inventory(id) on delete set null,
  session_id uuid references public.lab_sessions(id) on delete set null,
  waste_container_id uuid references public.waste_containers(id) on delete set null,
  event_type text not null,
  from_location_id uuid references public.locations(id) on delete set null,
  to_location_id uuid references public.locations(id) on delete set null,
  previous_quantity numeric,
  quantity numeric,
  resulting_quantity numeric,
  unit text,
  reason_code text,
  details text,
  event_meta jsonb not null default '{}'::jsonb,
  actor_user_id uuid references auth.users(id) on delete set null,
  user_name text,
  created_at timestamptz not null default now()
);

do $$
begin
  alter table public.container_events drop constraint if exists container_events_event_type_check;
  alter table public.container_events add constraint container_events_event_type_check
    check (
      event_type in (
        'received', 'inspected', 'accepted', 'quarantined', 'labeled', 'stored',
        'moved', 'issued', 'returned', 'decanted', 'adjusted', 'spilled',
        'broken', 'lost', 'declared_waste', 'closed',
        'created', 'accumulated', 'reclassified', 'ready_for_pickup',
        'picked_up', 'treated', 'disposed'
      )
    );
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_container_events_container_created
  on public.container_events(container_id, created_at desc);

create table if not exists public.receipt_inspections (
  id uuid default uuid_generate_v4() primary key,
  lot_id uuid not null references public.lots(id) on delete cascade,
  container_id uuid references public.material_containers(id) on delete set null,
  inspector_user_id uuid references auth.users(id) on delete set null,
  inspector_name text,
  package_condition text not null default 'intact',
  coa_on_file boolean not null default false,
  label_verified boolean not null default false,
  sds_verified boolean not null default false,
  concentration_verified boolean not null default false,
  status text not null default 'accepted',
  notes text,
  inspected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

do $$
begin
  alter table public.receipt_inspections drop constraint if exists receipt_inspections_status_check;
  alter table public.receipt_inspections add constraint receipt_inspections_status_check
    check (status in ('pending', 'accepted', 'quarantined', 'rejected'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_receipt_inspections_lot
  on public.receipt_inspections(lot_id, inspected_at desc);

create table if not exists public.storage_findings (
  id uuid default uuid_generate_v4() primary key,
  container_id uuid references public.material_containers(id) on delete cascade,
  waste_container_id uuid references public.waste_containers(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  severity text not null default 'warning',
  finding_type text not null,
  status text not null default 'open',
  details text,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  corrective_action_id uuid references public.corrective_actions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.storage_findings drop constraint if exists storage_findings_severity_check;
  alter table public.storage_findings add constraint storage_findings_severity_check
    check (severity in ('warning', 'high'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.storage_findings drop constraint if exists storage_findings_status_check;
  alter table public.storage_findings add constraint storage_findings_status_check
    check (status in ('open', 'resolved'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists storage_findings_touch_updated_at on public.storage_findings;
create trigger storage_findings_touch_updated_at
  before update on public.storage_findings
  for each row execute function public.touch_updated_at_column();

create index if not exists idx_storage_findings_open_type
  on public.storage_findings(status, finding_type, detected_at desc);

create table if not exists public.quantity_adjustments (
  id uuid default uuid_generate_v4() primary key,
  container_id uuid references public.material_containers(id) on delete set null,
  lot_id uuid references public.lots(id) on delete set null,
  item_id uuid references public.inventory(id) on delete set null,
  previous_quantity numeric not null,
  observed_quantity numeric not null,
  delta_quantity numeric not null,
  unit text,
  reason_code text not null,
  notes text,
  investigation_required boolean not null default false,
  corrective_action_id uuid references public.corrective_actions(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  user_name text,
  created_at timestamptz not null default now()
);

create index if not exists idx_quantity_adjustments_container_created
  on public.quantity_adjustments(container_id, created_at desc);

create table if not exists public.waste_streams (
  id uuid default uuid_generate_v4() primary key,
  code text not null unique,
  name text not null,
  hazard_classification text,
  incompatibility_profile text[] not null default '{}'::text[],
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists waste_streams_touch_updated_at on public.waste_streams;
create trigger waste_streams_touch_updated_at
  before update on public.waste_streams
  for each row execute function public.touch_updated_at_column();

insert into public.waste_streams (code, name, hazard_classification, incompatibility_profile, description)
values
  ('halogenated_organic', 'Halogenated organic', 'flammable toxic', array['oxidizer', 'acid'], 'Halogenated solvent waste'),
  ('non_halogenated_organic', 'Non-halogenated organic', 'flammable', array['oxidizer'], 'Non-halogenated solvent waste'),
  ('acid_waste', 'Acid waste', 'corrosive', array['base', 'cyanide'], 'Acidic waste stream'),
  ('base_waste', 'Base waste', 'corrosive', array['acid'], 'Basic waste stream'),
  ('heavy_metal_waste', 'Heavy metal waste', 'toxic', array['acid'], 'Heavy metal contaminated waste'),
  ('oxidizer_waste', 'Oxidizer waste', 'oxidizer', array['flammable', 'organic'], 'Oxidizing waste stream'),
  ('sharps_glass', 'Sharps / contaminated glass', 'physical', array[]::text[], 'Sharps and contaminated glass'),
  ('biohazard', 'Biohazard', 'biohazard', array[]::text[], 'Biological or biohazardous waste')
on conflict (code) do update
set
  name = excluded.name,
  hazard_classification = excluded.hazard_classification,
  incompatibility_profile = excluded.incompatibility_profile,
  description = excluded.description,
  active = true;

alter table public.waste_containers
  add column if not exists waste_stream_id uuid references public.waste_streams(id) on delete set null,
  add column if not exists hazard_classification text,
  add column if not exists incompatibility_profile text[] not null default '{}'::text[],
  add column if not exists approved_location_id uuid references public.locations(id) on delete set null,
  add column if not exists responsible_department text,
  add column if not exists last_verified_by uuid references auth.users(id) on delete set null,
  add column if not exists last_verified_at timestamptz,
  add column if not exists closed_at timestamptz,
  add column if not exists closure_confirmed_by uuid references auth.users(id) on delete set null,
  add column if not exists closure_notes text;

update public.waste_containers
set status = 'ready_for_pickup'
where status = 'ready';

do $$
begin
  alter table public.waste_containers drop constraint if exists waste_containers_status_check;
  alter table public.waste_containers add constraint waste_containers_status_check
    check (status in ('open', 'ready_for_pickup', 'picked_up', 'closed'));
exception
  when duplicate_object then null;
end $$;

update public.waste_containers
set approved_location_id = coalesce(approved_location_id, location_id)
where approved_location_id is null and location_id is not null;

update public.waste_containers wc
set
  waste_stream_id = ws.id,
  hazard_classification = coalesce(wc.hazard_classification, ws.hazard_classification),
  incompatibility_profile = case
    when coalesce(array_length(wc.incompatibility_profile, 1), 0) = 0 then coalesce(ws.incompatibility_profile, '{}'::text[])
    else wc.incompatibility_profile
  end
from public.waste_streams ws
where wc.waste_stream_id is null
  and wc.waste_stream is not null
  and lower(ws.name) = lower(wc.waste_stream);

create table if not exists public.waste_disposal_records (
  id uuid default uuid_generate_v4() primary key,
  waste_container_id uuid not null references public.waste_containers(id) on delete cascade,
  manifest_id uuid references public.waste_manifests(id) on delete set null,
  contractor_name text not null,
  pickup_date timestamptz not null,
  receipt_reference text,
  certificate_reference text,
  closure_confirmed boolean not null default false,
  route_notes text,
  documented_by uuid references auth.users(id) on delete set null,
  documented_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (waste_container_id)
);

drop trigger if exists waste_disposal_records_touch_updated_at on public.waste_disposal_records;
create trigger waste_disposal_records_touch_updated_at
  before update on public.waste_disposal_records
  for each row execute function public.touch_updated_at_column();

create or replace function public.material_has_current_sds(target_item_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.inventory i
    where i.id = target_item_id
      and nullif(btrim(coalesce(i.sds_url, '')), '') is not null
  )
  or exists (
    select 1
    from public.sds_docs d
    where d.item_id = target_item_id
  );
$$;

create or replace function public.basic_hazard_conflicts(left_tags text[], right_tags text[])
returns text[]
language plpgsql
immutable
as $$
declare
  normalized_left text[] := coalesce((
    select array_agg(lower(trim(value)))
    from unnest(coalesce(left_tags, '{}'::text[])) as value
  ), '{}'::text[]);
  normalized_right text[] := coalesce((
    select array_agg(lower(trim(value)))
    from unnest(coalesce(right_tags, '{}'::text[])) as value
  ), '{}'::text[]);
  conflicts text[] := '{}'::text[];
begin
  if normalized_left && array['flammable', 'organic']::text[] and normalized_right && array['oxidizer']::text[] then
    conflicts := array_append(conflicts, 'flammable_vs_oxidizer');
  end if;

  if normalized_right && array['flammable', 'organic']::text[] and normalized_left && array['oxidizer']::text[] then
    conflicts := array_append(conflicts, 'oxidizer_vs_flammable');
  end if;

  if normalized_left && array['acid']::text[] and normalized_right && array['base']::text[] then
    conflicts := array_append(conflicts, 'acid_vs_base');
  end if;

  if normalized_right && array['acid']::text[] and normalized_left && array['base']::text[] then
    conflicts := array_append(conflicts, 'base_vs_acid');
  end if;

  if normalized_left && array['acid']::text[] and normalized_right && array['cyanide', 'sulfide']::text[] then
    conflicts := array_append(conflicts, 'acid_vs_toxic_reactive');
  end if;

  if normalized_right && array['acid']::text[] and normalized_left && array['cyanide', 'sulfide']::text[] then
    conflicts := array_append(conflicts, 'toxic_reactive_vs_acid');
  end if;

  if normalized_left && array['water_reactive']::text[] and normalized_right && array['aqueous']::text[] then
    conflicts := array_append(conflicts, 'water_reactive_vs_aqueous');
  end if;

  if normalized_right && array['water_reactive']::text[] and normalized_left && array['aqueous']::text[] then
    conflicts := array_append(conflicts, 'aqueous_vs_water_reactive');
  end if;

  return conflicts;
end;
$$;

create or replace function public.ensure_material_container_compliance(
  target_item_id uuid,
  target_lot_id uuid,
  target_location_id uuid,
  target_label_state text,
  actor_user_id uuid default auth.uid()
)
returns void
language plpgsql
as $$
declare
  v_item public.inventory%rowtype;
  v_location public.locations%rowtype;
  v_conflict text;
begin
  if not public.is_lab_material_staff(actor_user_id) then
    raise exception 'Only lab staff may hold active stock containers';
  end if;

  if target_lot_id is null then
    raise exception 'Known lot is required for active stock containers';
  end if;

  if not public.material_has_current_sds(target_item_id) then
    raise exception 'A current SDS is required before stock can be activated';
  end if;

  if target_location_id is null then
    raise exception 'Storage assignment is required before stock can be activated';
  end if;

  if coalesce(target_label_state, 'missing') <> 'verified' then
    raise exception 'Verified label state is required before stock can be activated';
  end if;

  select * into v_item
  from public.inventory
  where id = target_item_id;

  select * into v_location
  from public.locations
  where id = target_location_id;

  if v_location.id is null then
    raise exception 'Location not found';
  end if;

  if v_item.restricted_flag
     and coalesce((v_location.constraints ->> 'open_access')::boolean, false) then
    raise exception 'Restricted material cannot be placed in an open-access zone';
  end if;

  if coalesce(v_item.ventilation_requirement, 'general') = 'fume_hood'
     and coalesce(v_location.constraints ->> 'ventilation', '') not in ('fume_hood', 'hood') then
    raise exception 'Target location does not satisfy the ventilation requirement';
  end if;

  select conflicts[1] into v_conflict
  from (
    select public.basic_hazard_conflicts(v_item.hazard_groups, other_item.hazard_groups) as conflicts
    from public.material_containers other_container
    join public.inventory other_item on other_item.id = other_container.item_id
    where other_container.location_id = target_location_id
      and other_container.status in ('stored', 'issued', 'returned', 'labeled', 'received')
      and other_container.item_id <> target_item_id
    limit 1
  ) conflict_rows
  where coalesce(array_length(conflicts, 1), 0) > 0
  limit 1;

  if v_conflict is not null then
    raise exception 'Storage placement failed due to incompatible neighboring classes (%).', v_conflict;
  end if;
end;
$$;

create or replace function public.ensure_material_container_for_lot(target_lot_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_container_id uuid;
  v_lot record;
  v_item record;
  v_label_state text := 'verified';
  v_status text := 'stored';
  v_base_internal_id text;
  v_internal_id text;
  v_suffix integer := 1;
begin
  select id into v_container_id
  from public.material_containers
  where lot_id = target_lot_id
  order by updated_at desc, created_at desc
  limit 1;

  if v_container_id is not null then
    return v_container_id;
  end if;

  select * into v_lot
  from public.lots
  where id = target_lot_id;

  if v_lot.id is null then
    raise exception 'Lot not found';
  end if;

  select * into v_item
  from public.inventory
  where id = v_lot.item_id;

  if not public.material_has_current_sds(v_lot.item_id) then
    v_label_state := 'draft';
    v_status := 'received';
  elsif v_lot.location_id is null then
    v_status := 'received';
  elsif v_lot.acceptance_status = 'quarantined' then
    v_status := 'quarantined';
  end if;

  v_base_internal_id := nullif(btrim(coalesce(v_lot.internal_id, v_lot.lot_number, '')), '');
  if v_base_internal_id is null then
    v_base_internal_id := concat('CNT-', replace(target_lot_id::text, '-', ''));
  end if;

  v_internal_id := v_base_internal_id;
  while exists (
    select 1
    from public.material_containers
    where internal_id = v_internal_id
      and lot_id is distinct from target_lot_id
  ) loop
    v_suffix := v_suffix + 1;
    v_internal_id := concat(left(v_base_internal_id, 52), '-', v_suffix);
  end loop;

  insert into public.material_containers (
    item_id,
    lot_id,
    internal_id,
    label_state,
    container_type,
    original_quantity,
    current_quantity,
    unit,
    location_id,
    status,
    responsible_department,
    last_inspection_at,
    last_verified_at,
    notes
  )
  values (
    v_lot.item_id,
    v_lot.id,
    v_internal_id,
    v_label_state,
    coalesce(v_lot.packaging, 'bottle'),
    coalesce(v_lot.initial_quantity, v_lot.quantity, 0),
    coalesce(v_lot.quantity, 0),
    coalesce(v_lot.unit, v_item.unit, 'unit'),
    v_lot.location_id,
    v_status,
    v_lot.responsible_department,
    v_lot.last_inspected_at,
    now(),
    'Backfilled from legacy lot'
  )
  returning id into v_container_id;

  insert into public.container_events (
    container_id,
    lot_id,
    item_id,
    event_type,
    to_location_id,
    quantity,
    resulting_quantity,
    unit,
    details
  )
  values (
    v_container_id,
    v_lot.id,
    v_lot.item_id,
    'received',
    v_lot.location_id,
    coalesce(v_lot.quantity, 0),
    coalesce(v_lot.quantity, 0),
    coalesce(v_lot.unit, v_item.unit, 'unit'),
    'Backfilled from legacy lot state'
  );

  return v_container_id;
end;
$$;

create or replace function public.recalculate_lot_from_material_containers(target_lot_id uuid)
returns void
language plpgsql
as $$
declare
  v_target_location uuid;
begin
  if target_lot_id is null then
    return;
  end if;

  select location_id
  into v_target_location
  from public.material_containers
  where lot_id = target_lot_id
    and status not in ('closed', 'declared_waste', 'broken', 'lost')
  order by updated_at desc, created_at desc
  limit 1;

  update public.lots lot
  set
    quantity = coalesce((
      select sum(container.current_quantity)
      from public.material_containers container
      where container.lot_id = target_lot_id
        and container.status not in ('closed', 'declared_waste', 'broken', 'lost')
    ), 0),
    location_id = v_target_location
  where lot.id = target_lot_id;
end;
$$;

create or replace function public.refresh_material_container_findings(target_container_id uuid)
returns void
language plpgsql
as $$
declare
  v_container record;
  v_item record;
  v_location record;
  v_conflict text;
begin
  select * into v_container
  from public.material_containers
  where id = target_container_id;

  if v_container.id is null then
    return;
  end if;

  select * into v_item from public.inventory where id = v_container.item_id;
  select * into v_location from public.locations where id = v_container.location_id;

  update public.storage_findings
  set status = 'resolved', resolved_at = now()
  where container_id = target_container_id
    and finding_type in ('missing_sds', 'missing_label', 'missing_location', 'restricted_zone', 'ventilation', 'incompatible_storage')
    and status = 'open';

  if not public.material_has_current_sds(v_container.item_id) then
    insert into public.storage_findings (container_id, location_id, severity, finding_type, details)
    values (target_container_id, v_container.location_id, 'high', 'missing_sds', 'Active stock container is missing a current SDS');
  end if;

  if coalesce(v_container.label_state, 'missing') <> 'verified' then
    insert into public.storage_findings (container_id, location_id, severity, finding_type, details)
    values (target_container_id, v_container.location_id, 'high', 'missing_label', 'Active stock container does not have a verified label state');
  end if;

  if v_container.location_id is null then
    insert into public.storage_findings (container_id, severity, finding_type, details)
    values (target_container_id, 'high', 'missing_location', 'Active stock container does not have a storage assignment');
  end if;

  if v_item.restricted_flag and coalesce((v_location.constraints ->> 'open_access')::boolean, false) then
    insert into public.storage_findings (container_id, location_id, severity, finding_type, details)
    values (target_container_id, v_container.location_id, 'high', 'restricted_zone', 'Restricted material is stored in an open-access zone');
  end if;

  if coalesce(v_item.ventilation_requirement, 'general') = 'fume_hood'
     and coalesce(v_location.constraints ->> 'ventilation', '') not in ('fume_hood', 'hood') then
    insert into public.storage_findings (container_id, location_id, severity, finding_type, details)
    values (target_container_id, v_container.location_id, 'high', 'ventilation', 'Ventilation requirement is not met for this stock container');
  end if;

  select conflicts[1] into v_conflict
  from (
    select public.basic_hazard_conflicts(v_item.hazard_groups, other_item.hazard_groups) as conflicts
    from public.material_containers other_container
    join public.inventory other_item on other_item.id = other_container.item_id
    where other_container.location_id = v_container.location_id
      and other_container.id <> target_container_id
      and other_container.status in ('stored', 'issued', 'returned', 'labeled', 'received')
    limit 1
  ) conflict_rows
  where coalesce(array_length(conflicts, 1), 0) > 0
  limit 1;

  if v_conflict is not null then
    insert into public.storage_findings (container_id, location_id, severity, finding_type, details)
    values (target_container_id, v_container.location_id, 'high', 'incompatible_storage', format('Container has a basic hazard conflict with neighboring stock (%s)', v_conflict));
  end if;
exception
  when unique_violation then null;
end;
$$;

create or replace function public.refresh_waste_container_findings(target_container_id uuid)
returns void
language plpgsql
as $$
declare
  v_container record;
begin
  select * into v_container
  from public.waste_containers
  where id = target_container_id;

  if v_container.id is null then
    return;
  end if;

  update public.storage_findings
  set status = 'resolved', resolved_at = now()
  where waste_container_id = target_container_id
    and finding_type in (
      'waste_stream_missing', 'waste_hazard_missing', 'waste_responsible_missing',
      'waste_location_missing', 'waste_accumulation_missing', 'waste_ageing'
    )
    and status = 'open';

  if v_container.waste_stream_id is null and nullif(btrim(coalesce(v_container.waste_stream, '')), '') is null then
    insert into public.storage_findings (waste_container_id, location_id, severity, finding_type, details)
    values (target_container_id, coalesce(v_container.approved_location_id, v_container.location_id), 'high', 'waste_stream_missing', 'Waste container is missing a waste-stream classification');
  end if;

  if nullif(btrim(coalesce(v_container.hazard_classification, '')), '') is null
     and coalesce(array_length(v_container.hazard_groups, 1), 0) = 0 then
    insert into public.storage_findings (waste_container_id, location_id, severity, finding_type, details)
    values (target_container_id, coalesce(v_container.approved_location_id, v_container.location_id), 'high', 'waste_hazard_missing', 'Waste container is missing a hazard classification');
  end if;

  if v_container.responsible_user_id is null and nullif(btrim(coalesce(v_container.responsible_name, '')), '') is null then
    insert into public.storage_findings (waste_container_id, location_id, severity, finding_type, details)
    values (target_container_id, coalesce(v_container.approved_location_id, v_container.location_id), 'high', 'waste_responsible_missing', 'Waste container is missing a responsible person');
  end if;

  if coalesce(v_container.approved_location_id, v_container.location_id) is null then
    insert into public.storage_findings (waste_container_id, severity, finding_type, details)
    values (target_container_id, 'high', 'waste_location_missing', 'Waste container is missing an approved location');
  end if;

  if v_container.status in ('open', 'ready_for_pickup', 'picked_up')
     and v_container.accumulation_start is null then
    insert into public.storage_findings (waste_container_id, location_id, severity, finding_type, details)
    values (target_container_id, coalesce(v_container.approved_location_id, v_container.location_id), 'high', 'waste_accumulation_missing', 'Waste container is missing an accumulation start date');
  end if;

  if v_container.status <> 'closed'
     and v_container.accumulation_start is not null
     and v_container.accumulation_start < now() - interval '90 days' then
    insert into public.storage_findings (waste_container_id, location_id, severity, finding_type, details)
    values (target_container_id, coalesce(v_container.approved_location_id, v_container.location_id), 'high', 'waste_ageing', 'Waste container has been accumulating longer than 90 days');
  end if;
exception
  when unique_violation then null;
end;
$$;

create or replace function public.material_containers_sync_trigger()
returns trigger
language plpgsql
as $$
begin
  perform public.recalculate_lot_from_material_containers(coalesce(new.lot_id, old.lot_id));
  perform public.refresh_material_container_findings(coalesce(new.id, old.id));
  return null;
end;
$$;

drop trigger if exists material_containers_sync on public.material_containers;
create trigger material_containers_sync
  after insert or update or delete on public.material_containers
  for each row execute function public.material_containers_sync_trigger();

create or replace function public.waste_container_findings_trigger()
returns trigger
language plpgsql
as $$
begin
  perform public.refresh_waste_container_findings(coalesce(new.id, old.id));
  return null;
end;
$$;

drop trigger if exists waste_containers_findings_refresh on public.waste_containers;
create trigger waste_containers_findings_refresh
  after insert or update on public.waste_containers
  for each row execute function public.waste_container_findings_trigger();

create or replace function public.enforce_waste_container_closeout()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'closed' then
    if not exists (
      select 1
      from public.waste_disposal_records record
      where record.waste_container_id = new.id
        and record.closure_confirmed = true
    ) then
      raise exception 'Waste container cannot be closed without disposal evidence and closure confirmation';
    end if;

    if new.closure_confirmed_by is null then
      raise exception 'Waste container closeout requires a confirming user';
    end if;

    if new.closed_at is null then
      new.closed_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists waste_containers_enforce_closeout on public.waste_containers;
create trigger waste_containers_enforce_closeout
  before update on public.waste_containers
  for each row execute function public.enforce_waste_container_closeout();

create or replace function public.sync_waste_container_metadata_from_entries()
returns trigger
language plpgsql
as $$
begin
  update public.waste_containers
  set accumulation_start = coalesce(accumulation_start, now()),
      last_verified_at = now()
  where id = coalesce(new.container_id, old.container_id);

  perform public.refresh_waste_container_findings(coalesce(new.container_id, old.container_id));
  return null;
end;
$$;

drop trigger if exists waste_entries_refresh_container on public.waste_entries;
drop trigger if exists waste_entries_refresh_container_insert on public.waste_entries;
drop trigger if exists waste_entries_refresh_container_update on public.waste_entries;
drop trigger if exists waste_entries_refresh_container_delete on public.waste_entries;
do $$
begin
  execute 'create trigger waste_entries_refresh_container_insert after insert on public.waste_entries for each row execute function public.sync_waste_container_metadata_from_entries()';
end $$;
do $$
begin
  execute 'create trigger waste_entries_refresh_container_update after update on public.waste_entries for each row execute function public.sync_waste_container_metadata_from_entries()';
end $$;
do $$
begin
  execute 'create trigger waste_entries_refresh_container_delete after delete on public.waste_entries for each row execute function public.sync_waste_container_metadata_from_entries()';
end $$;
