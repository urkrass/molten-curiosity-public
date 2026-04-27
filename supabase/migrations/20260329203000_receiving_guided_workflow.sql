alter table public.receiving_shipments
  add column if not exists current_step text not null default 'arrival',
  add column if not exists line_count integer not null default 0,
  add column if not exists unit_count integer not null default 0,
  add column if not exists blocker_count integer not null default 0,
  add column if not exists warning_count integer not null default 0,
  add column if not exists quarantine_count integer not null default 0;

update public.receiving_shipments
set status = 'in_progress'
where status = 'ready';

do $$
begin
  alter table public.receiving_shipments drop constraint if exists receiving_shipments_status_check;
  alter table public.receiving_shipments add constraint receiving_shipments_status_check
    check (status in ('draft', 'in_progress', 'needs_review', 'ready_to_receive', 'committed', 'partially_quarantined', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.receiving_shipments drop constraint if exists receiving_shipments_current_step_check;
  alter table public.receiving_shipments add constraint receiving_shipments_current_step_check
    check (current_step in ('arrival', 'lines', 'verify', 'units', 'review'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_receiving_shipments_workflow
  on public.receiving_shipments(status, current_step, updated_at desc);

create or replace function public.sync_receiving_shipment_rollup(target_shipment_id uuid)
returns void
language plpgsql
as $$
declare
  v_line_count integer := 0;
  v_unit_count integer := 0;
  v_quarantine_count integer := 0;
  v_line_blockers integer := 0;
  v_missing_ids integer := 0;
  v_missing_locations integer := 0;
  v_missing_labels integer := 0;
  v_safety_blockers integer := 0;
  v_blocker_count integer := 0;
  v_warning_count integer := 0;
  v_current_step text := 'arrival';
  v_existing_status text := 'draft';
  v_committed_at timestamptz;
  v_effective_status text := 'draft';
begin
  if target_shipment_id is null then
    return;
  end if;

  select current_step, status, committed_at
  into v_current_step, v_existing_status, v_committed_at
  from public.receiving_shipments
  where id = target_shipment_id;

  with lines as (
    select
      l.*,
      lower(coalesce(nullif(btrim(l.line_kind), ''), nullif(btrim(l.item_category_snapshot), ''), nullif(btrim(l.draft_item_payload ->> 'category'), ''), lower(coalesce(i.category, 'chemical')))) as effective_kind,
      coalesce(
        nullif(btrim(l.sds_url), ''),
        nullif(btrim(l.draft_item_payload ->> 'sds_url'), ''),
        nullif(btrim(l.draft_item_payload ->> 'sdsUrl'), ''),
        nullif(btrim(i.sds_url), '')
      ) as effective_sds
    from public.receiving_shipment_lines l
    left join public.inventory i on i.id = l.item_id
    where l.shipment_id = target_shipment_id
  ),
  line_rollup as (
    select
      count(*)::integer as line_count,
      coalesce(sum(received_count), 0)::integer as unit_count,
      count(*) filter (where acceptance_status = 'quarantined')::integer as quarantine_count,
      (
        count(*) filter (where status <> 'draft' and item_id is null and nullif(btrim(coalesce(draft_item_payload ->> 'name', '')), '') is null) +
        count(*) filter (where status <> 'draft' and received_count < 1) +
        count(*) filter (where status <> 'draft' and quantity_per_unit <= 0) +
        count(*) filter (where status <> 'draft' and nullif(btrim(coalesce(unit, '')), '') is null) +
        count(*) filter (
          where status <> 'draft'
            and effective_kind in ('chemical', 'reagent')
            and effective_sds is null
        ) +
        count(*) filter (
          where status <> 'draft' and (
            select count(*)
            from public.receiving_line_units u
            where u.line_id = lines.id
          ) <> received_count
        )
      )::integer as line_blockers,
      count(*) filter (
        where status <> 'draft'
          and effective_kind in ('chemical', 'reagent')
          and effective_sds is null
      )::integer as safety_blockers
    from lines
  ),
  unit_rollup as (
    select
      count(*) filter (
        where l.status <> 'draft'
          and l.acceptance_status = 'accepted'
          and nullif(btrim(coalesce(u.proposed_internal_id, '')), '') is null
      )::integer as missing_ids,
      count(*) filter (
        where l.status <> 'draft'
          and l.acceptance_status = 'accepted'
          and coalesce(u.target_location_id, l.target_location_id) is null
      )::integer as missing_locations,
      count(*) filter (
        where l.status <> 'draft'
          and l.acceptance_status = 'accepted'
          and coalesce(nullif(btrim(coalesce(u.label_state, l.label_state, '')), ''), 'missing') = 'missing'
      )::integer as missing_labels
    from lines l
    left join public.receiving_line_units u on u.line_id = l.id
  )
  select
    line_rollup.line_count,
    line_rollup.unit_count,
    line_rollup.quarantine_count,
    line_rollup.line_blockers,
    unit_rollup.missing_ids,
    unit_rollup.missing_locations,
    unit_rollup.missing_labels,
    line_rollup.safety_blockers
  into
    v_line_count,
    v_unit_count,
    v_quarantine_count,
    v_line_blockers,
    v_missing_ids,
    v_missing_locations,
    v_missing_labels,
    v_safety_blockers
  from line_rollup
  cross join unit_rollup;

  v_blocker_count := coalesce(v_line_blockers, 0) + coalesce(v_missing_ids, 0) + coalesce(v_missing_locations, 0) + coalesce(v_missing_labels, 0);
  v_warning_count := coalesce(v_quarantine_count, 0);

  if v_committed_at is not null or v_existing_status in ('committed', 'partially_quarantined', 'cancelled') then
    if v_existing_status = 'committed' and v_quarantine_count > 0 then
      v_effective_status := 'partially_quarantined';
    else
      v_effective_status := v_existing_status;
    end if;
  elsif v_line_count = 0 then
    v_effective_status := 'draft';
  elsif v_quarantine_count > 0 or v_safety_blockers > 0 or (v_current_step = 'review' and v_blocker_count > 0) then
    v_effective_status := 'needs_review';
  elsif v_current_step = 'review' and v_blocker_count = 0 then
    v_effective_status := 'ready_to_receive';
  else
    v_effective_status := 'in_progress';
  end if;

  update public.receiving_shipments
  set
    line_count = coalesce(v_line_count, 0),
    unit_count = coalesce(v_unit_count, 0),
    blocker_count = coalesce(v_blocker_count, 0),
    warning_count = coalesce(v_warning_count, 0),
    quarantine_count = coalesce(v_quarantine_count, 0),
    status = v_effective_status,
    updated_at = now()
  where id = target_shipment_id;
end;
$$;

create or replace function public.sync_receiving_shipment_on_self_update()
returns trigger
language plpgsql
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  perform public.sync_receiving_shipment_rollup(new.id);
  return new;
end;
$$;

drop trigger if exists receiving_shipments_sync_rollup on public.receiving_shipments;
create trigger receiving_shipments_sync_rollup
  after insert or update of current_step, status, committed_at on public.receiving_shipments
  for each row execute function public.sync_receiving_shipment_on_self_update();

create or replace function public.touch_receiving_shipment_from_children()
returns trigger
language plpgsql
as $$
declare
  v_shipment_id uuid;
  v_line_id uuid;
begin
  if tg_table_name = 'receiving_shipment_lines' then
    v_shipment_id := coalesce(new.shipment_id, old.shipment_id);
  else
    v_line_id := coalesce(new.line_id, old.line_id);
    select shipment_id into v_shipment_id
    from public.receiving_shipment_lines
    where id = v_line_id;
  end if;

  perform public.sync_receiving_shipment_rollup(v_shipment_id);
  return null;
end;
$$;

do $$
declare
  v_shipment_id uuid;
begin
  for v_shipment_id in
    select id from public.receiving_shipments
  loop
    perform public.sync_receiving_shipment_rollup(v_shipment_id);
  end loop;
end $$;
