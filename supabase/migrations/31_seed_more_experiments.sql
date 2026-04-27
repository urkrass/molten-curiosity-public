-- Migration 31: Seed MORE curriculum experiments
-- Purpose: Populate units with diverse experiments

INSERT INTO public.experiments (id, module_id, name, protocol, media, safety)
VALUES
  (
    '21000000-0000-0000-0000-000000000005',
    '20000000-0000-0000-0000-000000000001', -- Acid-Base Titration (Grade 10)
    'Household pH Investigation',
    '["Prepare samples of lemon juice, vinegar, soap, and tap water.", "Place drops of each on a spot plate or watch glass.", "Add one drop of Universal Indicator to each.", "Record the color and estimate pH using the chart."]'::jsonb,
    '{"image": "https://upload.wikimedia.org/wikipedia/commons/a/ac/Universal_indicator_paper.jpg"}'::jsonb,
    '{"recognize": ["Household chemicals can be irritants"], "assess": ["Low risk"], "minimize": ["Wear goggles"], "prepare": ["Wash skin with water if spilled"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000001', -- Acid-Base Titration
    'Neutralization Challenge',
    '["Receive unknown acid sample A.", "Perform rough titration to estimate concentration.", "Calculate exact volume of base needed to neutralize.", "Verify with pH paper."]'::jsonb,
    '{"image": "https://upload.wikimedia.org/wikipedia/commons/8/86/Titration_phenolphthalein.jpg"}'::jsonb,
    '{"recognize": ["Acids and Bases are corrosive"], "assess": ["Medium risk during titration"], "minimize": ["Dropwise addition near endpoint"], "prepare": ["Spill kit ready"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000007',
    '20000000-0000-0000-0000-000000000002', -- Rates of Reaction (Grade 11)
    'Surface Area Effect (Mg + HCl)',
    '["Measure 30mL of HCl into two flasks.", "Weigh equal masses of Mg Ribbon and Mg Powder.", "Simultaneously add Mg to flasks and start timing.", "Record time until bubbling stops."]'::jsonb,
    '{"image": "https://upload.wikimedia.org/wikipedia/commons/3/3f/Magnesium_crystals.jpg"}'::jsonb,
    '{"recognize": ["Hydrochloric Acid is corrosive", "Hydrogen gas produced is flammable"], "assess": ["Medium risk with acid", "Low fire risk if no flames nearby"], "minimize": ["No open flames", "Ventilation"], "prepare": ["Ventilate area"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000008',
    '20000000-0000-0000-0000-000000000003', -- Flame Tests (Grade 9)
    'Mystery Sample Identification',
    '["Obtain three unknowns labeled A, B, and C.", "Perform flame test on each.", "Compare flame colors to known standards.", "Identify the metal ion in each unknown."]'::jsonb,
    '{"image": "https://upload.wikimedia.org/wikipedia/commons/1/18/Bunsen_burner_flame_types.jpg"}'::jsonb,
    '{"recognize": ["Open flame hazard", "Hot wire loops"], "assess": ["Burn risk"], "minimize": ["Cool loops on heatproof mat"], "prepare": ["Burn treatment protocol"]}'::jsonb
  ),
  (
    '21000000-0000-0000-0000-000000000009',
    '20000000-0000-0000-0000-000000000004', -- Photosynthesis (Grade 10)
    'Leaf Chromatogaphy',
    '["Crush green leaves with acetone to extract pigments.", "Spot extract onto chromatography paper strip.", "Place strip in solvent (ethanol/acetone mix).", "Observe separation of chlorophyll a, b, and carotenoids."]'::jsonb,
    '{"image": "https://upload.wikimedia.org/wikipedia/commons/e/ea/Chromatography_of_chlorophyll_-_Step_7.jpg"}'::jsonb,
    '{"recognize": ["Acetone and Ethanol are highly flammable"], "assess": ["Fire risk", "Vapor inhalation"], "minimize": ["Fume hood or well ventilated area", "No flames"], "prepare": ["Fire extinguisher"]}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- Requirements for new experiments
INSERT INTO public.experiment_requirements (id, experiment_id, item_id, item_name, requirement_type, quantity, unit, group_size, is_consumable)
VALUES
  -- Exp 5: Household pH
  (
    '22000000-0000-0000-0000-00000000000C',
    '21000000-0000-0000-0000-000000000005',
    (SELECT id FROM public.inventory WHERE name = 'Universal Indicator Paper' LIMIT 1),
    'Universal Indicator Paper',
    'per-group',
    1,
    'pack', -- or strip? using pack for now from initialData unit
    2,
    true
  ),
  (
    '22000000-0000-0000-0000-00000000000D',
    '21000000-0000-0000-0000-000000000005',
    (SELECT id FROM public.inventory WHERE name = 'Watch Glass' LIMIT 1),
    'Watch Glass',
    'per-group',
    1,
    'pcs',
    2,
    false
  ),
  
  -- Exp 6: Neutralization
  (
    '22000000-0000-0000-0000-00000000000E',
    '21000000-0000-0000-0000-000000000006',
    (SELECT id FROM public.inventory WHERE name = 'Hydrochloric Acid 1M' LIMIT 1),
    'Unknown Acid A (HCl)',
    'per-student',
    0.02,
    'L',
    1,
    true
  ),
  (
    '22000000-0000-0000-0000-00000000000F',
    '21000000-0000-0000-0000-000000000006',
    (SELECT id FROM public.inventory WHERE name = 'Sodium Hydroxide 1M' LIMIT 1),
    'Sodium Hydroxide 1M',
    'per-student',
    0.05,
    'L',
    1,
    true
  ),

  -- Exp 7: Rates (Mg + HCl)
  (
    '22000000-0000-0000-0000-000000000010',
    '21000000-0000-0000-0000-000000000007',
    (SELECT id FROM public.inventory WHERE name = 'Magnesium Ribbon' LIMIT 1),
    'Magnesium Ribbon',
    'per-group',
    0.5,
    'g',
    2,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000011',
    '21000000-0000-0000-0000-000000000007',
    (SELECT id FROM public.inventory WHERE name = 'Hydrochloric Acid 1M' LIMIT 1),
    'Hydrochloric Acid 1M',
    'per-group',
    0.1,
    'L',
    2,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000012',
    '21000000-0000-0000-0000-000000000007',
    (SELECT id FROM public.inventory WHERE name = 'Stopwatch' LIMIT 1),
    'Stopwatch',
    'per-group',
    1,
    'pcs',
    2,
    false
  ),

  -- Exp 8: Mystery Flame Test
  (
    '22000000-0000-0000-0000-000000000013',
    '21000000-0000-0000-0000-000000000008',
    (SELECT id FROM public.inventory WHERE name = 'Bunsen Burner' LIMIT 1),
    'Bunsen Burner',
    'per-group',
    1,
    'pcs',
    2,
    false
  ),
  (
    '22000000-0000-0000-0000-000000000014',
    '21000000-0000-0000-0000-000000000008',
    (SELECT id FROM public.inventory WHERE name = 'Lithium Chloride' LIMIT 1), -- Might not exist, careful. Fallback to known salt?
    'Unknown A (LiCl)',
    'per-group',
    0.5,
    'g',
    2,
    true
  ),

  -- Exp 9: Chromatography
  (
    '22000000-0000-0000-0000-000000000015',
    '21000000-0000-0000-0000-000000000009',
    (SELECT id FROM public.inventory WHERE name = 'Filter Paper (Grade 1)' LIMIT 1),
    'Filter Paper',
    'per-student',
    1,
    'box', -- Consumed as sheet/strip
    1,
    true
  ),
  (
    '22000000-0000-0000-0000-000000000016',
    '21000000-0000-0000-0000-000000000009',
    (SELECT id FROM public.inventory WHERE name = 'Acetone' LIMIT 1),
    'Acetone',
    'per-group',
    0.05,
    'L',
    2,
    true
  )

ON CONFLICT (id) DO NOTHING;
