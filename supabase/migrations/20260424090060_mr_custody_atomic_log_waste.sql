create or replace function public.atomic_log_waste(
    p_container_id uuid,
    p_item_name text,
    p_quantity numeric,
    p_unit text default null,
    p_hazard_groups text[] default null,
    p_notes text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $mr_custody_atomic_log_waste$
declare
    v_waste_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_waste_entry_id uuid;
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may log waste';
    end if;

    if nullif(btrim(coalesce(p_item_name, '')), '') is null then
      raise exception 'Waste item name is required';
    end if;

    if p_quantity <= 0 then
      raise exception 'Waste quantity must be positive';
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

    insert into public.waste_entries (
      container_id,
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
      btrim(p_item_name),
      coalesce(p_hazard_groups, '{}'::text[]),
      p_quantity,
      nullif(btrim(coalesce(p_unit, '')), ''),
      'standalone',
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

    insert into public.container_events (
      waste_container_id,
      event_type,
      quantity,
      resulting_quantity,
      unit,
      reason_code,
      details,
      event_meta,
      actor_user_id,
      user_name
    ) values (
      p_container_id,
      'accumulated',
      p_quantity,
      null,
      nullif(btrim(coalesce(p_unit, '')), ''),
      'standalone_waste',
      coalesce(p_notes, 'Standalone waste logged'),
      jsonb_build_object('operation', 'atomic_log_waste', 'waste_entry_id', v_waste_entry_id),
      v_actor_user_id,
      v_user_name
    );

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name
    ) values (
      'Disposed', 'waste', v_waste_entry_id,
      btrim(p_item_name),
      format('Waste entry added to %s', v_waste_container.label),
      coalesce(p_notes, 'Standalone waste'),
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'waste_entry_id', v_waste_entry_id,
      'waste_container_id', p_container_id
    );
end;
$mr_custody_atomic_log_waste$;
