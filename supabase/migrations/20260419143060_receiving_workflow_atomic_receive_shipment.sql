create or replace function public.atomic_receive_shipment(
  p_shipment_id uuid,
  p_printer_name text default null,
  p_actor_user_id uuid default auth.uid(),
  p_user_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $receiving_workflow_atomic_receive_shipment$
declare
  v_shipment record;
  v_line record;
  v_unit record;
  v_item record;
  v_item_id uuid;
  v_receive_result jsonb;
  v_unit_count integer;
  v_effective_location_id uuid;
  v_effective_label_state text;
  v_effective_kind text;
  v_is_tracked boolean;
  v_shipment_status text := 'committed';
  v_location_name text;
  v_payload jsonb;
  v_labels jsonb := '[]'::jsonb;
  v_created_count integer := 0;
  v_duplicate_internal_id text;
begin
  if p_shipment_id is null then
    raise exception 'Shipment ID is required';
  end if;

  if not public.is_lab_material_staff(coalesce(p_actor_user_id, auth.uid())) then
    raise exception 'Only lab staff may receive shipments';
  end if;

  select * into v_shipment
  from public.receiving_shipments
  where id = p_shipment_id
  for update;

  if v_shipment.id is null then
    raise exception 'Shipment draft not found';
  end if;

  if v_shipment.status in ('committed', 'partially_quarantined') then
    raise exception 'Shipment has already been committed';
  end if;

  if v_shipment.supplier_id is null then
    raise exception 'Choose a supplier before receiving';
  end if;

  if nullif(btrim(coalesce(v_shipment.shipment_reference, '')), '') is null then
    raise exception 'Add a shipment reference before receiving';
  end if;

  if v_shipment.received_at is null then
    raise exception 'Set the received-at time before receiving';
  end if;

  if nullif(btrim(coalesce(v_shipment.responsible_department, '')), '') is null then
    raise exception 'Choose a responsible department before receiving';
  end if;

  if nullif(btrim(coalesce(p_printer_name, v_shipment.printer_name, '')), '') is null then
    raise exception 'Choose a printer before receiving';
  end if;

  if not exists (
    select 1
    from public.receiving_shipment_lines
    where shipment_id = p_shipment_id
  ) then
    raise exception 'Shipment must contain at least one line';
  end if;

  select u.proposed_internal_id
  into v_duplicate_internal_id
  from public.receiving_line_units u
  join public.receiving_shipment_lines l on l.id = u.line_id
  where l.shipment_id = p_shipment_id
    and nullif(btrim(coalesce(u.proposed_internal_id, '')), '') is not null
  group by u.proposed_internal_id
  having count(*) > 1
  limit 1;

  if v_duplicate_internal_id is not null then
    raise exception 'Internal ID % is duplicated in this shipment', v_duplicate_internal_id;
  end if;

  for v_line in
    select *
    from public.receiving_shipment_lines
    where shipment_id = p_shipment_id
    order by position, created_at, id
  loop
    if coalesce(v_line.received_count, 0) < 1 then
      raise exception 'Each shipment line must contain at least one unit';
    end if;

    if coalesce(v_line.quantity_per_unit, 0) <= 0 then
      raise exception 'Line % requires quantity per unit', coalesce(v_line.item_name_snapshot, v_line.id::text);
    end if;

    if nullif(btrim(coalesce(v_line.unit, '')), '') is null then
      raise exception 'Line % is missing its unit', coalesce(v_line.item_name_snapshot, v_line.id::text);
    end if;

    v_item_id := v_line.item_id;

    if v_item_id is null then
      if coalesce(v_line.draft_item_payload, '{}'::jsonb) = '{}'::jsonb then
        raise exception 'Line % requires an existing item or an inline item draft', v_line.id;
      end if;

      if nullif(btrim(coalesce(v_line.draft_item_payload ->> 'name', '')), '') is null then
        raise exception 'Inline item drafts must include a name';
      end if;

      if nullif(btrim(coalesce(v_line.draft_item_payload ->> 'category', '')), '') is null then
        raise exception 'Inline item drafts must include a category';
      end if;

      insert into public.inventory (
        name,
        category,
        hazard_groups,
        unit,
        ghs,
        location_id,
        sds_url
      ) values (
        nullif(btrim(v_line.draft_item_payload ->> 'name'), ''),
        lower(nullif(btrim(v_line.draft_item_payload ->> 'category'), '')),
        coalesce(array(
          select lower(value::text)
          from jsonb_array_elements_text(coalesce(v_line.draft_item_payload -> 'hazard_groups', '[]'::jsonb))
        ), '{}'::text[]),
        coalesce(nullif(btrim(v_line.draft_item_payload ->> 'unit'), ''), nullif(btrim(v_line.unit), '')),
        coalesce(array(
          select value::text
          from jsonb_array_elements_text(coalesce(v_line.draft_item_payload -> 'ghs', '[]'::jsonb))
        ), '{}'::text[]),
        coalesce(
          nullif(v_line.draft_item_payload ->> 'location_id', '')::uuid,
          v_line.target_location_id
        ),
        nullif(btrim(v_line.draft_item_payload ->> 'sds_url'), '')
      )
      returning id into v_item_id;

      update public.receiving_shipment_lines
      set
        item_id = v_item_id,
        item_name_snapshot = coalesce(item_name_snapshot, nullif(btrim(v_line.draft_item_payload ->> 'name'), '')),
        item_category_snapshot = coalesce(item_category_snapshot, initcap(lower(nullif(btrim(v_line.draft_item_payload ->> 'category'), ''))))
      where id = v_line.id;
    end if;

    select * into v_item
    from public.inventory
    where id = v_item_id
    for share;

    if v_item.id is null then
      raise exception 'Line % references an unknown material master', v_line.id;
    end if;

    v_effective_kind := lower(coalesce(nullif(btrim(v_line.line_kind), ''), nullif(btrim(v_line.item_category_snapshot), ''), nullif(btrim(v_item.category), ''), 'chemical'));
    if v_effective_kind = 'reagent' then
      v_effective_kind := 'chemical';
    end if;
    v_is_tracked := v_effective_kind <> 'disposable';

    if (v_effective_kind = 'chemical' or lower(coalesce(v_item.category, '')) = 'reagent')
      and not public.material_has_current_sds(v_item_id)
      and nullif(btrim(coalesce(v_line.sds_url, '')), '') is null
    then
      raise exception 'Chemical line % requires a current SDS before receipt', coalesce(v_line.item_name_snapshot, v_item.name);
    end if;

    select count(*) into v_unit_count
    from public.receiving_line_units
    where line_id = v_line.id;

    if v_is_tracked and v_unit_count <> v_line.received_count then
      raise exception 'Line % unit count does not match the physical count', coalesce(v_line.item_name_snapshot, v_line.id::text);
    end if;

    if not v_is_tracked then
      v_effective_location_id := v_line.target_location_id;
      v_effective_label_state := coalesce(nullif(btrim(v_line.label_state), ''), 'verified');

      if v_line.acceptance_status = 'accepted' then
        if v_effective_location_id is null then
          raise exception 'Accepted disposable lines must have a storage assignment before commit';
        end if;

        if v_effective_label_state = 'missing' then
          raise exception 'Accepted disposable lines must have a verified or draft label state before commit';
        end if;
      end if;

      select public.atomic_receive_inventory(
        p_item_id := v_item_id,
        p_quantity := v_line.received_count * v_line.quantity_per_unit,
        p_unit := v_line.unit,
        p_location_id := case when v_line.acceptance_status = 'quarantined' then null else v_effective_location_id end,
        p_lot_number := v_line.supplier_lot_number,
        p_expiry_date := v_line.expiry_date,
        p_notes := concat_ws(
          E'\n',
          nullif(btrim(v_line.notes), ''),
          format('Shipment %s / line %s / aggregate disposable stock', p_shipment_id, v_line.id)
        ),
        p_actor_user_id := coalesce(p_actor_user_id, auth.uid()),
        p_user_name := coalesce(nullif(btrim(p_user_name), ''), v_shipment.received_by_name, 'System'),
        p_internal_id := null,
        p_concentration := v_line.concentration,
        p_supplier_id := v_shipment.supplier_id,
        p_manufacturer := v_line.manufacturer,
        p_packaging := coalesce(nullif(btrim(v_line.packaging), ''), nullif(btrim(v_line.package_type), '')),
        p_acceptance_status := v_line.acceptance_status,
        p_label_state := v_effective_label_state,
        p_responsible_department := coalesce(nullif(btrim(v_line.responsible_department), ''), nullif(btrim(v_shipment.responsible_department), ''), 'Science Department'),
        p_sds_url := v_line.sds_url
      ) into v_receive_result;

      select name into v_location_name
      from public.locations
      where id = v_effective_location_id;

      v_payload := jsonb_build_object(
        'templateKind', 'equipment',
        'itemId', v_item_id,
        'itemName', coalesce(v_item.name, v_line.item_name_snapshot),
        'itemCategory', initcap(coalesce(v_line.item_category_snapshot, v_item.category, v_line.line_kind)),
        'lotId', (v_receive_result ->> 'lot_id')::uuid,
        'containerId', (v_receive_result ->> 'container_id')::uuid,
        'lotNumber', coalesce(v_line.supplier_lot_number, v_receive_result ->> 'internal_id'),
        'internalId', v_receive_result ->> 'internal_id',
        'concentration', nullif(btrim(v_line.concentration), ''),
        'quantity', v_line.received_count * v_line.quantity_per_unit,
        'unit', v_line.unit,
        'expiryDate', v_line.expiry_date,
        'locationName', coalesce(v_location_name, 'Quarantine / pending assignment'),
        'hazardTags', coalesce(v_item.hazard_groups, '{}'::text[]),
        'ghs', coalesce(v_item.ghs, '{}'::text[]),
        'serialNumber', null,
        'conditionState', 'new',
        'codeValue', concat('container:', (v_receive_result ->> 'container_id'))
      );

      insert into public.label_prints (
        item_id,
        lot_id,
        shipment_id,
        container_id,
        label_type,
        label_payload,
        template_version,
        printer_name,
        printed_by,
        user_name
      ) values (
        v_item_id,
        (v_receive_result ->> 'lot_id')::uuid,
        p_shipment_id,
        (v_receive_result ->> 'container_id')::uuid,
        'receiving',
        v_payload,
        'shipment-v1',
        nullif(btrim(coalesce(p_printer_name, v_shipment.printer_name, '')), ''),
        coalesce(p_actor_user_id, auth.uid()),
        coalesce(nullif(btrim(p_user_name), ''), v_shipment.received_by_name, 'System')
      );

      v_labels := v_labels || jsonb_build_array(v_payload);
      v_created_count := v_created_count + 1;
    else
      for v_unit in
        select *
        from public.receiving_line_units
        where line_id = v_line.id
        order by sequence, created_at, id
        for update
      loop
        v_effective_location_id := coalesce(v_unit.target_location_id, v_line.target_location_id);
        v_effective_label_state := coalesce(nullif(btrim(v_unit.label_state), ''), nullif(btrim(v_line.label_state), ''), 'verified');

        if nullif(btrim(coalesce(v_unit.proposed_internal_id, '')), '') is null then
          raise exception 'Every physical unit must have a proposed internal ID before commit';
        end if;

        if exists (
          select 1
          from public.material_containers
          where internal_id = nullif(btrim(v_unit.proposed_internal_id), '')
        ) then
          raise exception 'Internal ID % already exists in inventory', v_unit.proposed_internal_id;
        end if;

        if v_line.acceptance_status = 'accepted' then
          if v_effective_location_id is null then
            raise exception 'Accepted units must have a storage assignment before commit';
          end if;

          if v_effective_label_state = 'missing' then
            raise exception 'Accepted units must have a verified or draft label state before commit';
          end if;
        end if;

        select public.atomic_receive_inventory(
          p_item_id := v_item_id,
          p_quantity := v_line.quantity_per_unit,
          p_unit := v_line.unit,
          p_location_id := case when v_line.acceptance_status = 'quarantined' then null else v_effective_location_id end,
          p_lot_number := v_line.supplier_lot_number,
          p_expiry_date := v_line.expiry_date,
          p_notes := concat_ws(
            E'\n',
            nullif(btrim(v_line.notes), ''),
            format('Shipment %s / line %s / unit %s', p_shipment_id, v_line.id, v_unit.sequence)
          ),
          p_actor_user_id := coalesce(p_actor_user_id, auth.uid()),
          p_user_name := coalesce(nullif(btrim(p_user_name), ''), v_shipment.received_by_name, 'System'),
          p_internal_id := v_unit.proposed_internal_id,
          p_concentration := v_line.concentration,
          p_supplier_id := v_shipment.supplier_id,
          p_manufacturer := v_line.manufacturer,
          p_packaging := v_line.packaging,
          p_acceptance_status := v_line.acceptance_status,
          p_label_state := v_effective_label_state,
          p_responsible_department := coalesce(nullif(btrim(v_line.responsible_department), ''), nullif(btrim(v_shipment.responsible_department), ''), 'Science Department'),
          p_sds_url := v_line.sds_url
        ) into v_receive_result;

        update public.receiving_line_units
        set
          resulting_lot_id = (v_receive_result ->> 'lot_id')::uuid,
          resulting_container_id = (v_receive_result ->> 'container_id')::uuid,
          status = case when v_line.acceptance_status = 'quarantined' then 'quarantined' else 'committed' end
        where id = v_unit.id;

        update public.material_containers
        set
          serial_number = nullif(btrim(v_unit.serial_number), ''),
          condition_state = coalesce(nullif(btrim(v_unit.condition_state), ''), 'new')
        where id = (v_receive_result ->> 'container_id')::uuid;

        select name into v_location_name
        from public.locations
        where id = coalesce(v_effective_location_id, v_line.target_location_id);

        v_payload := jsonb_build_object(
          'templateKind', case when v_effective_kind = 'chemical' or lower(coalesce(v_item.category, '')) = 'reagent' then 'chemical' else 'equipment' end,
          'itemId', v_item_id,
          'itemName', coalesce(v_item.name, v_line.item_name_snapshot),
          'itemCategory', initcap(coalesce(v_line.item_category_snapshot, v_item.category, v_line.line_kind)),
          'lotId', (v_receive_result ->> 'lot_id')::uuid,
          'containerId', (v_receive_result ->> 'container_id')::uuid,
          'lotNumber', coalesce(v_line.supplier_lot_number, v_unit.proposed_internal_id),
          'internalId', v_unit.proposed_internal_id,
          'concentration', nullif(btrim(v_line.concentration), ''),
          'quantity', v_line.quantity_per_unit,
          'unit', v_line.unit,
          'expiryDate', v_line.expiry_date,
          'locationName', coalesce(v_location_name, 'Quarantine / pending assignment'),
          'hazardTags', coalesce(v_item.hazard_groups, '{}'::text[]),
          'ghs', coalesce(v_item.ghs, '{}'::text[]),
          'serialNumber', nullif(btrim(v_unit.serial_number), ''),
          'conditionState', coalesce(nullif(btrim(v_unit.condition_state), ''), 'new'),
          'codeValue', concat('container:', (v_receive_result ->> 'container_id'))
        );

        insert into public.label_prints (
          item_id,
          lot_id,
          shipment_id,
          container_id,
          label_type,
          label_payload,
          template_version,
          printer_name,
          printed_by,
          user_name
        ) values (
          v_item_id,
          (v_receive_result ->> 'lot_id')::uuid,
          p_shipment_id,
          (v_receive_result ->> 'container_id')::uuid,
          'receiving',
          v_payload,
          'shipment-v1',
          nullif(btrim(coalesce(p_printer_name, v_shipment.printer_name, '')), ''),
          coalesce(p_actor_user_id, auth.uid()),
          coalesce(nullif(btrim(p_user_name), ''), v_shipment.received_by_name, 'System')
        );

        v_labels := v_labels || jsonb_build_array(v_payload);
        v_created_count := v_created_count + 1;
      end loop;
    end if;

    update public.receiving_shipment_lines
    set status = case when v_line.acceptance_status = 'quarantined' then 'quarantined' else 'committed' end
    where id = v_line.id;

    if v_line.acceptance_status = 'quarantined' then
      v_shipment_status := 'partially_quarantined';
    end if;
  end loop;

  update public.receiving_shipments
  set
    status = v_shipment_status,
    printer_name = coalesce(nullif(btrim(coalesce(p_printer_name, '')), ''), printer_name),
    committed_at = now(),
    updated_at = now()
  where id = p_shipment_id;

  return jsonb_build_object(
    'success', true,
    'shipment_id', p_shipment_id,
    'status', v_shipment_status,
    'created_count', v_created_count,
    'labels', v_labels,
    'message', 'Shipment received successfully'
  );
end;
$receiving_workflow_atomic_receive_shipment$;
