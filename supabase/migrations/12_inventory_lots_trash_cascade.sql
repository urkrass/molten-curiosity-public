-- Migration 12: Inventory/Lots trash cascade
-- Purpose: Keep lot deleted_at in sync when an item is trashed/restored

create or replace function public.sync_lots_deleted_at_from_inventory()
returns trigger as $$
begin
  update public.lots
  set deleted_at = new.deleted_at
  where item_id = new.id
    and lifecycle_status <> 'disposed'
    and deleted_at is distinct from new.deleted_at;

  return null;
end;
$$ language plpgsql;

drop trigger if exists inventory_lots_deleted_at_sync on public.inventory;
create trigger inventory_lots_deleted_at_sync
  after update of deleted_at on public.inventory
  for each row
  when (old.deleted_at is distinct from new.deleted_at)
  execute function public.sync_lots_deleted_at_from_inventory();
