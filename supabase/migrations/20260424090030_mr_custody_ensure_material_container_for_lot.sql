create or replace function public.ensure_material_container_for_lot(target_lot_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $mr_custody_ensure_material_container_for_lot$
declare
  v_container_id uuid;
  v_lot record;
  v_item public.inventory%rowtype;
  v_label_state text := 'verified';
  v_status text := 'stored';
  v_base_internal_id text;
  v_internal_id text;
  v_suffix integer := 1;
  v_requires_sds boolean := true;
begin
  select id into v_container_id
  from public.material_containers
  where lot_id = target_lot_id
  order by
    case when status in ('stored', 'issued', 'returned', 'labeled', 'received', 'quarantined') then 0 else 1 end,
    updated_at desc,
    created_at desc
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

  if v_item.id is null then
    raise exception 'Inventory item not found';
  end if;

  v_requires_sds := public.material_item_requires_sds(v_item);

  if v_requires_sds and not public.material_has_current_sds(v_lot.item_id) then
    v_label_state := 'draft';
    v_status := 'received';
  elsif v_lot.location_id is null then
    v_status := 'received';
  elsif v_lot.acceptance_status = 'quarantined' then
    v_status := 'quarantined';
  end if;

  v_base_internal_id := nullif(btrim(coalesce(v_lot.internal_id, v_lot.lot_number, '')), '');
  if v_base_internal_id is null then
    v_base_internal_id := concat('CNT-', left(replace(target_lot_id::text, '-', ''), 12));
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
    coalesce(nullif(btrim(v_lot.packaging), ''), 'container'),
    coalesce(v_lot.initial_quantity, v_lot.quantity, 0),
    coalesce(v_lot.quantity, 0),
    coalesce(nullif(btrim(v_lot.unit), ''), nullif(btrim(v_item.unit), ''), 'unit'),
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
    details,
    event_meta,
    user_name
  )
  values (
    v_container_id,
    v_lot.id,
    v_lot.item_id,
    'received',
    v_lot.location_id,
    coalesce(v_lot.quantity, 0),
    coalesce(v_lot.quantity, 0),
    coalesce(nullif(btrim(v_lot.unit), ''), nullif(btrim(v_item.unit), ''), 'unit'),
    'Backfilled from legacy lot state',
    jsonb_build_object('source', 'legacy_backfill', 'lot_id', v_lot.id),
    'System'
  );

  if v_lot.internal_id is null then
    update public.lots
    set internal_id = v_internal_id
    where id = v_lot.id
      and internal_id is null;
  end if;

  if v_lot.location_id is null then
    perform public.record_open_storage_finding(
      v_container_id, null, v_lot.item_id, v_lot.id, null,
      'high', 'storage_location_missing',
      'Container needs a storage assignment before routine use.'
    );
  end if;

  if v_requires_sds and not public.material_has_current_sds(v_lot.item_id) then
    perform public.record_open_storage_finding(
      v_container_id, null, v_lot.item_id, v_lot.id, v_lot.location_id,
      'high', 'sds_missing',
      'Current SDS is missing for an active regulated material.'
    );
  end if;

  if v_requires_sds and coalesce(array_length(v_item.hazard_groups, 1), 0) = 0 then
    perform public.record_open_storage_finding(
      v_container_id, null, v_lot.item_id, v_lot.id, v_lot.location_id,
      'warning', 'hazard_profile_missing',
      'Hazard group is missing for an active regulated material.'
    );
  end if;

  if v_label_state <> 'verified' then
    perform public.record_open_storage_finding(
      v_container_id, null, v_lot.item_id, v_lot.id, v_lot.location_id,
      'warning', 'label_needs_review',
      'Container label should be verified before routine use.'
    );
  end if;

  return v_container_id;
end;
$mr_custody_ensure_material_container_for_lot$;
