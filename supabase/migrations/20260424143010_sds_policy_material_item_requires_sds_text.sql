create or replace function public.material_item_requires_sds(
  target_category text,
  target_material_kind text default null
)
returns boolean
language plpgsql
stable
as $sds_policy_material_item_requires_sds_text$
declare
  v_category text := lower(btrim(coalesce(target_category, '')));
  v_material_kind text := lower(btrim(coalesce(target_material_kind, '')));
begin
  if v_category in ('equipment', 'glassware', 'disposable', 'consumable', 'tool') then
    return false;
  end if;

  if v_material_kind in ('equipment', 'glassware', 'disposable', 'consumable', 'tool') then
    return false;
  end if;

  return coalesce(nullif(v_material_kind, ''), nullif(v_category, ''), 'regulated_material')
    not in ('equipment', 'glassware', 'disposable', 'consumable', 'tool');
end;
$sds_policy_material_item_requires_sds_text$;
