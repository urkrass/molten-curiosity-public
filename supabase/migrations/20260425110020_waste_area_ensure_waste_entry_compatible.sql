
create or replace function public.ensure_waste_entry_compatible()
returns trigger
language plpgsql
as $waste_area_ensure_waste_entry_compatible$
declare
  target_container public.waste_containers%rowtype;
  target_area public.waste_areas%rowtype;
  target_cell public.waste_area_cells%rowtype;
  existing_hazards text[] := '{}'::text[];
  v_conflicts text[] := '{}'::text[];
begin
  select *
  into target_container
  from public.waste_containers
  where id = new.container_id
  for update;

  if target_container.id is null then
    raise exception 'Waste container not found.';
  end if;

  if target_container.status <> 'open' then
    raise exception 'Waste container must be open.';
  end if;

  if target_container.waste_area_id is not null then
    select *
    into target_area
    from public.waste_areas
    where id = target_container.waste_area_id;

    if target_area.status = 'blocked' then
      raise exception 'Blocked waste area cannot accept waste entries.';
    end if;
  end if;

  if target_container.waste_area_cell_id is not null then
    select *
    into target_cell
    from public.waste_area_cells
    where id = target_container.waste_area_cell_id;

    if target_cell.status = 'blocked' then
      raise exception 'Blocked waste area compatibility cell cannot accept waste entries.';
    end if;

    if cardinality(target_cell.allowed_hazard_groups) > 0
       and exists (
         select 1
         from unnest(coalesce(new.hazard_groups, '{}'::text[])) as hazard(value)
         where not exists (
           select 1
           from unnest(target_cell.allowed_hazard_groups) as allowed(value)
           where lower(trim(allowed.value::text)) = lower(trim(hazard.value::text))
         )
       ) then
      raise exception 'Waste hazard group is not allowed in this compatibility cell.';
    end if;

    if exists (
      select 1
      from unnest(coalesce(new.hazard_groups, '{}'::text[])) as hazard(value)
      join unnest(target_cell.incompatible_hazard_groups) as blocked(value)
        on lower(trim(blocked.value::text)) = lower(trim(hazard.value::text))
    ) then
      raise exception 'Waste hazard group is incompatible with this compatibility cell.';
    end if;
  end if;

  select coalesce(array_agg(distinct lower(trim(hazards.hazard))), '{}'::text[])
  into existing_hazards
  from (
    select unnest(coalesce(target_container.hazard_groups, '{}'::text[])) as hazard
    union all
    select unnest(coalesce(entry.hazard_groups, '{}'::text[])) as hazard
    from public.waste_entries entry
    where entry.container_id = new.container_id
    union all
    select unnest(coalesce(peer.hazard_groups, '{}'::text[])) as hazard
    from public.waste_containers peer
    where peer.id <> target_container.id
      and peer.status in ('open', 'ready_for_pickup')
      and (
        (target_container.waste_area_cell_id is not null and peer.waste_area_cell_id = target_container.waste_area_cell_id)
        or (
          target_container.waste_area_cell_id is null
          and peer.waste_area_id = target_container.waste_area_id
          and peer.waste_area_cell_id is null
        )
      )
  ) hazards
  where nullif(trim(hazards.hazard), '') is not null;

  select public.basic_hazard_conflicts(coalesce(new.hazard_groups, '{}'::text[]), existing_hazards)
  into v_conflicts;

  if coalesce(array_length(v_conflicts, 1), 0) > 0 then
    raise exception 'Waste entry is incompatible with existing container contents (%).', v_conflicts[1];
  end if;

  return new;
end;
$waste_area_ensure_waste_entry_compatible$;
