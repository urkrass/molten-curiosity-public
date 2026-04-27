do $harden_receiving_atomic_receive_inventory$
declare
  v_function_sql text;
begin
  select pg_get_functiondef(
    'public.atomic_receive_inventory(uuid,numeric,text,uuid,text,numeric,date,text,uuid,text,text,text,uuid,text,text,text,text,text,text,text)'::regprocedure
  )
  into v_function_sql;

  if v_function_sql is null then
    raise exception 'Could not find atomic_receive_inventory for actor authorization hardening';
  end if;

  if v_function_sql not like '%v_request_user_id uuid := auth.uid();%' then
    v_function_sql := replace(
      v_function_sql,
      'v_requires_sds boolean := false;
begin',
      'v_requires_sds boolean := false;
    v_request_user_id uuid := auth.uid();
    v_actor_user_id uuid := auth.uid();
    v_actor_user_name text;
begin
    v_actor_user_id := v_request_user_id;

    select coalesce(nullif(btrim(display_name), ''''), nullif(btrim(full_name), ''''), nullif(btrim(email), ''''), ''System'')
    into v_actor_user_name
    from public.profiles
    where id = v_actor_user_id;

    v_actor_user_name := coalesce(v_actor_user_name, ''System'');'
    );

    v_function_sql := replace(
      v_function_sql,
      'if not public.is_lab_material_staff(coalesce(p_actor_user_id, auth.uid())) then',
      'if v_request_user_id is null or not public.is_lab_material_staff(v_request_user_id) then'
    );

    v_function_sql := replace(
      v_function_sql,
      'coalesce(p_actor_user_id, auth.uid())',
      'v_actor_user_id'
    );

    v_function_sql := replace(
      v_function_sql,
      'coalesce(nullif(btrim(p_user_name), ''''), ''System'')',
      'v_actor_user_name'
    );
  end if;

  if v_function_sql like '%is_lab_material_staff(coalesce(p_actor_user_id, auth.uid()))%' then
    raise exception 'atomic_receive_inventory still trusts caller-supplied actor id for authorization';
  end if;

  if v_function_sql like '%coalesce(p_actor_user_id, auth.uid())%' then
    raise exception 'atomic_receive_inventory still uses caller-supplied actor id for audit metadata';
  end if;

  if v_function_sql not like '%is_lab_material_staff(v_request_user_id)%' then
    raise exception 'atomic_receive_inventory was not patched to authorize with auth.uid()';
  end if;

  execute v_function_sql;
end;
$harden_receiving_atomic_receive_inventory$;
