create or replace function public.atomic_update_waste_container_status(
    p_container_id uuid,
    p_status text,
    p_reason text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $mr_custody_atomic_update_waste_container_status$
declare
    v_waste_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_status text := case when p_status = 'ready' then 'ready_for_pickup' else p_status end;
    v_event_type text;
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may update waste container status';
    end if;

    if v_status not in ('open', 'ready_for_pickup', 'picked_up', 'closed') then
      raise exception 'Unsupported waste status: %', v_status;
    end if;

    select * into v_waste_container
    from public.waste_containers
    where id = p_container_id
    for update;

    if v_waste_container.id is null then
      raise exception 'Waste container not found';
    end if;

    update public.waste_containers
    set
      status = v_status,
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = p_container_id;

    v_event_type := case
      when v_status in ('ready_for_pickup', 'picked_up', 'closed') then v_status
      else 'reclassified'
    end;

    insert into public.container_events (
      waste_container_id,
      event_type,
      reason_code,
      details,
      event_meta,
      actor_user_id,
      user_name
    ) values (
      p_container_id,
      v_event_type,
      coalesce(p_reason, 'Waste status update'),
      format('Waste container status changed from %s to %s', v_waste_container.status, v_status),
      jsonb_build_object('operation', 'atomic_update_waste_container_status', 'previous_status', v_waste_container.status, 'status', v_status),
      v_actor_user_id,
      v_user_name
    );

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name
    ) values (
      'Updated', 'waste', p_container_id,
      v_waste_container.label,
      format('Waste container status -> %s', v_status),
      coalesce(p_reason, 'Status update'),
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'waste_container_id', p_container_id,
      'status', v_status
    );
end;
$mr_custody_atomic_update_waste_container_status$;
