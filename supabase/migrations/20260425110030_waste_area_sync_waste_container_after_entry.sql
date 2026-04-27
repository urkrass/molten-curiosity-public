
create or replace function public.sync_waste_container_after_entry()
returns trigger
language plpgsql
as $waste_area_sync_container_after_entry$
begin
  update public.waste_containers
  set
    first_waste_at = coalesce(first_waste_at, new.created_at, now()),
    accumulation_start = coalesce(accumulation_start, new.created_at, now()),
    hazard_groups = (
      select coalesce(array_agg(distinct lower(trim(hazard))), '{}'::text[])
      from (
        select unnest(coalesce(public.waste_containers.hazard_groups, '{}'::text[])) as hazard
        union all
        select unnest(coalesce(new.hazard_groups, '{}'::text[])) as hazard
      ) hazards
      where nullif(trim(hazard), '') is not null
    ),
    last_verified_by = coalesce(new.added_by, last_verified_by),
    last_verified_at = now()
  where id = new.container_id;

  return new;
end;
$waste_area_sync_container_after_entry$;
