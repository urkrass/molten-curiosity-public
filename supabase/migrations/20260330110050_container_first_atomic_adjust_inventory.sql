create or replace function public.atomic_adjust_inventory(
    p_lot_id uuid,
    p_observed_quantity numeric,
    p_reason_code text,
    p_notes text default null,
    p_investigation_required boolean default false,
    p_actor_user_id uuid default null,
    p_user_name text default 'System'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $container_first_atomic_adjust_inventory$
declare
    v_lot record;
    v_container_id uuid;
    v_container record;
    v_actor_user_id uuid := coalesce(p_actor_user_id, auth.uid());
    v_user_name text := coalesce(nullif(btrim(p_user_name), ''), 'System');
    v_delta numeric;
    v_adjustment_id uuid;
    v_lifecycle_status text;
    v_disposition text;
    v_disposed_at timestamptz;
begin
    if not public.is_lab_material_staff(v_actor_user_id) then
      raise exception 'Only lab staff may adjust active stock containers';
    end if;

    if p_observed_quantity < 0 then
      raise exception 'Observed quantity must be zero or greater';
    end if;

    if (lower(coalesce(p_reason_code, '')) = 'other' or p_investigation_required) and nullif(btrim(coalesce(p_notes, '')), '') is null then
      raise exception 'Notes are required for this adjustment';
    end if;

    select * into v_lot from public.lots where id = p_lot_id for update;

    if v_lot.id is null then
      raise exception 'Lot not found';
    end if;

    if v_lot.deleted_at is not null then
      raise exception 'Cannot adjust a trashed lot';
    end if;

    if v_lot.lifecycle_status != 'active' then
      raise exception 'Only active lots can be adjusted';
    end if;

    v_container_id := public.ensure_material_container_for_lot(p_lot_id);

    select * into v_container
    from public.material_containers
    where id = v_container_id
    for update;

    v_delta := p_observed_quantity - coalesce(v_container.current_quantity, v_lot.quantity);

    if p_observed_quantity = 0 then
      v_lifecycle_status := 'disposed';
      v_disposition := coalesce(nullif(btrim(p_reason_code), ''), 'adjusted');
      v_disposed_at := now();
    else
      v_lifecycle_status := 'active';
      v_disposition := null;
      v_disposed_at := null;
    end if;

    update public.material_containers
    set
      current_quantity = p_observed_quantity,
      status = case when p_observed_quantity = 0 then 'closed' else 'stored' end,
      last_verified_by = v_actor_user_id,
      last_verified_at = now()
    where id = v_container_id;

    update public.lots
    set
      quantity = p_observed_quantity,
      lifecycle_status = v_lifecycle_status,
      disposition = v_disposition,
      disposed_at = v_disposed_at
    where id = p_lot_id;

    insert into public.quantity_adjustments (
      container_id,
      lot_id,
      item_id,
      previous_quantity,
      observed_quantity,
      delta_quantity,
      unit,
      reason_code,
      notes,
      investigation_required,
      actor_user_id,
      user_name
    ) values (
      v_container_id,
      v_lot.id,
      v_lot.item_id,
      coalesce(v_container.current_quantity, v_lot.quantity),
      p_observed_quantity,
      v_delta,
      coalesce(v_container.unit, v_lot.unit),
      p_reason_code,
      p_notes,
      p_investigation_required,
      v_actor_user_id,
      v_user_name
    ) returning id into v_adjustment_id;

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
      'adjusted',
      coalesce(v_container.current_quantity, v_lot.quantity),
      v_delta,
      p_observed_quantity,
      coalesce(v_container.unit, v_lot.unit),
      p_reason_code,
      coalesce(p_notes, p_reason_code),
      v_actor_user_id,
      v_user_name
    );

    insert into public.activity_logs (
      action, entity_type, entity_id,
      item_name, details, reason,
      actor_user_id, user_name
    ) values (
      'Quantity Adjusted', 'lot', p_lot_id,
      (select name from public.inventory where id = v_lot.item_id),
      format('Adjusted to %s %s (%s)', p_observed_quantity, coalesce(v_container.unit, v_lot.unit), p_reason_code),
      coalesce(p_notes, p_reason_code),
      v_actor_user_id,
      v_user_name
    );

    return jsonb_build_object(
      'success', true,
      'lot_id', p_lot_id,
      'container_id', v_container_id,
      'adjustment_id', v_adjustment_id,
      'new_quantity', p_observed_quantity,
      'delta_quantity', v_delta
    );
end;
$container_first_atomic_adjust_inventory$;
