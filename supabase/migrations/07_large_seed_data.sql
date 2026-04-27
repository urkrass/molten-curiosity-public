-- Migration 07: Large Seed Data for School Lab Environment
-- Purpose: Create realistic dataset with 120+ items, 200-300 lots, activity logs, waste logs

-- Note: This seed data should be run AFTER migrations 01-06

-- ========================================================
-- STEP 1: Insert Locations (12 locations with hierarchy)
-- ========================================================

INSERT INTO public.locations (id, name, storage_type, type, parent_id, constraints) VALUES
-- Main Storage Room
('00000000-0000-0000-0000-000000000001', 'Main Storage Room', 'room', 'room', NULL, '{}'),

-- Safety Cabinets
('00000000-0000-0000-0000-000000000002', 'Acids Cabinet', 'cabinet', 'cabinet', '00000000-0000-0000-0000-000000000001', '{"allowed_hazards": ["acid", "corrosive"]}'),
('00000000-0000-0000-0000-000000000003', 'Flammables Cabinet', 'cabinet', 'cabinet', '00000000-0000-0000-0000-000000000001', '{"allowed_hazards": ["flammable"]}'),
('00000000-0000-0000-0000-000000000004', 'Bases Cabinet', 'cabinet', 'cabinet', '00000000-0000-0000-0000-000000000001', '{"allowed_hazards": ["base", "corrosive"]}'),
('00000000-0000-0000-0000-000000000005', 'Oxidizers Cabinet', 'cabinet', 'cabinet', '00000000-0000-0000-0000-000000000001', '{"allowed_hazards": ["oxidizer"]}'),

-- General Storage
('00000000-0000-0000-0000-000000000006', 'Gen. Chem. Shelf A', 'shelf', 'shelf', '00000000-0000-0000-0000-000000000001', '{}'),
('00000000-0000-0000-0000-000000000007', 'Gen. Chem. Shelf B', 'shelf', 'shelf', '00000000-0000-0000-0000-000000000001', '{}'),
('00000000-0000-0000-0000-000000000008', 'Gen. Chem. Shelf C', 'shelf', 'shelf', '00000000-0000-0000-0000-000000000001', '{}'),

-- Specialized Storage
('00000000-0000-0000-0000-000000000009', 'Glassware Cupboard 1', 'cabinet', 'cupboard', NULL, '{}'),
('00000000-0000-0000-0000-00000000000A', 'Glassware Cupboard 2', 'cabinet', 'cupboard', NULL, '{}'),
('00000000-0000-0000-0000-00000000000B', 'Equipment Storage', 'shelf', 'shelf', NULL, '{}'),
('00000000-0000-0000-0000-00000000000C', 'Prep Room Fridge', 'fridge', 'fridge', NULL, '{}'),
('00000000-0000-0000-0000-00000000000D', 'Teacher Demo Bench', 'bench', 'bench', NULL, '{}'),
('00000000-0000-0000-0000-00000000000E', 'Hazardous Waste Bin', 'bin', 'bin', NULL, '{}')

ON CONFLICT (name) DO NOTHING;

-- ========================================================
-- STEP 2: Insert Inventory Items (from initialData.js)
-- ========================================================

