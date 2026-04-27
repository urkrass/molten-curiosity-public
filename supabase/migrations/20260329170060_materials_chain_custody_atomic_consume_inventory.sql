-- Chain-of-custody consume RPC split from 20260329170050 for local replay.

create or replace function public.atomic_consume_inventory(
    p_lot_id uuid,
    p_quantity numeric,
    p_reason_code text,
    p_notes text default null,
    p_session_label text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System',
    p_mark_empty boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $atomic_consume_inventory$
declare
    v_lot record;
    v_container_id uuid;
    v_container record;
    v_new_quantity numeric;
    v_lifecycle_status text;
    v_disposition text;
    v_disposed_at timestamptz;
    v_log_id uuid;
    v_event_type text;
begin
    if not public.is_lab_material_staff(coalesce(p_actor_user_id, auth.uid())) then
      raise exception 'Only lab staff may handle active stock containers';
    end if;

    select * into v_lot from public.lots where id = p_lot_id for update;

    if v_lot.id is null then
        raise exception 'Lot not found';
    end if;

    if v_lot.deleted_at is not null then
        raise exception 'Cannot consume a trashed lot';
    end if;

    if v_lot.lifecycle_status != 'active' then
        raise exception 'Cannot consume a non-active lot (Status: %)', v_lot.lifecycle_status;
    end if;

    if p_quantity <= 0 then
        raise exception 'Consumption quantity must be positive';
    end if;

    v_container_id := public.ensure_material_container_for_lot(p_lot_id);

    select * into v_container
    from public.material_containers
    where id = v_container_id
    for update;

    v_new_quantity := v_container.current_quantity - p_quantity;

    if v_new_quantity < 0 then
         raise exception 'Insufficient quantity. Available: %, Requested: %', v_container.current_quantity, p_quantity;
    end if;

    if v_new_quantity = 0 and p_mark_empty then
        v_lifecycle_status := 'disposed';
        v_disposition := case when p_reason_code = 'waste' then 'disposed' else 'consumed' end;
        v_disposed_at := now();
    else
        v_lifecycle_status := v_lot.lifecycle_status;
        v_disposition := v_lot.disposition;
        v_disposed_at := v_lot.disposed_at;
    end if;

    update public.material_containers
    set
      current_quantity = v_new_quantity,
      status = case
        when v_new_quantity = 0 and p_mark_empty and p_reason_code = 'waste' then 'declared_waste'
        when v_new_quantity = 0 and p_mark_empty then 'closed'
        when p_session_label is not null then 'issued'
        else 'stored'
      end,
      last_verified_by = coalesce(p_actor_user_id, auth.uid()),
      last_verified_at = now(),
      declared_waste_at = case
        when v_new_quantity = 0 and p_mark_empty and p_reason_code = 'waste' then now()
        else declared_waste_at
      end
    where id = v_container_id;

    update public.lots
    set
      quantity = v_new_quantity,
      lifecycle_status = v_lifecycle_status,
      disposition = v_disposition,
      disposed_at = v_disposed_at
    where id = p_lot_id;

    insert into public.consumption_logs (
        item_id, lot_id, quantity, unit,
        reason_code, session_label, notes,
        actor_user_id, user_name
    ) values (
        v_lot.item_id, v_lot.id, p_quantity, v_lot.unit,
        p_reason_code, p_session_label, p_notes,
        coalesce(p_actor_user_id, auth.uid()), coalesce(nullif(btrim(p_user_name), ''), 'System')
    ) returning id into v_log_id;

    v_event_type := case
      when p_reason_code = 'waste' and v_new_quantity = 0 and p_mark_empty then 'declared_waste'
      when p_session_label is not null then 'issued'
      else 'adjusted'
    end;

    insert into public.container_events (
      container_id,
      lot_id,
      item_id,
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
      v_container_id,
      v_lot.id,
      v_lot.item_id,
      v_event_type,
      v_container.current_quantity,
      p_quantity,
      v_new_quantity,
      v_container.unit,
      p_reason_code,
      coalesce(p_notes, p_reason_code),
      coalesce(p_actor_user_id, auth.uid()),
      coalesce(nullif(btrim(p_user_name), ''), 'System')
    );

    insert into public.activity_logs (
        action, entity_type, entity_id,
        item_name, details, reason,
        actor_user_id, user_name
    ) values (
        'Consumed', 'lot', p_lot_id,
        (select name from public.inventory where id = v_lot.item_id),
        format('Consumed %s %s (%s)', p_quantity, v_lot.unit, p_reason_code),
        coalesce(p_notes, p_reason_code),
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), 'System')
    );

    return jsonb_build_object(
        'success', true,
        'lot_id', p_lot_id,
        'container_id', v_container_id,
        'new_quantity', v_new_quantity,
        'consumption_log_id', v_log_id,
        'mark_empty', p_mark_empty,
        'disposed', (v_lifecycle_status = 'disposed')
    );
end;
$atomic_consume_inventory$;
