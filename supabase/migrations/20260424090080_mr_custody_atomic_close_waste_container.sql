create or replace function public.atomic_close_waste_container(
    p_container_id uuid,
    p_contractor_name text,
    p_pickup_date date,
    p_receipt_reference text default null,
    p_certificate_reference text default null,
    p_route_notes text default null,
    p_closure_notes text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $mr_custody_atomic_close_waste_container$
declare
    v_waste_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_disposal_record_id uuid;
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may close waste containers';
    end if;

    if nullif(btrim(coalesce(p_contractor_name, '')), '') is null or p_pickup_date is null then
      raise exception 'Contractor identity and pickup date are required for waste closure';
    end if;

    select * into v_waste_container
    from public.waste_containers
    where id = p_container_id
    for update;

    if v_waste_container.id is null then
      raise exception 'Waste container not found';
    end if;

    insert into public.waste_disposal_records (
      waste_container_id,
      contractor_name,
      pickup_date,
      receipt_reference,
      certificate_reference,
      closure_confirmed,
      route_notes,
      documented_by,
      documented_at
    ) values (
      p_container_id,
      btrim(p_contractor_name),
      p_pickup_date,
      nullif(btrim(coalesce(p_receipt_reference, '')), ''),
      nullif(btrim(coalesce(p_certificate_reference, '')), ''),
      true,
      nullif(btrim(coalesce(p_route_notes, '')), ''),
      v_actor_user_id,
      now()
    )
    on conflict (waste_container_id) do update
    set
      contractor_name = excluded.contractor_name,
      pickup_date = excluded.pickup_date,
      receipt_reference = excluded.receipt_reference,
      certificate_reference = excluded.certificate_reference,
      closure_confirmed = true,
      route_notes = excluded.route_notes,
      documented_by = excluded.documented_by,
      documented_at = excluded.documented_at
    returning id into v_disposal_record_id;

    update public.waste_containers
    set
      status = 'closed',
      closed_at = now(),
      closure_confirmed_by = v_actor_user_id,
      closure_notes = coalesce(nullif(btrim(coalesce(p_closure_notes, '')), ''), nullif(btrim(coalesce(p_route_notes, '')), '')),
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = p_container_id;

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
      'disposed',
      'waste_closeout',
      format('Waste container closed with disposal evidence from %s', btrim(p_contractor_name)),
      jsonb_build_object('operation', 'atomic_close_waste_container', 'disposal_record_id', v_disposal_record_id, 'pickup_date', p_pickup_date),
      v_actor_user_id,
      v_user_name
    );

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name
    ) values (
      'Closed', 'waste', p_container_id,
      v_waste_container.label,
      format('Waste container closed with disposal evidence from %s', btrim(p_contractor_name)),
      'Waste closeout',
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'waste_container_id', p_container_id,
      'disposal_record_id', v_disposal_record_id,
      'status', 'closed'
    );
end;
$mr_custody_atomic_close_waste_container$;
