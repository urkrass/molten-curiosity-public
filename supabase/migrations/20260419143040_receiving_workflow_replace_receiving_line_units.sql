create or replace function public.replace_receiving_line_units(
  p_line_id uuid,
  p_units jsonb default '[]'::jsonb
)
returns setof public.receiving_line_units
language plpgsql
security definer
set search_path = public
as $receiving_workflow_replace_units$
declare
  v_line record;
  v_actor_user_id uuid := auth.uid();
begin
  if p_line_id is null then
    raise exception 'Receiving line ID is required';
  end if;

  if not public.is_lab_material_staff(v_actor_user_id) then
    raise exception 'Only lab staff may update receiving units';
  end if;

  select * into v_line
  from public.receiving_shipment_lines
  where id = p_line_id
  for update;

  if v_line.id is null then
    raise exception 'Receiving line not found';
  end if;

  delete from public.receiving_line_units
  where line_id = p_line_id;

  if jsonb_typeof(coalesce(p_units, '[]'::jsonb)) <> 'array' then
    raise exception 'Receiving units payload must be an array';
  end if;

  insert into public.receiving_line_units (
    line_id,
    sequence,
    proposed_internal_id,
    serial_number,
    label_state,
    condition_state,
    target_location_id,
    status
  )
  select
    p_line_id,
    coalesce(unit_row.sequence, 0),
    nullif(btrim(unit_row.proposed_internal_id), ''),
    nullif(btrim(unit_row.serial_number), ''),
    coalesce(nullif(btrim(unit_row.label_state), ''), 'verified'),
    coalesce(nullif(btrim(unit_row.condition_state), ''), 'new'),
    unit_row.target_location_id,
    coalesce(nullif(btrim(unit_row.status), ''), 'draft')
  from jsonb_to_recordset(coalesce(p_units, '[]'::jsonb)) as unit_row(
    sequence integer,
    proposed_internal_id text,
    serial_number text,
    label_state text,
    condition_state text,
    target_location_id uuid,
    status text
  );

  return query
  select *
  from public.receiving_line_units
  where line_id = p_line_id
  order by sequence, created_at, id;
end;
$receiving_workflow_replace_units$;
