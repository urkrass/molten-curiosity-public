UPDATE public.integrity_checks
SET query = 'select id::text, jsonb_build_object(''item_id'', item_id, ''lot_number'', lot_number) as details from public.lots where item_id not in (select id from public.inventory)'
WHERE code = 'INV-002';
