do $sds_policy_receive_inventory_update$
declare
  v_function_sql text;
begin
  select pg_get_functiondef(
    'public.atomic_receive_inventory(uuid,numeric,text,uuid,text,numeric,date,text,uuid,text,text,text,uuid,text,text,text,text,text,text,text)'::regprocedure
  )
  into v_function_sql;

  v_function_sql := replace(
    v_function_sql,
    'v_requires_sds := lower(coalesce(v_item.category, '''')) = ''reagent'';',
    'v_requires_sds := public.material_item_requires_sds(v_item.category, v_item.material_kind);'
  );

  v_function_sql := replace(
    v_function_sql,
    'v_requires_sds := coalesce(v_item.material_kind, v_item.category, ''regulated_material'') not in (''equipment'', ''glassware'', ''disposable'', ''consumable'', ''tool'');',
    'v_requires_sds := public.material_item_requires_sds(v_item.category, v_item.material_kind);'
  );

  v_function_sql := replace(
    v_function_sql,
    'v_requires_sds := public.material_item_requires_sds(v_item);',
    'v_requires_sds := public.material_item_requires_sds(v_item.category, v_item.material_kind);'
  );

  if v_function_sql not like '%v_requires_sds := public.material_item_requires_sds(v_item.category, v_item.material_kind);%' then
    raise exception 'Could not patch atomic_receive_inventory SDS requirement policy';
  end if;

  execute v_function_sql;
end;
$sds_policy_receive_inventory_update$;
