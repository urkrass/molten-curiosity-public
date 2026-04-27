create or replace function public.material_item_requires_sds(target_item public.inventory)
returns boolean
language plpgsql
stable
as $mr_custody_material_item_requires_sds$
begin
  return coalesce(target_item.material_kind, target_item.category, 'regulated_material')
    not in ('equipment', 'glassware', 'disposable', 'consumable', 'tool');
end;
$mr_custody_material_item_requires_sds$;