-- Using a temporary table to manage the seed data efficiently
CREATE TEMP TABLE temp_inventory AS
SELECT * FROM (VALUES
  -- Acids & Bases (UUIDs starting with 10...)
  ('10000000-0000-0000-0000-000000000001', 'Hydrochloric Acid 1M', 'reagent', ARRAY['corrosive'], 'L', 10),
  ('10000000-0000-0000-0000-000000000002', 'Hydrochloric Acid 0.1M', 'reagent', ARRAY['corrosive'], 'L', 10),
  ('10000000-0000-0000-0000-000000000003', 'Conc. Hydrochloric Acid', 'reagent', ARRAY['corrosive', 'toxic'], 'L', 5),
  ('10000000-0000-0000-0000-000000000004', 'Sulfuric Acid 0.5M', 'reagent', ARRAY['corrosive'], 'L', 10),
  ('10000000-0000-0000-0000-000000000005', 'Conc. Sulfuric Acid', 'reagent', ARRAY['corrosive'], 'L', 5),
  ('10000000-0000-0000-0000-000000000006', 'Nitric Acid 2M', 'reagent', ARRAY['corrosive', 'oxidizer'], 'L', 5),
  ('10000000-0000-0000-0000-000000000007', 'Acetic Acid 1M', 'reagent', ARRAY['irritant'], 'L', 10),
  ('10000000-0000-0000-0000-000000000008', 'Sodium Hydroxide 1M', 'reagent', ARRAY['corrosive'], 'L', 10),
  ('10000000-0000-0000-0000-000000000009', 'Sodium Hydroxide Pellets', 'reagent', ARRAY['corrosive'], 'kg', 5),
  ('10000000-0000-0000-0000-00000000000A', 'Ammonium Hydroxide', 'reagent', ARRAY['corrosive', 'toxic'], 'L', 5),
  ('10000000-0000-0000-0000-00000000000B', 'Calcium Hydroxide', 'reagent', ARRAY['irritant'], 'kg', 5),
  
  -- Salts & Solids (UUIDs starting with 11...)
  ('11000000-0000-0000-0000-000000000001', 'Sodium Chloride', 'reagent', ARRAY[]::text[], 'kg', 10),
  ('11000000-0000-0000-0000-000000000002', 'Copper(II) Sulfate Pentahydrate', 'reagent', ARRAY['toxic'], 'kg', 5),
  ('11000000-0000-0000-0000-000000000003', 'Copper(II) Oxide', 'reagent', ARRAY['harmful'], 'kg', 5),
  ('11000000-0000-0000-0000-000000000004', 'Zinc Powder', 'reagent', ARRAY['flammable'], 'kg', 3),
  ('11000000-0000-0000-0000-000000000005', 'Magnesium Ribbon', 'reagent', ARRAY['flammable'], 'kg', 3),
  ('11000000-0000-0000-0000-000000000006', 'Iron Filings', 'reagent', ARRAY[]::text[], 'kg', 10),
  ('11000000-0000-0000-0000-000000000007', 'Calcium Carbonate Chips', 'reagent', ARRAY[]::text[], 'kg', 10),
  ('11000000-0000-0000-0000-000000000008', 'Potassium Permanganate', 'reagent', ARRAY['oxidizer'], 'kg', 3),
  ('11000000-0000-0000-0000-000000000009', 'Potassium Iodide', 'reagent', ARRAY[]::text[], 'kg', 5),
  ('11000000-0000-0000-0000-00000000000A', 'Silver Nitrate', 'reagent', ARRAY['corrosive'], 'kg', 2),
  ('11000000-0000-0000-0000-00000000000B', 'Sodium Bicarbonate', 'reagent', ARRAY[]::text[], 'kg', 10),
  ('11000000-0000-0000-0000-00000000000C', 'Sodium Carbonate', 'reagent', ARRAY['irritant'], 'kg', 10),
  ('11000000-0000-0000-0000-00000000000D', 'Sodium Thiosulfate', 'reagent', ARRAY[]::text[], 'kg', 5),
  
  -- Solvents (UUIDs starting with 12...)
  ('12000000-0000-0000-0000-000000000001', 'Ethanol 95%', 'reagent', ARRAY['flammable'], 'L', 10),
  ('12000000-0000-0000-0000-000000000002', 'Methanol', 'reagent', ARRAY['flammable', 'toxic'], 'L', 5),
  ('12000000-0000-0000-0000-000000000003', 'Acetone', 'reagent', ARRAY['flammable'], 'L', 10),
  ('12000000-0000-0000-0000-000000000004', 'Propanol', 'reagent', ARRAY['flammable'], 'L', 5),
  ('12000000-0000-0000-0000-000000000005', 'Distilled Water', 'reagent', ARRAY[]::text[], 'L', 50),
  
  -- Glassware (UUIDs starting with 13...)
  ('13000000-0000-0000-0000-000000000001', 'Beaker 50mL', 'glassware', ARRAY[]::text[], 'pcs', 30),
  ('13000000-0000-0000-0000-000000000002', 'Beaker 100mL', 'glassware', ARRAY[]::text[], 'pcs', 40),
  ('13000000-0000-0000-0000-000000000003', 'Beaker 250mL', 'glassware', ARRAY[]::text[], 'pcs', 50),
  ('13000000-0000-0000-0000-000000000004', 'Beaker 500mL', 'glassware', ARRAY[]::text[], 'pcs', 35),
  ('13000000-0000-0000-0000-000000000005', 'Beaker 1000mL', 'glassware', ARRAY[]::text[], 'pcs', 25),
  ('13000000-0000-0000-0000-000000000006', 'Erlenmeyer Flask 100mL', 'glassware', ARRAY[]::text[], 'pcs', 30),
  ('13000000-0000-0000-0000-000000000007', 'Erlenmeyer Flask 250mL', 'glassware', ARRAY[]::text[], 'pcs', 35),
  ('13000000-0000-0000-0000-000000000008', 'Test Tube 16x150mm', 'glassware', ARRAY[]::text[], 'pcs', 100),
  ('13000000-0000-0000-0000-000000000009', 'Boiling Tube', 'glassware', ARRAY[]::text[], 'pcs', 60),
  ('13000000-0000-0000-0000-00000000000A', 'Measuring Cylinder 10mL', 'glassware', ARRAY[]::text[], 'pcs', 30),
  ('13000000-0000-0000-0000-00000000000B', 'Measuring Cylinder 50mL', 'glassware', ARRAY[]::text[], 'pcs', 25),
  ('13000000-0000-0000-0000-00000000000C', 'Measuring Cylinder 100mL', 'glassware', ARRAY[]::text[], 'pcs', 25),
  ('13000000-0000-0000-0000-00000000000D', 'Volumetric Flask 250mL', 'glassware', ARRAY[]::text[], 'pcs', 20),
  ('13000000-0000-0000-0000-00000000000E', 'Pipette 10mL', 'glassware', ARRAY[]::text[], 'pcs', 30),
  ('13000000-0000-0000-0000-00000000000F', 'Burette 50mL', 'glassware', ARRAY[]::text[], 'pcs', 15),
  
  -- Equipment (UUIDs starting with 14...)
  ('14000000-0000-0000-0000-000000000001', 'Bunsen Burner', 'equipment', ARRAY[]::text[], 'pcs', 15),
  ('14000000-0000-0000-0000-000000000002', 'Tripod Stand', 'equipment', ARRAY[]::text[], 'pcs', 15),
  ('14000000-0000-0000-0000-000000000003', 'Retort Stand', 'equipment', ARRAY[]::text[], 'pcs', 20),
  ('14000000-0000-0000-0000-000000000004', 'Clamp and Bosshead', 'equipment', ARRAY[]::text[], 'pcs', 30),
  ('14000000-0000-0000-0000-000000000005', 'Test Tube Rack', 'equipment', ARRAY[]::text[], 'pcs', 25),
  ('14000000-0000-0000-0000-000000000006', 'Digital Balance (2dp)', 'equipment', ARRAY[]::text[], 'pcs', 5),
  ('14000000-0000-0000-0000-000000000007', 'Thermometer (-10 to 110C)', 'equipment', ARRAY[]::text[], 'pcs', 20),
  ('14000000-0000-0000-0000-000000000008', 'Stopwatch', 'equipment', ARRAY[]::text[], 'pcs', 15),
  ('14000000-0000-0000-0000-000000000009', 'Microscope (Student)', 'equipment', ARRAY[]::text[], 'pcs', 10),
  ('14000000-0000-0000-0000-00000000000A', 'Power Supply (DC)', 'equipment', ARRAY[]::text[], 'pcs', 8),
  ('14000000-0000-0000-0000-00000000000B', 'Multimeter', 'equipment', ARRAY[]::text[], 'pcs', 10),
  
  -- Disposables (UUIDs starting with 15...)
  ('15000000-0000-0000-0000-000000000001', 'Nitrile Gloves (M)', 'disposable', ARRAY[]::text[], 'box', 5),
  ('15000000-0000-0000-0000-000000000002', 'Nitrile Gloves (L)', 'disposable', ARRAY[]::text[], 'box', 5),
  ('15000000-0000-0000-0000-000000000003', 'Safety Goggles', 'equipment', ARRAY[]::text[], 'pcs', 35),
  ('15000000-0000-0000-0000-000000000004', 'Filter Paper (Grade 1)', 'disposable', ARRAY[]::text[], 'box', 10),
  ('15000000-0000-0000-0000-000000000005', 'Litmus Paper (Blue)', 'disposable', ARRAY[]::text[], 'pack', 8),
  ('15000000-0000-0000-0000-000000000006', 'Litmus Paper (Red)', 'disposable', ARRAY[]::text[], 'pack', 8),
  ('15000000-0000-0000-0000-000000000007', 'Universal Indicator Paper', 'disposable', ARRAY[]::text[], 'pack', 10),
  ('15000000-0000-0000-0000-000000000008', 'Weighing Boats', 'disposable', ARRAY[]::text[], 'pack', 15)
) AS t(id, name, category, hazard_groups, unit, min_stock);

