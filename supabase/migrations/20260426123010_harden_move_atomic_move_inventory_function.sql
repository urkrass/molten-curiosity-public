create or replace function public.atomic_move_inventory(
    p_lot_id uuid,
    p_target_location_id uuid,
    p_reason text,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $harden_move_atomic_move_inventory$
declare
    v_lot record;
    v_container_id uuid;
    v_container record;
    v_prev_location_id uuid;
    v_from_name text;
    v_to_name text;
    v_request_user_id uuid := auth.uid();
    v_actor_user_id uuid := auth.uid();
    v_actor_user_name text;
begin
    if v_request_user_id is null or not public.is_lab_material_staff(v_request_user_id) then
      raise exception 'Only lab staff may move stock containers';
    end if;

    select coalesce(nullif(btrim(display_name), ''), nullif(btrim(full_name), ''), nullif(btrim(email), ''), 'System')
    into v_actor_user_name
    from public.profiles
    where id = v_actor_user_id;

    v_actor_user_name := coalesce(v_actor_user_name, 'System');

    select * into v_lot from public.lots where id = p_lot_id for update;

    if v_lot.id is null then
      raise exception 'Lot not found';
    end if;

    v_container_id := public.ensure_material_container_for_lot(p_lot_id);

    select * into v_container
    from public.material_containers
    where id = v_container_id
    for update;

    v_prev_location_id := coalesce(v_container.location_id, v_lot.location_id);

    if v_prev_location_id is not distinct from p_target_location_id then
      return jsonb_build_object('success', true, 'message', 'No change suitable');
    end if;

    perform public.ensure_material_container_compliance(
      v_lot.item_id,
      v_lot.id,
      p_target_location_id,
      v_container.label_state,
      v_request_user_id
    );

    update public.material_containers
    set
      location_id = p_target_location_id,
      status = 'stored',
      current_custodian_user_id = v_actor_user_id,
      current_custodian_name = v_actor_user_name,
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = v_container_id;

    update public.lots
    set location_id = p_target_location_id
    where id = p_lot_id;

    insert into public.container_events (
      container_id,
      lot_id,
      item_id,
      event_type,
      from_location_id,
      to_location_id,
      previous_quantity,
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
      'moved',
      v_prev_location_id,
      p_target_location_id,
      v_container.current_quantity,
      v_container.current_quantity,
      v_container.unit,
      p_reason,
      'Container moved',
      v_actor_user_id,
      v_actor_user_name
    );

    select name into v_from_name from public.locations where id = v_prev_location_id;
    select name into v_to_name from public.locations where id = p_target_location_id;

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name,
      from_location_id, to_location_id
    ) values (
      'Moved', 'lot', p_lot_id,
      (select name from public.inventory where id = v_lot.item_id),
      format('Moved container from %s to %s', coalesce(v_from_name, 'Unknown'), coalesce(v_to_name, 'Unknown')),
      p_reason,
      v_actor_user_id,
      v_actor_user_name,
      v_prev_location_id, p_target_location_id
    );

    return jsonb_build_object(
      'success', true,
      'lot_id', p_lot_id,
      'container_id', v_container_id,
      'new_location_id', p_target_location_id
    );
end;
$harden_move_atomic_move_inventory$;
