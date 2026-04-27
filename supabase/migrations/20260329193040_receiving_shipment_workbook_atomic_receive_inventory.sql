create or replace function public.atomic_receive_inventory(
    p_item_id uuid,
    p_quantity numeric,
    p_unit text,
    p_location_id uuid default null,
    p_lot_number text default null,
    p_cost_per_unit numeric default null,
    p_expiry_date date default null,
    p_notes text default null,
    p_actor_user_id uuid default null,
    p_user_name text default 'System',
    p_internal_id text default null,
    p_concentration text default null,
    p_supplier_id uuid default null,
    p_manufacturer text default null,
    p_packaging text default null,
    p_coa_document_path text default null,
    p_acceptance_status text default 'accepted',
    p_label_state text default 'verified',
    p_responsible_department text default null,
    p_sds_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $atomic_receive_inventory_workbook$
declare
    v_item record;
    v_location record;
    v_lot_id uuid;
    v_container_id uuid;
    v_sds_id uuid;
    v_internal_id text;
    v_container_status text;
    v_requires_sds boolean := false;
begin
    if p_item_id is null then
        raise exception 'Item ID is required';
    end if;

    if p_quantity is null or p_quantity <= 0 then
        raise exception 'Receive quantity must be positive';
    end if;

    if p_unit is null or btrim(p_unit) = '' then
        raise exception 'Unit is required';
    end if;

    if not public.is_lab_material_staff(coalesce(p_actor_user_id, auth.uid())) then
        raise exception 'Only lab staff may receive stock materials';
    end if;

    select * into v_item
    from public.inventory
    where id = p_item_id
    for share;

    if v_item.id is null then
        raise exception 'Item not found';
    end if;

    v_requires_sds := lower(coalesce(v_item.category, '')) = 'reagent';

    if p_location_id is not null then
        select * into v_location
        from public.locations
        where id = p_location_id
        for share;

        if v_location.id is null then
            raise exception 'Location not found';
        end if;
    end if;

    if v_requires_sds and not public.material_has_current_sds(p_item_id) then
      if nullif(btrim(coalesce(p_sds_url, '')), '') is null then
        raise exception 'A current SDS is required before stock can be received';
      end if;

      update public.inventory
      set sds_url = nullif(btrim(p_sds_url), '')
      where id = p_item_id
        and nullif(btrim(coalesce(sds_url, '')), '') is null;

      insert into public.sds_docs (
        item_id,
        url,
        revision_date,
        version,
        language,
        uploader_user_id,
        review_due_date,
        is_current
      )
      values (
        p_item_id,
        nullif(btrim(p_sds_url), ''),
        current_date,
        '1.0',
        'en',
        coalesce(p_actor_user_id, auth.uid()),
        current_date + 365,
        true
      )
      returning id into v_sds_id;
    elsif public.material_has_current_sds(p_item_id) then
      select id into v_sds_id
      from public.sds_docs
      where item_id = p_item_id
      order by is_current desc, coalesce(revision_date, current_date) desc, created_at desc
      limit 1;
    elsif nullif(btrim(coalesce(p_sds_url, '')), '') is not null then
      update public.inventory
      set sds_url = coalesce(nullif(btrim(coalesce(sds_url, '')), ''), nullif(btrim(p_sds_url), ''))
      where id = p_item_id;

      insert into public.sds_docs (
        item_id,
        url,
        revision_date,
        version,
        language,
        uploader_user_id,
        review_due_date,
        is_current
      )
      values (
        p_item_id,
        nullif(btrim(p_sds_url), ''),
        current_date,
        '1.0',
        'en',
        coalesce(p_actor_user_id, auth.uid()),
        current_date + 365,
        false
      )
      returning id into v_sds_id;
    else
      v_sds_id := null;
    end if;

    insert into public.lots (
        item_id,
        location_id,
        lot_number,
        quantity,
        initial_quantity,
        unit,
        status,
        received_at,
        expiry_at,
        lifecycle_status,
        internal_id,
        concentration,
        supplier_id,
        manufacturer,
        packaging,
        coa_document_path,
        sds_document_id,
        acceptance_status,
        responsible_department,
        accepted_at,
        last_inspected_at
    ) values (
        p_item_id,
        p_location_id,
        nullif(btrim(p_lot_number), ''),
        p_quantity,
        p_quantity,
        btrim(p_unit),
        'active',
        now(),
        p_expiry_date,
        'active',
        nullif(btrim(p_internal_id), ''),
        nullif(btrim(p_concentration), ''),
        p_supplier_id,
        nullif(btrim(p_manufacturer), ''),
        nullif(btrim(p_packaging), ''),
        nullif(btrim(p_coa_document_path), ''),
        v_sds_id,
        coalesce(nullif(btrim(p_acceptance_status), ''), 'accepted'),
        nullif(btrim(p_responsible_department), ''),
        case when coalesce(nullif(btrim(p_acceptance_status), ''), 'accepted') = 'accepted' then now() else null end,
        now()
    )
    returning id into v_lot_id;

    v_internal_id := coalesce(nullif(btrim(p_internal_id), ''), nullif(btrim(p_lot_number), ''), concat('CNT-', replace(v_lot_id::text, '-', '')));
    v_container_status := case
      when coalesce(nullif(btrim(p_acceptance_status), ''), 'accepted') = 'quarantined' then 'quarantined'
      when p_location_id is not null and coalesce(nullif(btrim(p_label_state), ''), 'verified') = 'verified' then 'stored'
      when coalesce(nullif(btrim(p_label_state), ''), 'verified') = 'verified' then 'labeled'
      else 'received'
    end;

    if v_container_status in ('stored', 'labeled') then
      perform public.ensure_material_container_compliance(
        p_item_id,
        v_lot_id,
        coalesce(p_location_id, null),
        coalesce(nullif(btrim(p_label_state), ''), 'verified'),
        coalesce(p_actor_user_id, auth.uid())
      );
    end if;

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
      current_custodian_user_id,
      current_custodian_name,
      responsible_department,
      last_verified_by,
      last_verified_at,
      last_inspection_at,
      notes
    ) values (
      p_item_id,
      v_lot_id,
      v_internal_id,
      coalesce(nullif(btrim(p_label_state), ''), 'verified'),
      coalesce(nullif(btrim(p_packaging), ''), 'bottle'),
      p_quantity,
      p_quantity,
      btrim(p_unit),
      p_location_id,
      v_container_status,
      coalesce(p_actor_user_id, auth.uid()),
      coalesce(nullif(btrim(p_user_name), ''), 'System'),
      nullif(btrim(p_responsible_department), ''),
      coalesce(p_actor_user_id, auth.uid()),
      now(),
      now(),
      p_notes
    )
    returning id into v_container_id;

    insert into public.receipt_inspections (
      lot_id,
      container_id,
      inspector_user_id,
      inspector_name,
      coa_on_file,
      label_verified,
      sds_verified,
      concentration_verified,
      status,
      notes
    ) values (
      v_lot_id,
      v_container_id,
      coalesce(p_actor_user_id, auth.uid()),
      coalesce(nullif(btrim(p_user_name), ''), 'System'),
      nullif(btrim(coalesce(p_coa_document_path, '')), '') is not null,
      coalesce(nullif(btrim(p_label_state), ''), 'verified') = 'verified',
      case when v_requires_sds then true else nullif(btrim(coalesce(p_sds_url, '')), '') is not null or v_sds_id is not null end,
      nullif(btrim(coalesce(p_concentration, '')), '') is not null,
      case when coalesce(nullif(btrim(p_acceptance_status), ''), 'accepted') = 'quarantined' then 'quarantined' else 'accepted' end,
      p_notes
    );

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
      actor_user_id,
      user_name
    ) values
      (
        v_container_id,
        v_lot_id,
        p_item_id,
        'received',
        p_location_id,
        p_quantity,
        p_quantity,
        btrim(p_unit),
        'Container received',
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), 'System')
      ),
      (
        v_container_id,
        v_lot_id,
        p_item_id,
        'inspected',
        p_location_id,
        p_quantity,
        p_quantity,
        btrim(p_unit),
        'Receipt inspection completed',
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), 'System')
      ),
      (
        v_container_id,
        v_lot_id,
        p_item_id,
        case when coalesce(nullif(btrim(p_acceptance_status), ''), 'accepted') = 'quarantined' then 'quarantined' else 'accepted' end,
        p_location_id,
        p_quantity,
        p_quantity,
        btrim(p_unit),
        'Receipt decision recorded',
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), 'System')
      );

    if coalesce(nullif(btrim(p_label_state), ''), 'verified') = 'verified' then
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
        actor_user_id,
        user_name
      ) values (
        v_container_id,
        v_lot_id,
        p_item_id,
        case when p_location_id is null then 'labeled' else 'stored' end,
        p_location_id,
        p_quantity,
        p_quantity,
        btrim(p_unit),
        case when p_location_id is null then 'Container labeled and pending storage' else 'Container labeled and stored' end,
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), 'System')
      );
    end if;

    insert into public.activity_logs (
      action,
      entity_type,
      entity_id,
      item_name,
      details,
      actor_user_id,
      user_name
    ) values (
      'Received',
      'lot',
      v_lot_id,
      v_item.name,
      format('Received %s %s into container %s', p_quantity, btrim(p_unit), v_internal_id),
      coalesce(p_actor_user_id, auth.uid()),
      coalesce(nullif(btrim(p_user_name), ''), 'System')
    );

    return jsonb_build_object(
      'success', true,
      'lot_id', v_lot_id,
      'container_id', v_container_id,
      'item_id', p_item_id,
      'quantity', p_quantity,
      'unit', btrim(p_unit),
      'location_id', p_location_id,
      'lot_number', nullif(btrim(p_lot_number), ''),
      'internal_id', v_internal_id,
      'expiry_date', p_expiry_date,
      'sds_document_id', v_sds_id,
      'message', 'Inventory received successfully'
    );
end;
$atomic_receive_inventory_workbook$;