-- Insert into inventory, calculating GHS codes from hazard_groups
DO $$
DECLARE
  ghs_is_jsonb boolean;
  hazard_is_jsonb boolean;
  ghs_expr text;
  hazard_expr text;
BEGIN
  SELECT data_type = 'jsonb'
  INTO ghs_is_jsonb
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'inventory'
    AND column_name = 'ghs';

  SELECT data_type = 'jsonb'
  INTO hazard_is_jsonb
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'inventory'
    AND column_name = 'hazard_groups';

  ghs_expr := CASE WHEN ghs_is_jsonb THEN 'to_jsonb(ghs_codes)' ELSE 'ghs_codes' END;
  hazard_expr := CASE WHEN hazard_is_jsonb THEN 'to_jsonb(hazard_groups)' ELSE 'hazard_groups' END;

  EXECUTE format($sql$
    INSERT INTO public.inventory (id, name, category, hazard_groups, ghs, unit, min_stock, quantity)
    SELECT 
      id::uuid,
      name,
      category,
      %s,
      %s,
      unit,
      min_stock,
      0
    FROM (
      SELECT
        id,
        name,
        category,
        hazard_groups,
        CASE 
          WHEN 'flammable' = ANY(hazard_groups) THEN ARRAY['GHS02']
          WHEN 'oxidizer' = ANY(hazard_groups) THEN ARRAY['GHS03']
          WHEN 'corrosive' = ANY(hazard_groups) THEN ARRAY['GHS05']
          WHEN 'toxic' = ANY(hazard_groups) THEN ARRAY['GHS06']
          WHEN 'harmful' = ANY(hazard_groups) OR 'irritant' = ANY(hazard_groups) THEN ARRAY['GHS07']
          ELSE ARRAY[]::text[]
        END AS ghs_codes,
        unit,
        min_stock
      FROM temp_inventory
    ) t
    ON CONFLICT (id) DO NOTHING;
  $sql$, hazard_expr, ghs_expr);
