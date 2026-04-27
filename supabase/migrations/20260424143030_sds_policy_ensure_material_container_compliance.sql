create or replace function public.ensure_material_container_compliance(
  target_item_id uuid,
  target_lot_id uuid,
  target_location_id uuid,
  target_label_state text,
  actor_user_id uuid default auth.uid()
)
returns void
language plpgsql
as $sds_policy_ensure_material_container_compliance$
declare
  v_item public.inventory%rowtype;
  v_location public.locations%rowtype;
  v_conflict text;
  v_requires_sds boolean := true;
begin
  if not public.is_lab_material_staff(actor_user_id) then
    raise exception 'Only lab staff may hold active stock containers';
  end if;

  if target_lot_id is null then
    raise exception 'Known lot is required for active stock containers';
  end if;

  select * into v_item
  from public.inventory
  where id = target_item_id;

  if v_item.id is null then
    raise exception 'Item not found';
  end if;

  v_requires_sds := public.material_item_requires_sds(v_item);

  if v_requires_sds and not public.material_has_current_sds(target_item_id) then
    raise exception 'A current SDS is required before stock can be activated';
  end if;

  if target_location_id is null then
    raise exception 'Storage assignment is required before stock can be activated';
  end if;

  if coalesce(target_label_state, 'missing') <> 'verified' then
    raise exception 'Verified label state is required before stock can be activated';
  end if;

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
$sds_policy_ensure_material_container_compliance$;
