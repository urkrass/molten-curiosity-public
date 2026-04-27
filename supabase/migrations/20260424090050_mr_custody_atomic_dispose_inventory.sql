create or replace function public.atomic_dispose_inventory(
    p_lot_id uuid,
    p_reason text,
    p_disposal_method text,
    p_waste_container_id uuid default null,
    p_notes text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $mr_custody_atomic_dispose_inventory$
declare
    v_lot record;
    v_stock_container_id uuid;
    v_stock_container record;
    v_waste_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_previous_quantity numeric;
    v_unit text;
    v_consumption_log_id uuid;
    v_waste_entry_id uuid;
    v_reason_code text := coalesce(nullif(btrim(p_disposal_method), ''), 'disposed');
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may dispose stock containers';
    end if;

    select * into v_lot
    from public.lots
    where id = p_lot_id
    for update;

    if v_lot.id is null then
      raise exception 'Lot not found';
    end if;

    if v_lot.deleted_at is not null then
      raise exception 'Cannot dispose a trashed lot';
    end if;

    if v_lot.lifecycle_status != 'active' then
      raise exception 'Only active lots can be disposed';
    end if;

    v_stock_container_id := public.ensure_material_container_for_lot(p_lot_id);

    select * into v_stock_container
    from public.material_containers
    where id = v_stock_container_id
    for update;

    v_previous_quantity := coalesce(v_stock_container.current_quantity, v_lot.quantity, 0);
    v_unit := coalesce(v_stock_container.unit, v_lot.unit, 'unit');

    if p_waste_container_id is not null then
      select * into v_waste_container
      from public.waste_containers
      where id = p_waste_container_id
      for update;

      if v_waste_container.id is null then
        raise exception 'Waste container not found';
      end if;

      if v_waste_container.status <> 'open' then
        raise exception 'Waste container must be open';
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
        p_waste_container_id,
        v_lot.id,
        (select name from public.inventory where id = v_lot.item_id),
        coalesce((select hazard_groups from public.inventory where id = v_lot.item_id), '{}'::text[]),
        v_previous_quantity,
        v_unit,
        'lot',
        v_actor_user_id,
        v_user_name,
        coalesce(p_notes, p_reason)
      ) returning id into v_waste_entry_id;

      update public.waste_containers
      set
        accumulation_start = coalesce(accumulation_start, now()),
        last_verified_by = v_actor_user_id,
        last_verified_at = now()
      where id = p_waste_container_id;
    end if;

    update public.material_containers
    set
      current_quantity = 0,
      status = case when p_waste_container_id is not null or v_reason_code = 'waste' then 'declared_waste' else 'closed' end,
      declared_waste_container_id = case when p_waste_container_id is not null then p_waste_container_id else declared_waste_container_id end,
      declared_waste_at = case when p_waste_container_id is not null or v_reason_code = 'waste' then now() else declared_waste_at end,
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = v_stock_container_id;

    update public.lots
    set
      quantity = 0,
      lifecycle_status = 'disposed',
      disposition = v_reason_code,
      disposed_at = now()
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
      v_previous_quantity,
      v_unit,
      v_reason_code,
      coalesce(p_notes, p_reason),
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
      event_meta,
      actor_user_id,
      user_name
    ) values (
      v_stock_container_id,
      v_lot.id,
      v_lot.item_id,
      p_waste_container_id,
      case when p_waste_container_id is not null or v_reason_code = 'waste' then 'declared_waste' else 'disposed' end,
      v_previous_quantity,
      v_previous_quantity,
      0,
      v_unit,
      v_reason_code,
      coalesce(p_notes, p_reason, v_reason_code),
      jsonb_build_object('operation', 'atomic_dispose_inventory'),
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
      format('Disposed remaining %s %s (%s)', v_previous_quantity, v_unit, v_reason_code),
      coalesce(p_notes, p_reason, v_reason_code),
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'lot_id', p_lot_id,
      'container_id', v_stock_container_id,
      'waste_container_id', p_waste_container_id,
      'waste_entry_id', v_waste_entry_id,
      'consumption_log_id', v_consumption_log_id,
      'new_quantity', 0
    );
end;
$mr_custody_atomic_dispose_inventory$;
