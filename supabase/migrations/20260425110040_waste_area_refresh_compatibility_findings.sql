
create or replace function public.refresh_waste_compatibility_findings(target_container_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $waste_area_refresh_compatibility_findings$
declare
  v_container public.waste_containers%rowtype;
  v_area public.waste_areas%rowtype;
  v_cell public.waste_area_cells%rowtype;
  v_hazards text[] := '{}'::text[];
  v_issue text;
  v_peer record;
  v_conflicts text[] := '{}'::text[];
begin
  select *
  into v_container
  from public.waste_containers
  where id = target_container_id;

  if v_container.id is null then
    return;
  end if;

  update public.storage_findings
  set status = 'resolved', resolved_at = now()
  where waste_container_id = target_container_id
    and finding_type = 'waste_incompatibility'
    and status = 'open';

  if v_container.status not in ('open', 'ready_for_pickup') then
    return;
  end if;

  select coalesce(array_agg(distinct lower(trim(hazard.value::text))), '{}'::text[])
  into v_hazards
  from unnest(coalesce(v_container.hazard_groups, '{}'::text[])) as hazard(value)
  where nullif(trim(hazard.value::text), '') is not null;

  if v_container.waste_area_id is not null then
    select *
    into v_area
    from public.waste_areas
    where id = v_container.waste_area_id;
  end if;

  if v_area.id is not null and v_area.status = 'blocked' then
    v_issue := 'Waste container is assigned to a blocked waste area.';
  elsif v_area.id is not null
    and cardinality(v_area.allowed_waste_stream_ids) > 0
    and v_container.waste_stream_id is not null
    and not (v_container.waste_stream_id = any(v_area.allowed_waste_stream_ids)) then
    v_issue := 'Waste container waste stream is not allowed in its waste area.';
  end if;

  if v_issue is null and v_container.waste_area_cell_id is not null then
    select *
    into v_cell
    from public.waste_area_cells
    where id = v_container.waste_area_cell_id;

    if v_cell.id is null then
      v_issue := 'Waste container is assigned to an unknown compatibility cell.';
    elsif v_cell.status = 'blocked' then
      v_issue := 'Waste container is assigned to a blocked compatibility cell.';
    elsif cardinality(v_cell.allowed_waste_stream_ids) > 0
      and v_container.waste_stream_id is not null
      and not (v_container.waste_stream_id = any(v_cell.allowed_waste_stream_ids)) then
      v_issue := 'Waste container waste stream is not allowed in its compatibility cell.';
    elsif cardinality(v_cell.allowed_hazard_groups) > 0
      and exists (
        select 1
        from unnest(v_hazards) as hazard(value)
        where not exists (
          select 1
          from unnest(v_cell.allowed_hazard_groups) as allowed(value)
          where lower(trim(allowed.value::text)) = hazard.value::text
        )
      ) then
      v_issue := 'Waste container hazard group is not allowed in its compatibility cell.';
    elsif exists (
      select 1
      from unnest(v_hazards) as hazard(value)
      join unnest(v_cell.incompatible_hazard_groups) as blocked(value)
        on lower(trim(blocked.value::text)) = hazard.value::text
    ) then
      v_issue := 'Waste container hazard group is explicitly incompatible with its compatibility cell.';
    end if;
  end if;

  if v_issue is null then
    for v_peer in
      select id, label, hazard_groups
      from public.waste_containers peer
      where peer.id <> v_container.id
        and peer.status in ('open', 'ready_for_pickup')
        and (
          (v_container.waste_area_cell_id is not null and peer.waste_area_cell_id = v_container.waste_area_cell_id)
          or (
            v_container.waste_area_cell_id is null
            and peer.waste_area_id = v_container.waste_area_id
            and peer.waste_area_cell_id is null
          )
        )
    loop
      select public.basic_hazard_conflicts(v_hazards, coalesce(v_peer.hazard_groups, '{}'::text[]))
      into v_conflicts;

      if coalesce(array_length(v_conflicts, 1), 0) > 0 then
        v_issue := format('Waste container is incompatible with %s in the same compatibility cell (%s).', coalesce(v_peer.label, 'another waste container'), v_conflicts[1]);
        exit;
      end if;
    end loop;
  end if;

  if v_issue is not null then
    perform public.record_open_storage_finding(
      null,
      target_container_id,
      null,
      null,
      coalesce(v_container.approved_location_id, v_container.location_id),
      'high',
      'waste_incompatibility',
      v_issue
    );
  end if;
end;
$waste_area_refresh_compatibility_findings$;
