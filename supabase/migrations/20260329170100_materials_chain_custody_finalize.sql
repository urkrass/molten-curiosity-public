-- Split final chain-of-custody indexes, RLS policies, and backfills out of
-- 20260329170000 so local Supabase replay prepares each statement separately.

create unique index if not exists idx_storage_findings_open_container_type
  on public.storage_findings(container_id, waste_container_id, finding_type)
  where status = 'open';

alter table public.suppliers enable row level security;
alter table public.material_containers enable row level security;
alter table public.container_events enable row level security;
alter table public.receipt_inspections enable row level security;
alter table public.storage_findings enable row level security;
alter table public.quantity_adjustments enable row level security;
alter table public.waste_streams enable row level security;
alter table public.waste_disposal_records enable row level security;

drop policy if exists "Suppliers read" on public.suppliers;
create policy "Suppliers read" on public.suppliers
  for select using (public.can_read_materials_waste());

drop policy if exists "Suppliers write" on public.suppliers;
create policy "Suppliers write" on public.suppliers
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Material containers read" on public.material_containers;
create policy "Material containers read" on public.material_containers
  for select using (public.can_read_materials_waste());

drop policy if exists "Material containers write" on public.material_containers;
create policy "Material containers write" on public.material_containers
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Container events read" on public.container_events;
create policy "Container events read" on public.container_events
  for select using (public.can_read_materials_waste());

drop policy if exists "Container events write" on public.container_events;
create policy "Container events write" on public.container_events
  for insert with check (public.can_write_materials_waste());

drop policy if exists "Receipt inspections read" on public.receipt_inspections;
create policy "Receipt inspections read" on public.receipt_inspections
  for select using (public.can_read_materials_waste());

drop policy if exists "Receipt inspections write" on public.receipt_inspections;
create policy "Receipt inspections write" on public.receipt_inspections
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Storage findings read" on public.storage_findings;
create policy "Storage findings read" on public.storage_findings
  for select using (public.can_read_materials_waste());

drop policy if exists "Storage findings write" on public.storage_findings;
create policy "Storage findings write" on public.storage_findings
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Quantity adjustments read" on public.quantity_adjustments;
create policy "Quantity adjustments read" on public.quantity_adjustments
  for select using (public.can_read_materials_waste());

drop policy if exists "Quantity adjustments write" on public.quantity_adjustments;
create policy "Quantity adjustments write" on public.quantity_adjustments
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Waste streams read" on public.waste_streams;
create policy "Waste streams read" on public.waste_streams
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste streams write" on public.waste_streams;
create policy "Waste streams write" on public.waste_streams
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Waste disposal records read" on public.waste_disposal_records;
create policy "Waste disposal records read" on public.waste_disposal_records
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste disposal records write" on public.waste_disposal_records;
create policy "Waste disposal records write" on public.waste_disposal_records
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Waste containers read" on public.waste_containers;
create policy "Waste containers read" on public.waste_containers
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste containers insert admin/tech" on public.waste_containers;
drop policy if exists "Waste containers update admin/tech" on public.waste_containers;
drop policy if exists "Waste containers delete admin/tech" on public.waste_containers;
create policy "Waste containers write" on public.waste_containers
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Waste entries read" on public.waste_entries;
create policy "Waste entries read" on public.waste_entries
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste entries insert admin/tech" on public.waste_entries;
drop policy if exists "Waste entries update admin/tech" on public.waste_entries;
drop policy if exists "Waste entries delete admin/tech" on public.waste_entries;
create policy "Waste entries write" on public.waste_entries
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

drop policy if exists "Waste manifests read" on public.waste_manifests;
create policy "Waste manifests read" on public.waste_manifests
  for select using (public.can_read_materials_waste());

drop policy if exists "Waste manifests insert admin/tech" on public.waste_manifests;
drop policy if exists "Waste manifests update admin/tech" on public.waste_manifests;
drop policy if exists "Waste manifests delete admin/tech" on public.waste_manifests;
create policy "Waste manifests write" on public.waste_manifests
  for all using (public.can_write_materials_waste())
  with check (public.can_write_materials_waste());

with lots_to_backfill as (
  select lot.id
  from public.lots lot
  left join public.material_containers container on container.lot_id = lot.id
  where container.id is null
)
select public.ensure_material_container_for_lot(id)
from lots_to_backfill;

update public.waste_containers
set responsible_name = coalesce(nullif(btrim(coalesce(responsible_name, '')), ''), 'Lab Staff')
where responsible_name is null or btrim(responsible_name) = '';

do $$
declare
  container_row record;
begin
  for container_row in
    select id from public.material_containers
  loop
    perform public.refresh_material_container_findings(container_row.id);
  end loop;

  for container_row in
    select id from public.waste_containers
  loop
    perform public.refresh_waste_container_findings(container_row.id);
  end loop;
end $$;
