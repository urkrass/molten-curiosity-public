-- SEED DATA

-- Locations (Cabinets from the Storage Game)
insert into public.locations (name, storage_type, constraints)
select v.name, v.storage_type, v.constraints::jsonb
from (
    values 
    ('Flammables Cabinet', 'cabinet', '{"allowed_hazards": ["flammable"]}'),
    ('Acids Cabinet', 'cabinet', '{"allowed_hazards": ["acid"]}'),
    ('Bases Cabinet', 'cabinet', '{"allowed_hazards": ["base"]}'),
    ('Oxidizers Cabinet', 'cabinet', '{"allowed_hazards": ["oxidizer"]}'),
    ('General Storage A', 'shelf', '{"allowed_hazards": ["general"]}'),
    ('Cold Storage (Fridge)', 'fridge', '{"allowed_hazards": ["general", "flammable"]}')
) as v(name, storage_type, constraints)
where not exists (
    select 1 from public.locations l where l.name = v.name
);

-- Items
insert into public.inventory (name, category, hazard_groups, unit, min_stock, quantity, ghs)
select v.name, v.category, v.hazard_groups, v.unit, v.min_stock, v.quantity, v.ghs
from (
    values
    ('Acetone', 'reagent', ARRAY['flammable'], 'L', 2, 5, ARRAY['GHS02', 'GHS07']),
    ('Hydrochloric Acid 37%', 'reagent', ARRAY['acid', 'corrosive'], 'L', 1, 3, ARRAY['GHS05']),
    ('Sodium Hydroxide', 'reagent', ARRAY['base', 'corrosive'], 'kg', 1, 2, ARRAY['GHS05']),
    ('Hydrogen Peroxide 30%', 'reagent', ARRAY['oxidizer'], 'L', 1, 1, ARRAY['GHS03', 'GHS05']),
    ('Sodium Chloride', 'reagent', ARRAY['general'], 'kg', 5, 10, ARRAY[]::text[]),
    ('Beaker 500ml', 'glassware', ARRAY[]::text[], 'pcs', 10, 25, ARRAY[]::text[])
) as v(name, category, hazard_groups, unit, min_stock, quantity, ghs)
where not exists (
    select 1 from public.inventory i where i.name = v.name
);
