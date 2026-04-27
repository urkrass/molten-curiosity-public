-- Migration 05: Add Constraints for Data Integrity
-- Purpose: Add missing NOT NULL, CHECK, UNIQUE constraints and proper FK cascade rules

-- ========================================================
-- PROFILES Table Constraints
-- ========================================================

-- Ensure email is unique (if not already enforced by auth.users)
DO $$ BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_email_unique;
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_email_unique UNIQUE (email);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Add role check constraint
DO $$ BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
    CHECK (role::text IN ('master_admin', 'admin', 'lab_tech', 'lab_technician', 'director', 'teacher', 'student'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.profiles
  ALTER COLUMN role SET NOT NULL;

-- ========================================================
-- LOCATIONS Table Constraints
-- ========================================================

-- Ensure name is NOT NULL and UNIQUE
ALTER TABLE public.locations 
  ALTER COLUMN name SET NOT NULL;

ALTER TABLE public.locations
  DROP CONSTRAINT IF EXISTS locations_name_unique;

ALTER TABLE public.locations
  ADD CONSTRAINT locations_name_unique UNIQUE (name);

-- Add type check constraint (UI uses `type`)
ALTER TABLE public.locations
  DROP CONSTRAINT IF EXISTS locations_storage_type_check;

ALTER TABLE public.locations
  DROP CONSTRAINT IF EXISTS locations_type_check;

ALTER TABLE public.locations
  ADD CONSTRAINT locations_type_check
    CHECK (
      type IS NULL OR
      lower(type) IN ('cabinet', 'shelf', 'fridge', 'bin', 'bench', 'room', 'cupboard', 'safety cabinet', 'waste_store', 'drum')
    );

-- ========================================================
-- INVENTORY Table Constraints
-- ========================================================

-- Ensure critical fields are NOT NULL
ALTER TABLE public.inventory 
  ALTER COLUMN name SET NOT NULL,
  ALTER COLUMN category SET NOT NULL;

-- Add category check constraint (case-insensitive for UI)
ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS inventory_category_check;

ALTER TABLE public.inventory
  ADD CONSTRAINT inventory_category_check
    CHECK (lower(category) IN ('reagent', 'glassware', 'equipment', 'disposable'));

-- Ensure quantity and min_stock are non-negative
ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS inventory_quantity_non_negative;

ALTER TABLE public.inventory
  ADD CONSTRAINT inventory_quantity_non_negative
    CHECK (quantity >= 0);

ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS inventory_min_stock_non_negative;

ALTER TABLE public.inventory
  ADD CONSTRAINT inventory_min_stock_non_negative
    CHECK (min_stock >= 0);

-- ========================================================
-- LOTS Table Constraints
-- ========================================================

-- Ensure critical fields are NOT NULL
ALTER TABLE public.lots 
  ALTER COLUMN item_id SET NOT NULL,
  ALTER COLUMN quantity SET NOT NULL;

-- Add status check constraint
DO $$ BEGIN
  ALTER TABLE public.lots ADD CONSTRAINT lots_status_check 
    CHECK (status IN ('active', 'consumed', 'disposed', 'expired'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Ensure quantity is non-negative
DO $$ BEGIN
  ALTER TABLE public.lots ADD CONSTRAINT lots_quantity_non_negative 
    CHECK (quantity >= 0);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Set proper FK cascade rules
ALTER TABLE public.lots 
  DROP CONSTRAINT IF EXISTS lots_item_id_fkey,
  ADD CONSTRAINT lots_item_id_fkey 
    FOREIGN KEY (item_id) REFERENCES public.inventory(id) ON DELETE CASCADE;

ALTER TABLE public.lots 
  DROP CONSTRAINT IF EXISTS lots_location_id_fkey,
  ADD CONSTRAINT lots_location_id_fkey 
    FOREIGN KEY (location_id) REFERENCES public.locations(id) ON DELETE SET NULL;

-- Inventory preferred location FK
ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS inventory_location_id_fkey,
  ADD CONSTRAINT inventory_location_id_fkey
    FOREIGN KEY (location_id) REFERENCES public.locations(id) ON DELETE SET NULL;

-- ========================================================
-- SDS_DOCS Table Constraints
-- ========================================================

-- Set proper FK cascade rule (if SDS doc's item is deleted, remove the SDS doc too)
ALTER TABLE public.sds_docs 
  DROP CONSTRAINT IF EXISTS sds_docs_item_id_fkey,
  ADD CONSTRAINT sds_docs_item_id_fkey 
    FOREIGN KEY (item_id) REFERENCES public.inventory(id) ON DELETE CASCADE;

-- ========================================================
-- WASTE_LOGS Table Constraints
-- ========================================================

-- Allow either item_name or waste_stream (UI uses waste_stream)
ALTER TABLE public.waste_logs
  ALTER COLUMN item_name DROP NOT NULL;

-- Ensure quantity and amount are non-negative
ALTER TABLE public.waste_logs
  DROP CONSTRAINT IF EXISTS waste_logs_quantity_non_negative;

ALTER TABLE public.waste_logs
  ADD CONSTRAINT waste_logs_quantity_non_negative
    CHECK (quantity IS NULL OR quantity >= 0);

ALTER TABLE public.waste_logs
  DROP CONSTRAINT IF EXISTS waste_logs_amount_non_negative;

ALTER TABLE public.waste_logs
  ADD CONSTRAINT waste_logs_amount_non_negative
    CHECK (amount IS NULL OR amount >= 0);

-- Ensure at least one identifying name exists
ALTER TABLE public.waste_logs
  DROP CONSTRAINT IF EXISTS waste_logs_name_present;

ALTER TABLE public.waste_logs
  ADD CONSTRAINT waste_logs_name_present
    CHECK (item_name IS NOT NULL OR waste_stream IS NOT NULL);

-- Waste container FK
ALTER TABLE public.waste_logs
  DROP CONSTRAINT IF EXISTS waste_logs_container_id_fkey,
  ADD CONSTRAINT waste_logs_container_id_fkey
    FOREIGN KEY (container_id) REFERENCES public.locations(id) ON DELETE SET NULL;

-- ========================================================
-- ACTIVITY_LOGS Table Constraints
-- ========================================================

-- Ensure action is always recorded
ALTER TABLE public.activity_logs 
  ALTER COLUMN action SET NOT NULL;

-- Add action type check constraint (case-insensitive, includes UI actions)
ALTER TABLE public.activity_logs
  DROP CONSTRAINT IF EXISTS activity_logs_action_check;

ALTER TABLE public.activity_logs
  ADD CONSTRAINT activity_logs_action_check
    CHECK (
      action IS NOT NULL AND
      lower(action) IN (
        'create', 'created', 'update', 'updated', 'delete', 'deleted',
        'move', 'moved', 'consume', 'consumed', 'dispose', 'disposed',
        'audit', 'restock', 'restocked', 'received',
        'added', 'archived', 'trashed', 'moved to trash', 'restored',
        'permanently deleted', 'emptied trash', 'quantity adjusted',
        'label printed'
      )
    );

-- Add entity_type check constraint
ALTER TABLE public.activity_logs
  DROP CONSTRAINT IF EXISTS activity_logs_entity_type_check;

ALTER TABLE public.activity_logs
  ADD CONSTRAINT activity_logs_entity_type_check
    CHECK (entity_type IN ('item', 'lot', 'location', 'waste', 'sds', 'profile') OR entity_type IS NULL);

-- ========================================================
-- Comments for Documentation
-- ========================================================

COMMENT ON COLUMN public.inventory.quantity IS 'Denormalized total quantity across all active lots for quick access';
COMMENT ON COLUMN public.inventory.expiry_date IS 'Denormalized earliest expiry date across all lots for quick filtering';
COMMENT ON CONSTRAINT lots_status_check ON public.lots IS 'Lot lifecycle: active (in use), consumed (depleted), disposed (waste), expired (past shelf life)';
