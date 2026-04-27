create or replace function public.reconcile_material_container_custody(p_limit integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $mr_custody_reconcile_material_container_custody$
declare
  v_lot record;
  v_processed integer := 0;
  v_created_before integer;
  v_created_after integer;
begin
  select count(*) into v_created_before
  from public.material_containers;

  for v_lot in
    select lot.id
    from public.lots lot
    left join public.material_containers container on container.lot_id = lot.id
    where lot.deleted_at is null
      and coalesce(lot.lifecycle_status, 'active') = 'active'
      and container.id is null
    order by lot.created_at, lot.id
    limit nullif(p_limit, 0)
  loop
    perform public.ensure_material_container_for_lot(v_lot.id);
    v_processed := v_processed + 1;
  end loop;

  select count(*) into v_created_after
  from public.material_containers;

  return jsonb_build_object(
    'success', true,
    'processed_lots', v_processed,
    'containers_created', v_created_after - v_created_before,
    'container_count', v_created_after
  );
end;
$mr_custody_reconcile_material_container_custody$;
