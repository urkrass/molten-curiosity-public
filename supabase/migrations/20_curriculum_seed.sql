-- Migration 20: Seed curriculum modules and experiments
-- Purpose: Provide default curriculum content for readiness planning

INSERT INTO public.modules (id, name, description, grade_level)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'Acid-Base Titration', 'Determine acid concentration using a standard base.', 'Grade 10'),
  ('20000000-0000-0000-0000-000000000002', 'Rates of Reaction', 'Explore how concentration, temperature, and surface area affect reaction rate.', 'Grade 11'),
  ('20000000-0000-0000-0000-000000000003', 'Flame Tests', 'Identify metal ions by flame color.', 'Grade 9'),
  ('20000000-0000-0000-0000-000000000004', 'Photosynthesis Investigation', 'Measure oxygen production under varying light conditions.', 'Grade 10')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.experiments (id, module_id, name, protocol, media, safety)
VALUES
  (
    '21000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    'Titration of HCl with NaOH',
    '["Rinse glassware and burette.", "Titrate acid with base to a faint pink endpoint.", "Record volumes and calculate molarity."]'::jsonb,
    '{"video": "https://www.youtube.com/embed/g8RkArkhCzw", "image": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Titration_Apparatus.png/400px-Titration_Apparatus.png"}'::jsonb,
    '{"recognize": ["Corrosive acids and bases", "Glassware breakage"], "assess": ["Splash risk at endpoint"], "minimize": ["Wear goggles and gloves"], "prepare": ["Know eyewash location"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000002',
    'Iodine Clock Reaction',
    '["Prepare solutions A and B.", "Mix and time the color change.", "Repeat with variable changes."]'::jsonb,
    '{"image": "https://example.com/iodine_clock.png"}'::jsonb,
    '{"recognize": ["Oxidizers may intensify fire"], "assess": ["Staining risk"], "minimize": ["Wear aprons"], "prepare": ["Wash spills immediately"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000003',
    'Metal Ion Flame Test',
    '["Light burner and adjust blue flame.", "Clean loop in HCl.", "Test each salt sample."]'::jsonb,
    '{"image": ""}'::jsonb,
    '{"recognize": ["Open flame", "Corrosive HCl"], "assess": ["Burn risk"], "minimize": ["Tie back hair"], "prepare": ["Fire blanket nearby"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000004',
    'Elodea Oxygen Production',
    '["Set up Elodea in bicarbonate solution.", "Position lamp and record bubble rate.", "Repeat at different distances."]'::jsonb,
    '{"image": ""}'::jsonb,
    '{"recognize": ["Glassware breakage", "Warm lamp"], "assess": ["Water near electricity"], "minimize": ["Keep cords dry"], "prepare": ["Turn off power if spills occur"]}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.experiment_requirements (
  id,
  experiment_id,
  item_id,
  item_name,
  requirement_type,
  quantity,
  unit,
  group_size,
  is_consumable
)
VALUES
  (
    '22000000-0000-0000-0000-000000000001',
    '21000000-0000-0000-0000-000000000001',
    (SELECT id FROM public.inventory WHERE name = 'Hydrochloric Acid 1M' LIMIT 1),
    'Hydrochloric Acid 1M',
    'per-group',
    0.05,
    'L',
    3,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000002',
    '21000000-0000-0000-0000-000000000001',
    (SELECT id FROM public.inventory WHERE name = 'Beaker 250mL' LIMIT 1),
    'Beaker 250mL',
    'per-group',
    2,
    'pcs',
    3,
    false
  ),
  (
    '22000000-0000-0000-0000-000000000003',
    '21000000-0000-0000-0000-000000000001',
    (SELECT id FROM public.inventory WHERE name = 'Sodium Hydroxide 1M' LIMIT 1),
    'Sodium Hydroxide 1M',
    'per-group',
    0.05,
    'L',
    3,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000004',
    '21000000-0000-0000-0000-000000000002',
    (SELECT id FROM public.inventory WHERE name = 'Sodium Thiosulfate' LIMIT 1),
    'Sodium Thiosulfate',
    'per-student',
    5,
    'g',
    null,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000005',
    '21000000-0000-0000-0000-000000000002',
    (SELECT id FROM public.inventory WHERE name = 'Beaker 250mL' LIMIT 1),
    'Beaker 250mL',
    'per-group',
    3,
    'pcs',
    4,
    false
  ),
  (
    '22000000-0000-0000-0000-000000000006',
    '21000000-0000-0000-0000-000000000002',
    (SELECT id FROM public.inventory WHERE name = 'Test Tube 16x150mm' LIMIT 1),
    'Test Tube 16x150mm',
    'per-group',
    6,
    'pcs',
    4,
    false
  ),
  (
    '22000000-0000-0000-0000-000000000007',
    '21000000-0000-0000-0000-000000000003',
    (SELECT id FROM public.inventory WHERE name = 'Hydrochloric Acid 1M' LIMIT 1),
    'Hydrochloric Acid 1M',
    'per-group',
    0.01,
    'L',
    2,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000008',
    '21000000-0000-0000-0000-000000000003',
    (SELECT id FROM public.inventory WHERE name = 'Bunsen Burner' LIMIT 1),
    'Bunsen Burner',
    'per-group',
    1,
    'pcs',
    2,
    false
  ),
  (
    '22000000-0000-0000-0000-000000000009',
    '21000000-0000-0000-0000-000000000003',
    (SELECT id FROM public.inventory WHERE name = 'Copper(II) Sulfate Pentahydrate' LIMIT 1),
    'Copper(II) Sulfate Pentahydrate',
    'per-group',
    1,
    'g',
    2,
    true
  ),
  (
    '22000000-0000-0000-0000-00000000000A',
    '21000000-0000-0000-0000-000000000004',
    (SELECT id FROM public.inventory WHERE name = 'Beaker 500mL' LIMIT 1),
    'Beaker 500mL',
    'per-group',
    1,
    'pcs',
    3,
    false
  ),
  (
    '22000000-0000-0000-0000-00000000000B',
    '21000000-0000-0000-0000-000000000004',
    (SELECT id FROM public.inventory WHERE name = 'Test Tube 16x150mm' LIMIT 1),
    'Test Tube 16x150mm',
    'per-group',
    1,
    'pcs',
    3,
    false
  )
ON CONFLICT (id) DO NOTHING;
