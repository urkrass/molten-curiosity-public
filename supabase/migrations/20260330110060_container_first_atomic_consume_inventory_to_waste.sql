create or replace function public.atomic_consume_inventory_to_waste(
    p_lot_id uuid,
    p_container_id uuid,
    p_quantity numeric,
    p_unit text default null,
    p_item_name text default null,
    p_hazard_groups text[] default null,
    p_notes text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $container_first_atomic_consume_inventory_to_waste$
declare
    v_lot record;
    v_stock_container_id uuid;
    v_stock_container record;
    v_waste_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_new_quantity numeric;
    v_waste_entry_id uuid;
    v_consumption_log_id uuid;
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may send stock to waste';
    end if;

    if p_quantity <= 0 then
      raise exception 'Waste quantity must be positive';
    end if;

    select * into v_lot from public.lots where id = p_lot_id for update;

    if v_lot.id is null then
      raise exception 'Lot not found';
    end if;

    if v_lot.deleted_at is not null then
      raise exception 'Cannot waste a trashed lot';
    end if;

    if v_lot.lifecycle_status != 'active' then
      raise exception 'Only active lots can be sent to waste';
    end if;

    select * into v_waste_container
    from public.waste_containers
    where id = p_container_id
    for update;

    if v_waste_container.id is null then
      raise exception 'Waste container not found';
    end if;

    if v_waste_container.status <> 'open' then
      raise exception 'Waste container must be open';
    end if;

    v_stock_container_id := public.ensure_material_container_for_lot(p_lot_id);

    select * into v_stock_container
    from public.material_containers
    where id = v_stock_container_id
    for update;

    v_new_quantity := coalesce(v_stock_container.current_quantity, v_lot.quantity) - p_quantity;

    if v_new_quantity < 0 then
      raise exception 'Insufficient quantity. Available: %, Requested: %', coalesce(v_stock_container.current_quantity, v_lot.quantity), p_quantity;
    end if;

    insert into public.waste_entries (
      container_id,
      lot_id,
      item_name,
      hazard_groups,
      quantity,
      unit,
      entry_source,
      added_by,
      user_name,
      notes
    ) values (
      p_container_id,
      v_lot.id,
      coalesce(nullif(btrim(coalesce(p_item_name, '')), ''), (select name from public.inventory where id = v_lot.item_id)),
      coalesce(p_hazard_groups, '{}'::text[]),
      p_quantity,
      coalesce(nullif(btrim(coalesce(p_unit, '')), ''), coalesce(v_stock_container.unit, v_lot.unit)),
      'lot',
      v_actor_user_id,
      v_user_name,
      p_notes
    ) returning id into v_waste_entry_id;

    update public.waste_containers
    set
      accumulation_start = coalesce(accumulation_start, now()),
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = p_container_id;

    update public.material_containers
    set
      current_quantity = v_new_quantity,
      status = case when v_new_quantity = 0 then 'declared_waste' else 'stored' end,
      declared_waste_container_id = case when v_new_quantity = 0 then p_container_id else declared_waste_container_id end,
      declared_waste_at = case when v_new_quantity = 0 then now() else declared_waste_at end,
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = v_stock_container_id;

    update public.lots
    set
      quantity = v_new_quantity,
      lifecycle_status = case when v_new_quantity = 0 then 'disposed' else 'active' end,
      disposition = case when v_new_quantity = 0 then 'disposed' else disposition end,
      disposed_at = case when v_new_quantity = 0 then now() else disposed_at end
    where id = p_lot_id;

    insert into public.consumption_logs (
      item_id,
      lot_id,
      quantity,
      unit,
      reason_code,
      notes,
      actor_user_id,
      user_name
    ) values (
      v_lot.item_id,
      v_lot.id,
      p_quantity,
      coalesce(v_stock_container.unit, v_lot.unit),
      'waste',
      p_notes,
      v_actor_user_id,
      v_user_name
    ) returning id into v_consumption_log_id;

    insert into public.container_events (
      container_id,
      lot_id,
      item_id,
      waste_container_id,
      event_type,
      previous_quantity,
      quantity,
      resulting_quantity,
      unit,
      reason_code,
      details,
      actor_user_id,
      user_name
    ) values (
      v_stock_container_id,
      v_lot.id,
      v_lot.item_id,
      p_container_id,
      'declared_waste',
      coalesce(v_stock_container.current_quantity, v_lot.quantity),
      p_quantity,
      v_new_quantity,
      coalesce(v_stock_container.unit, v_lot.unit),
      'waste',
      coalesce(p_notes, 'Sent to waste'),
      v_actor_user_id,
      v_user_name
    );

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name
    ) values (
      'Disposed', 'lot', p_lot_id,
      (select name from public.inventory where id = v_lot.item_id),
      format('Sent %s %s to waste container %s', p_quantity, coalesce(v_stock_container.unit, v_lot.unit), v_waste_container.label),
      coalesce(p_notes, 'Waste entry'),
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'lot_id', p_lot_id,
      'container_id', v_stock_container_id,
      'waste_entry_id', v_waste_entry_id,
      'consumption_log_id', v_consumption_log_id,
      'waste_container_id', p_container_id,
      'new_quantity', v_new_quantity
    );
end;
$container_first_atomic_consume_inventory_to_waste$;
