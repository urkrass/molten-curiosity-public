-- Migration 06: Add Performance Indexes
-- Purpose: Optimize common query patterns for large school lab scale

-- ========================================================
-- Enable pg_trgm extension for text search
-- ========================================================

-- Required for trigram text search (idx_inventory_name_trgm)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ========================================================
-- INVENTORY Table Indexes
-- ========================================================

-- Search by name (case-insensitive search support)
CREATE INDEX IF NOT EXISTS idx_inventory_name 
  ON public.inventory(name);

-- Text search index for advanced search
CREATE INDEX IF NOT EXISTS idx_inventory_name_trgm 
  ON public.inventory USING gin(name gin_trgm_ops);

-- Category filtering
CREATE INDEX IF NOT EXISTS idx_inventory_category 
  ON public.inventory(category);

-- Preferred storage lookup
CREATE INDEX IF NOT EXISTS idx_inventory_location_id
  ON public.inventory(location_id);

-- Active items only (exclude trash)
CREATE INDEX IF NOT EXISTS idx_inventory_active_name
  ON public.inventory(name)
  WHERE deleted_at IS NULL;

-- Trash view (deleted items)
CREATE INDEX IF NOT EXISTS idx_inventory_deleted_at
  ON public.inventory(deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

-- Low stock detection (partial index for efficiency)
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock 
  ON public.inventory(quantity, min_stock) 
  WHERE quantity < min_stock AND deleted_at IS NULL;

-- Expiry tracking (partial index for items with expiry)
CREATE INDEX IF NOT EXISTS idx_inventory_expiry 
  ON public.inventory(expiry_date) 
  WHERE expiry_date IS NOT NULL AND deleted_at IS NULL;

-- ========================================================
-- LOTS Table Indexes
-- ========================================================

-- Join optimization: lots by item
CREATE INDEX IF NOT EXISTS idx_lots_item_id 
  ON public.lots(item_id);

-- Location view: all lots in a location
CREATE INDEX IF NOT EXISTS idx_lots_location_id 
  ON public.lots(location_id);

-- Status filtering (active vs consumed/disposed)
CREATE INDEX IF NOT EXISTS idx_lots_status 
  ON public.lots(status);

-- Expiry tracking for active lots only
CREATE INDEX IF NOT EXISTS idx_lots_expiry_active 
  ON public.lots(expiry_at) 
  WHERE expiry_at IS NOT NULL AND status = 'active';

-- Composite index for location + status (common filter combination)
CREATE INDEX IF NOT EXISTS idx_lots_location_status 
  ON public.lots(location_id, status);

-- Lot number search (if lot tracking is used)
CREATE INDEX IF NOT EXISTS idx_lots_lot_number 
  ON public.lots(lot_number) 
  WHERE lot_number IS NOT NULL;

-- Lot number fuzzy search
CREATE INDEX IF NOT EXISTS idx_lots_lot_number_trgm
  ON public.lots USING gin (lot_number gin_trgm_ops)
  WHERE lot_number IS NOT NULL;

-- ========================================================
-- LOCATIONS Table Indexes
-- ========================================================

-- Name search
CREATE INDEX IF NOT EXISTS idx_locations_name 
  ON public.locations(name);

-- Type filtering
CREATE INDEX IF NOT EXISTS idx_locations_type 
  ON public.locations(type);

-- Hierarchy navigation (child -> parent)
CREATE INDEX IF NOT EXISTS idx_locations_parent_id 
  ON public.locations(parent_id) 
  WHERE parent_id IS NOT NULL;

-- ========================================================
-- ACTIVITY_LOGS Table Indexes
-- ========================================================

-- Recent activity (most common query)
CREATE INDEX IF NOT EXISTS idx_activity_logs_timestamp 
  ON public.activity_logs(timestamp DESC);

-- Filter by action type
CREATE INDEX IF NOT EXISTS idx_activity_logs_action 
  ON public.activity_logs(action);

-- Entity lookup (e.g., "show me all logs for this item")
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity 
  ON public.activity_logs(entity_type, entity_id);

-- Actor lookup (audit trail by user)
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor 
  ON public.activity_logs(actor_user_id) 
  WHERE actor_user_id IS NOT NULL;

-- Composite index for common filter (entity + timestamp)
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_time 
  ON public.activity_logs(entity_id, timestamp DESC) 
  WHERE entity_id IS NOT NULL;

-- ========================================================
-- WASTE_LOGS Table Indexes
-- ========================================================

-- Recent waste entries
CREATE INDEX IF NOT EXISTS idx_waste_logs_date 
  ON public.waste_logs(date DESC);

-- Recent waste entries (UI field)
CREATE INDEX IF NOT EXISTS idx_waste_logs_log_date
  ON public.waste_logs(log_date DESC);

-- Lot reference (join optimization)
CREATE INDEX IF NOT EXISTS idx_waste_logs_lot_id 
  ON public.waste_logs(lot_id) 
  WHERE lot_id IS NOT NULL;

-- Waste container lookup
CREATE INDEX IF NOT EXISTS idx_waste_logs_container_id
  ON public.waste_logs(container_id)
  WHERE container_id IS NOT NULL;

-- Handler tracking
CREATE INDEX IF NOT EXISTS idx_waste_logs_handler 
  ON public.waste_logs(handler_user_id) 
  WHERE handler_user_id IS NOT NULL;

-- Disposal method analysis
CREATE INDEX IF NOT EXISTS idx_waste_logs_disposal_method 
  ON public.waste_logs(disposal_method);

-- ========================================================
-- SDS_DOCS Table Indexes
-- ========================================================

-- Item lookup (join optimization)
CREATE INDEX IF NOT EXISTS idx_sds_docs_item_id 
  ON public.sds_docs(item_id);

-- Revision date for compliance checks
CREATE INDEX IF NOT EXISTS idx_sds_docs_revision_date 
  ON public.sds_docs(revision_date DESC) 
  WHERE revision_date IS NOT NULL;

-- ========================================================
-- PROFILES Table Indexes
-- ========================================================

-- Role filtering (e.g., "list all admins")
CREATE INDEX IF NOT EXISTS idx_profiles_role 
  ON public.profiles(role);

-- ========================================================
-- Index Usage Comments
-- ========================================================

COMMENT ON INDEX idx_inventory_low_stock IS 'Partial index for quick low stock alerts';
COMMENT ON INDEX idx_lots_expiry_active IS 'Partial index for expiry warnings on active lots only';
COMMENT ON INDEX idx_activity_logs_timestamp IS 'Supports ORDER BY timestamp DESC for recent activity feeds';
