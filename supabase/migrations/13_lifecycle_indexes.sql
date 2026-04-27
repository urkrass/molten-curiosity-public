-- Migration 13: Lifecycle indexes and active lot performance
-- Purpose: Add indexes that depend on lifecycle columns (post-migration 10)

-- Ensure pg_trgm exists for trigram searches
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Inventory lifecycle status
CREATE INDEX IF NOT EXISTS idx_inventory_status
  ON public.inventory(status);

-- Lots lifecycle status
CREATE INDEX IF NOT EXISTS idx_lots_lifecycle_status
  ON public.lots(lifecycle_status);

-- Active lots by item
CREATE INDEX IF NOT EXISTS idx_lots_item_lifecycle
  ON public.lots(item_id, lifecycle_status)
  WHERE deleted_at IS NULL;

-- Expiry tracking for active lifecycle lots
CREATE INDEX IF NOT EXISTS idx_lots_expiry_lifecycle
  ON public.lots(expiry_at)
  WHERE expiry_at IS NOT NULL AND lifecycle_status = 'active' AND deleted_at IS NULL;

-- Lot trash view
CREATE INDEX IF NOT EXISTS idx_lots_deleted_at
  ON public.lots(deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

-- Active lots by location
CREATE INDEX IF NOT EXISTS idx_lots_location_active
  ON public.lots(location_id)
  WHERE lifecycle_status = 'active' AND deleted_at IS NULL;

-- Active lots by location with quantity (for grouped totals)
CREATE INDEX IF NOT EXISTS idx_lots_location_active_quantity
  ON public.lots(location_id, quantity)
  WHERE lifecycle_status = 'active' AND deleted_at IS NULL;

-- Active lots by item/location for reporting
CREATE INDEX IF NOT EXISTS idx_lots_item_location_active
  ON public.lots(item_id, location_id)
  WHERE lifecycle_status = 'active' AND deleted_at IS NULL;

-- Active lot number trigram search
CREATE INDEX IF NOT EXISTS idx_lots_lot_number_active_trgm
  ON public.lots USING gin (lot_number gin_trgm_ops)
  WHERE lot_number IS NOT NULL AND lifecycle_status = 'active' AND deleted_at IS NULL;

-- Expiry lookup with item join
CREATE INDEX IF NOT EXISTS idx_lots_expiry_item_active
  ON public.lots(expiry_at, item_id)
  WHERE expiry_at IS NOT NULL AND lifecycle_status = 'active' AND deleted_at IS NULL;

-- Low stock ordering ratio
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock_ratio
  ON public.inventory ((quantity / NULLIF(min_stock, 0)))
  WHERE quantity < min_stock AND deleted_at IS NULL AND min_stock > 0;

-- Recent activity feed (covering index)
CREATE INDEX IF NOT EXISTS idx_activity_logs_feed
  ON public.activity_logs(timestamp DESC)
  INCLUDE (id, action, entity_type, entity_id, user_name, reason);

-- Recent waste feed (covering index)
CREATE INDEX IF NOT EXISTS idx_waste_logs_recent
  ON public.waste_logs(log_date DESC)
  INCLUDE (id, item_name, disposal_method, quantity, unit, log_date);

-- Waste aggregation by method (covering index)
CREATE INDEX IF NOT EXISTS idx_waste_logs_disposal_method_qty
  ON public.waste_logs(disposal_method)
  INCLUDE (quantity);
