-- Migration 10: Inventory + Lots lifecycle and sync
-- Purpose: Add lifecycle status, trash fields, and keep inventory totals in sync with lots

-- ========================================================
-- INVENTORY lifecycle fields
-- ========================================================

ALTER TABLE public.inventory
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS disposed_at timestamptz;

UPDATE public.inventory
SET status = 'active'
WHERE status IS NULL;

ALTER TABLE public.inventory
  ALTER COLUMN status SET NOT NULL;

ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS inventory_status_check;

ALTER TABLE public.inventory
  ADD CONSTRAINT inventory_status_check
    CHECK (status IN ('active', 'archived', 'disposed'));

-- ========================================================
-- LOTS lifecycle fields
-- ========================================================

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS lifecycle_status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS disposition text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS disposed_at timestamptz;

UPDATE public.lots
SET lifecycle_status = CASE
    WHEN status IN ('consumed', 'expired', 'disposed') THEN 'disposed'
    ELSE 'active'
  END
WHERE lifecycle_status IS NULL;

UPDATE public.lots
SET disposition = CASE
    WHEN status IN ('consumed', 'expired', 'disposed') THEN status
    ELSE NULL
  END
WHERE disposition IS NULL;

ALTER TABLE public.lots
  ALTER COLUMN lifecycle_status SET NOT NULL;

ALTER TABLE public.lots
  DROP CONSTRAINT IF EXISTS lots_lifecycle_status_check;

ALTER TABLE public.lots
  ADD CONSTRAINT lots_lifecycle_status_check
    CHECK (lifecycle_status IN ('active', 'archived', 'disposed'));

ALTER TABLE public.lots
  DROP CONSTRAINT IF EXISTS lots_disposition_check;

ALTER TABLE public.lots
  ADD CONSTRAINT lots_disposition_check
    CHECK (disposition IS NULL OR disposition IN ('consumed', 'expired', 'disposed'));

ALTER TABLE public.lots
  DROP CONSTRAINT IF EXISTS lots_disposition_required;

ALTER TABLE public.lots
  ADD CONSTRAINT lots_disposition_required
    CHECK (lifecycle_status <> 'disposed' OR disposition IS NOT NULL);

-- ========================================================
-- Inventory totals sync from lots
-- ========================================================

create or replace function public.recalculate_inventory_from_lots(target_item_id uuid)
returns void as $$
begin
  update public.inventory i
  set quantity = coalesce(agg.total_quantity, 0),
      expiry_date = agg.min_expiry
  from (
    select
      item_id,
      sum(quantity) as total_quantity,
      min(expiry_at) as min_expiry
    from public.lots
    where item_id = target_item_id
      and lifecycle_status = 'active'
      and deleted_at is null
    group by item_id
  ) agg
  where i.id = target_item_id;

  if not found then
    update public.inventory
    set quantity = 0,
        expiry_date = null
    where id = target_item_id;
  end if;
end;
$$ language plpgsql;

create or replace function public.refresh_inventory_from_lots()
returns trigger as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalculate_inventory_from_lots(old.item_id);
  else
    perform public.recalculate_inventory_from_lots(new.item_id);
    if tg_op = 'UPDATE' and new.item_id <> old.item_id then
      perform public.recalculate_inventory_from_lots(old.item_id);
    end if;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists lots_inventory_refresh on public.lots;
create trigger lots_inventory_refresh
  after insert or update or delete on public.lots
  for each row execute function public.refresh_inventory_from_lots();

-- Backfill inventory totals from lots
do $$
declare
  rec record;
begin
  for rec in select id from public.inventory loop
    perform public.recalculate_inventory_from_lots(rec.id);
  end loop;
end $$;