END $$;

-- ========================================================
-- STEP 3: Create Lots (200-300 lots with realistic distribution)
-- ========================================================

-- Helper function to generate random lot data
DO $$
DECLARE
  item RECORD;
  lot_count INT;
  i INT;
  lot_qty NUMERIC;
  lot_location UUID;
  lot_status TEXT;
  lot_expiry DATE;
  acids_id UUID;
  flammables_id UUID;
  bases_id UUID;
  oxidizers_id UUID;
  equipment_id UUID;
  general_shelf_ids UUID[];
  glassware_ids UUID[];
BEGIN
  SELECT id INTO acids_id FROM public.locations WHERE name = 'Acids Cabinet' LIMIT 1;
  SELECT id INTO flammables_id FROM public.locations WHERE name = 'Flammables Cabinet' LIMIT 1;
  SELECT id INTO bases_id FROM public.locations WHERE name = 'Bases Cabinet' LIMIT 1;
  SELECT id INTO oxidizers_id FROM public.locations WHERE name = 'Oxidizers Cabinet' LIMIT 1;
  SELECT id INTO equipment_id FROM public.locations WHERE name = 'Equipment Storage' LIMIT 1;

  SELECT array_agg(id) INTO general_shelf_ids
  FROM public.locations
  WHERE name IN ('Gen. Chem. Shelf A', 'Gen. Chem. Shelf B', 'Gen. Chem. Shelf C');

  SELECT array_agg(id) INTO glassware_ids
  FROM public.locations
  WHERE name IN ('Glassware Cupboard 1', 'Glassware Cupboard 2');

  IF general_shelf_ids IS NULL THEN
    SELECT array_agg(id) INTO general_shelf_ids FROM public.locations;
  END IF;

  IF glassware_ids IS NULL THEN
    SELECT array_agg(id) INTO glassware_ids FROM public.locations;
  END IF;

  IF equipment_id IS NULL THEN
    SELECT id INTO equipment_id FROM public.locations LIMIT 1;
  END IF;

  FOR item IN SELECT * FROM temp_inventory LOOP
    -- Generate 1-3 lots per reagent, 1-2 per glassware/equipment
    lot_count := CASE 
      WHEN item.category = 'reagent' THEN 1 + floor(random() * 3)::int
      ELSE 1 + floor(random() * 2)::int
    END;
    
    FOR i IN 1..lot_count LOOP
      -- Random quantity (some low, some adequate)
      lot_qty := CASE 
        WHEN random() < 0.15 THEN floor(random() * 3)::numeric  -- 15% low/empty
        WHEN random() < 0.30 THEN item.min_stock * (0.5 + random() * 0.5)  -- 15% near minimum
        ELSE item.min_stock * (1 + random() * 3)  -- 70% adequate stock
      END;
      
      -- Assign location based on hazards
      lot_location := CASE
        WHEN 'corrosive' = ANY(item.hazard_groups) AND 'acid' NOT IN (SELECT unnest(item.hazard_groups)) 
          THEN bases_id
        WHEN 'corrosive' = ANY(item.hazard_groups) 
          THEN acids_id
        WHEN 'flammable' = ANY(item.hazard_groups) 
          THEN flammables_id
        WHEN 'oxidizer' = ANY(item.hazard_groups) 
          THEN oxidizers_id
        WHEN item.category = 'glassware' 
          THEN glassware_ids[1 + floor(random() * COALESCE(array_length(glassware_ids, 1), 1))::int]
        WHEN item.category = 'equipment' OR item.category = 'disposable'
          THEN equipment_id
        ELSE general_shelf_ids[1 + floor(random() * COALESCE(array_length(general_shelf_ids, 1), 1))::int]
      END;
      
      -- Status: most active, some consumed/expired
      lot_status := CASE 
        WHEN lot_qty = 0 THEN 'consumed'
        WHEN random() < 0.05 THEN 'expired'
        WHEN random() < 0.02 THEN 'disposed'
        ELSE 'active'
      END;
      
      -- Expiry date for reagents only
      lot_expiry := CASE 
        WHEN item.category = 'reagent' THEN 
          CURRENT_DATE + interval '1 year' * (0.5 + random() * 2)  -- 6 months to 2.5 years
        ELSE NULL
      END;
      
      -- Insert lot
      INSERT INTO public.lots (item_id, location_id, quantity, unit, status, expiry_at, lot_number)
      VALUES (
        item.id::uuid,
        lot_location,
        lot_qty,
        item.unit,
        lot_status,
        lot_expiry,
        'LOT-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad((item.id::text || i::text)::text, 6, '0')
      );
    END LOOP;
  END LOOP;
