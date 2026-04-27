
create or replace function public.validate_waste_container_area()
returns trigger
language plpgsql
as $waste_area_validate_container_area$
declare
  target_area public.waste_areas%rowtype;
  target_cell public.waste_area_cells%rowtype;
  v_previous_area_type text;
begin
  if new.waste_area_id is null then
    return new;
  end if;

  select *
  into target_area
  from public.waste_areas
  where id = new.waste_area_id;

  if not found then
    raise exception 'Unknown waste area %.', new.waste_area_id;
  end if;

  if target_area.status = 'blocked' then
    raise exception 'Blocked waste area cannot accept new containers.';
  end if;

  if new.waste_area_cell_id is not null then
    select *
    into target_cell
    from public.waste_area_cells
    where id = new.waste_area_cell_id;

    if not found then
      raise exception 'Unknown waste area compatibility cell %.', new.waste_area_cell_id;
    end if;

    if target_cell.waste_area_id <> target_area.id then
      raise exception 'Waste area compatibility cell does not belong to selected waste area.';
    end if;

    if target_cell.status = 'blocked' then
      raise exception 'Blocked waste area compatibility cell cannot accept containers.';
    end if;

    if cardinality(target_cell.allowed_waste_stream_ids) > 0
       and new.waste_stream_id is not null
       and not (new.waste_stream_id = any(target_cell.allowed_waste_stream_ids)) then
      raise exception 'Waste stream is not allowed in the selected compatibility cell.';
    end if;
  end if;

  if cardinality(target_area.allowed_waste_stream_ids) > 0
     and new.waste_stream_id is not null
     and not (new.waste_stream_id = any(target_area.allowed_waste_stream_ids)) then
    raise exception 'Waste stream is not allowed in the selected waste area.';
  end if;

  if target_area.location_id is not null then
    new.location_id := target_area.location_id;
    new.approved_location_id := target_area.location_id;
  end if;

  if new.status = 'closed' and target_area.area_type = 'local_accumulation' then
    raise exception 'Containers in satellite accumulation areas must transfer to central accumulation before closure.';
  end if;

  if tg_op = 'UPDATE' and old.waste_area_id is distinct from new.waste_area_id then
    select area_type
    into v_previous_area_type
    from public.waste_areas
    where id = old.waste_area_id;

    if target_area.area_type = 'central_storage'
       and coalesce(v_previous_area_type, '') <> 'central_storage'
       and new.central_accumulation_start is null then
      new.central_accumulation_start := now();
    end if;
  end if;

  return new;
end;
$waste_area_validate_container_area$;
