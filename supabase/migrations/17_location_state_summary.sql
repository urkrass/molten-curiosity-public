-- Migration 17: Location state summary
-- Purpose: Fast storeroom grid + location highlights

create or replace view public.location_state_summary as
with active_lots as (
  select
    l.id as location_id,
    lot.id as lot_id,
    i.id as item_id,
    lot.quantity,
    lot.expiry_at,
    i.low_stock,
    i.hazard_groups,
    i.ghs
  from public.locations l
  left join public.lots lot
    on lot.location_id = l.id
    and lot.lifecycle_status = 'active'
    and lot.deleted_at is null
  left join public.inventory i
    on i.id = lot.item_id
    and i.deleted_at is null
    and i.status = 'active'
),
base_summary as (
  select
    location_id,
    count(distinct case when item_id is not null then item_id end) as item_count,
    count(case when item_id is not null then lot_id end) as lot_count,
    coalesce(sum(case when item_id is not null then quantity else 0 end), 0) as total_quantity,
    count(distinct case when low_stock = true then item_id end) as low_stock_item_count,
    count(case when item_id is not null and expiry_at is not null and expiry_at < current_date then 1 end) as expired_lot_count,
    count(case when item_id is not null and expiry_at is not null
          and expiry_at >= current_date
          and expiry_at <= current_date + interval '30 days'
      then 1 end) as expiring_lot_count,
    min(case when item_id is not null then expiry_at end) as next_expiry_at
  from active_lots
  group by location_id
),
hazard_summary as (
  select
    location_id,
    array_remove(array_agg(distinct hazard), null) as hazard_groups
  from active_lots
  left join lateral unnest(coalesce(hazard_groups, ARRAY[]::text[])) as hazard on true
  group by location_id
),
ghs_summary as (
  select
    location_id,
    array_remove(array_agg(distinct ghs_code), null) as ghs_codes
  from active_lots
  left join lateral jsonb_array_elements_text(coalesce(to_jsonb(ghs), '[]'::jsonb)) as ghs_code on true
  group by location_id
)
select
  l.id as location_id,
  l.name as location_name,
  l.type,
  l.storage_type,
  l.room,
  l.cabinet,
  l.shelf,
  l.label,
  l.layout,
  l.constraints,
  l.created_at,
  coalesce(base_summary.item_count, 0) as item_count,
  coalesce(base_summary.lot_count, 0) as lot_count,
  coalesce(base_summary.total_quantity, 0) as total_quantity,
  coalesce(hazard_summary.hazard_groups, ARRAY[]::text[]) as hazard_groups,
  coalesce(ghs_summary.ghs_codes, ARRAY[]::text[]) as ghs_codes,
  coalesce(base_summary.low_stock_item_count, 0) as low_stock_item_count,
  coalesce(base_summary.expired_lot_count, 0) as expired_lot_count,
  coalesce(base_summary.expiring_lot_count, 0) as expiring_lot_count,
  base_summary.next_expiry_at
from public.locations l
left join base_summary on base_summary.location_id = l.id
left join hazard_summary on hazard_summary.location_id = l.id
left join ghs_summary on ghs_summary.location_id = l.id;

grant select on public.location_state_summary to authenticated;
