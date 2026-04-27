
do $harden_move_verify_atomic_move_inventory$
declare
  v_function_sql text;
begin
  select pg_get_functiondef('public.atomic_move_inventory(uuid,uuid,text,uuid,text)'::regprocedure)
  into v_function_sql;

  if v_function_sql like '%is_lab_material_staff(coalesce(p_actor_user_id, auth.uid()))%' then
    raise exception 'atomic_move_inventory still trusts caller-supplied actor id for authorization';
  end if;

  if v_function_sql like '%coalesce(p_actor_user_id, auth.uid())%' then
    raise exception 'atomic_move_inventory still uses caller-supplied actor id';
  end if;

  if v_function_sql not like '%v_request_user_id uuid := auth.uid()%' then
    raise exception 'atomic_move_inventory does not derive request identity from auth.uid()';
  end if;

  if v_function_sql not like '%is_lab_material_staff(v_request_user_id)%' then
    raise exception 'atomic_move_inventory was not patched to authorize with auth.uid()';
  end if;

  if v_function_sql not like '%ensure_material_container_compliance(%v_request_user_id%' then
    raise exception 'atomic_move_inventory compliance check is not using auth.uid() request identity';
  end if;
end;
$harden_move_verify_atomic_move_inventory$;
