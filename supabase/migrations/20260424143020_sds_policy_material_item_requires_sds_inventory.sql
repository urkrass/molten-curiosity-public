create or replace function public.material_item_requires_sds(target_item public.inventory)
returns boolean
language plpgsql
stable
as $sds_policy_material_item_requires_sds_inventory$
begin
  return public.material_item_requires_sds(target_item.category, target_item.material_kind);
end;
$sds_policy_material_item_requires_sds_inventory$;