END $$;

-- Update inventory.quantity as sum of active lots
UPDATE public.inventory i
SET quantity = COALESCE((
  SELECT SUM(l.quantity) 
  FROM public.lots l 
  WHERE l.item_id = i.id AND l.status = 'active'
), 0);

-- Update inventory.expiry_date as earliest expiry of active lots
UPDATE public.inventory i
SET expiry_date = (
  SELECT MIN(l.expiry_at)
  FROM public.lots l
  WHERE l.item_id = i.id AND l.status = 'active' AND l.expiry_at IS NOT NULL
);

-- Set preferred storage location for inventory from lots
UPDATE public.inventory i
SET location_id = (
  SELECT l.location_id
  FROM public.lots l
  WHERE l.item_id = i.id AND l.location_id IS NOT NULL
  ORDER BY (l.status = 'active') DESC, l.created_at DESC
  LIMIT 1
)
WHERE i.location_id IS NULL;

-- Backfill legacy location text for UI compatibility (if column exists)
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
    SET location = loc.name
    FROM public.locations loc
    WHERE i.location_id = loc.id;
  END IF;
END $$;

-- ========================================================
-- STEP 4: Create Activity Logs (100+ historical entries)
-- ========================================================

-- Generate activity logs for recent inventory changes
INSERT INTO public.activity_logs (action, entity_type, entity_id, user_name, item_name, details, timestamp)
SELECT 
  actions.action,
  'lot',
  l.id,
  users.name,
  i.name,
  actions.detail_template || ' ' || i.name,
  NOW() - (random() * interval '90 days')
