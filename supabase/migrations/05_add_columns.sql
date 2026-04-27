-- Migration 05a: Add UI-aligned columns
-- Purpose: Align schema with frontend fields and seed scripts

-- ========================================================
-- PROFILES: Add missing profile fields
-- ========================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS avatar text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE role IS NULL) THEN
    UPDATE public.profiles SET role = 'student' WHERE role IS NULL;
  END IF;
END $$;

-- ========================================================
-- LOCATIONS: Add UI-friendly columns
-- ========================================================

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS type text,
  ADD COLUMN IF NOT EXISTS storage_type text,
  ADD COLUMN IF NOT EXISTS constraints jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS shelves integer,
  ADD COLUMN IF NOT EXISTS label text,
  ADD COLUMN IF NOT EXISTS layout jsonb DEFAULT '{}'::jsonb;

DO $$
BEGIN
  UPDATE public.locations
  SET type = storage_type
  WHERE type IS NULL AND storage_type IS NOT NULL;

  UPDATE public.locations
  SET storage_type = type
  WHERE storage_type IS NULL AND type IS NOT NULL;
  
  UPDATE public.locations
  SET label = name
  WHERE label IS NULL;
END $$;

-- ========================================================
-- INVENTORY: Add location_id, soft delete, SDS URL
-- ========================================================

ALTER TABLE public.inventory
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS unit text,
  ADD COLUMN IF NOT EXISTS min_stock numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantity numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hazard_groups text[],
  ADD COLUMN IF NOT EXISTS ghs text[],
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS location_id uuid,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS sds_url text;

UPDATE public.inventory
SET category = 'reagent'
WHERE category IS NULL;

-- Backfill location_id using legacy location name (if present)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'inventory'
      AND column_name = 'location'
  ) THEN
    UPDATE public.inventory i
    SET location_id = loc.id
    FROM public.locations loc
    WHERE i.location_id IS NULL
      AND i.location IS NOT NULL
      AND i.location = loc.name;
  END IF;
END $$;

-- Fallback to a default storage location when no legacy match exists
UPDATE public.inventory
SET location_id = (
  SELECT id FROM public.locations
  WHERE name IN ('General Storage A', 'Gen. Chem. Shelf A')
  ORDER BY name
  LIMIT 1
)
WHERE location_id IS NULL;

-- ========================================================
-- WASTE_LOGS: Add UI fields
-- ========================================================

ALTER TABLE public.waste_logs
  ADD COLUMN IF NOT EXISTS lot_id uuid,
  ADD COLUMN IF NOT EXISTS item_name text,
  ADD COLUMN IF NOT EXISTS quantity numeric,
  ADD COLUMN IF NOT EXISTS date timestamptz,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS hazard_groups text[],
  ADD COLUMN IF NOT EXISTS waste_stream text,
  ADD COLUMN IF NOT EXISTS amount numeric,
  ADD COLUMN IF NOT EXISTS unit text,
  ADD COLUMN IF NOT EXISTS disposal_method text,
  ADD COLUMN IF NOT EXISTS container_id uuid,
  ADD COLUMN IF NOT EXISTS handler_user_id uuid,
  ADD COLUMN IF NOT EXISTS log_date timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS notes text;

-- ========================================================
-- ACTIVITY_LOGS: Add missing columns
-- ========================================================

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS actor_user_id uuid,
  ADD COLUMN IF NOT EXISTS user_name text,
  ADD COLUMN IF NOT EXISTS action text,
  ADD COLUMN IF NOT EXISTS entity_type text,
  ADD COLUMN IF NOT EXISTS entity_id uuid,
  ADD COLUMN IF NOT EXISTS details text,
  ADD COLUMN IF NOT EXISTS timestamp timestamptz DEFAULT now();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'waste_logs'
      AND column_name = 'item_name'
  ) THEN
    UPDATE public.waste_logs
    SET waste_stream = item_name
    WHERE waste_stream IS NULL AND item_name IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'waste_logs'
      AND column_name = 'quantity'
  ) THEN
    UPDATE public.waste_logs
    SET amount = quantity
    WHERE amount IS NULL AND quantity IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'waste_logs'
      AND column_name = 'date'
  ) THEN
    UPDATE public.waste_logs
    SET log_date = date
    WHERE log_date IS NULL AND date IS NOT NULL;
  END IF;
END $$;