FROM public.lots l
CROSS JOIN (VALUES 
  ('create', 'Lab Tech', 'Added new lot:'),
  ('update', 'Lab Tech', 'Updated quantity for:'),
  ('consume', 'Teacher', 'Consumed from lot:'),
  ('audit', 'Admin', 'Audited lot:')
) AS actions(action, name, detail_template)
CROSS JOIN public.inventory i
CROSS JOIN (VALUES ('Lab Tech'), ('Teacher'), ('Admin')) AS users(name)
WHERE l.item_id = i.id
  AND random() < 0.05  -- Only 5% of combinations to keep it manageable
LIMIT 100;

-- ========================================================
-- STEP 5: Create Waste Logs (20-30 disposal entries)
-- ========================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'waste_logs'
      AND column_name = 'lot_id'
  ) THEN
    INSERT INTO public.waste_logs (lot_id, item_name, waste_stream, description, hazard_groups, quantity, amount, unit, disposal_method, date, log_date, notes)
    SELECT 
      l.id,
      i.name,
      i.name,
      'Expired reagent disposed via authorized contractor',
      i.hazard_groups,
      l.quantity,
      l.quantity,
      l.unit,
      CASE 
        WHEN 'flammable' = ANY(i.hazard_groups) THEN 'Incineration'
        WHEN 'corrosive' = ANY(i.hazard_groups) THEN 'Neutralization then drain'
        WHEN 'toxic' = ANY(i.hazard_groups) THEN 'Hazardous waste collection'
        ELSE 'General chemical waste'
      END,
      NOW() - (random() * interval '60 days'),
      NOW() - (random() * interval '60 days'),
      'Auto-generated seed waste log'
    FROM public.lots l
    JOIN public.inventory i ON l.item_id = i.id
    WHERE l.status = 'disposed'
      AND i.category = 'reagent'
    LIMIT 30;
  ELSE
    INSERT INTO public.waste_logs (item_name, waste_stream, description, hazard_groups, quantity, amount, unit, disposal_method, date, log_date, notes)
    SELECT 
      i.name,
      i.name,
      'Expired reagent disposed via authorized contractor',
      i.hazard_groups,
      l.quantity,
      l.quantity,
      l.unit,
      CASE 
        WHEN 'flammable' = ANY(i.hazard_groups) THEN 'Incineration'
        WHEN 'corrosive' = ANY(i.hazard_groups) THEN 'Neutralization then drain'
        WHEN 'toxic' = ANY(i.hazard_groups) THEN 'Hazardous waste collection'
        ELSE 'General chemical waste'
      END,
      NOW() - (random() * interval '60 days'),
      NOW() - (random() * interval '60 days'),
      'Auto-generated seed waste log'
    FROM public.lots l
    JOIN public.inventory i ON l.item_id = i.id
    WHERE l.status = 'disposed'
      AND i.category = 'reagent'
    LIMIT 30;
  END IF;
END $$;

-- ========================================================
-- STEP 6: Create SDS Document Links (for hazardous items)
-- ========================================================

INSERT INTO public.sds_docs (item_id, url, revision_date)
SELECT 
  id,
  'https://example.com/sds/' || LOWER(REPLACE(name, ' ', '_')) || '.pdf',
  CURRENT_DATE - interval '1 year' * random()
FROM public.inventory
WHERE array_length(hazard_groups, 1) > 0  -- Only items with hazards
  OR category = 'reagent'
ON CONFLICT DO NOTHING;

-- Sync inventory.sds_url with latest SDS doc
UPDATE public.inventory i
SET sds_url = s.url
FROM (
  SELECT DISTINCT ON (item_id) item_id, url
  FROM public.sds_docs
  ORDER BY item_id, revision_date DESC NULLS LAST
) s
WHERE i.id = s.item_id AND i.sds_url IS NULL;

-- Cleanup temp table
DROP TABLE IF EXISTS temp_inventory;
