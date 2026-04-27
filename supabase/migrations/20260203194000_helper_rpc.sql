-- Helper for Admin Edge Functions to execute dynamic SQL from integrity checks
-- SECURITY: This function allows arbitrary SQL execution. It must be strictly locked down.

create or replace function public.exec_sql(query text)
returns jsonb
language plpgsql
security definer -- Runs as database owner
as $$
declare
    result jsonb;
begin
    -- 1. Double-check generic admin permission (Redundant but safe)
    if public.profile_role(auth.uid()) != 'admin' then
        raise exception 'Access Denied: Admin only';
    end if;

    -- 2. Execute and capture as JSON
    execute 'select jsonb_agg(t) from (' || query || ') t' into result;
    
    return coalesce(result, '[]'::jsonb);
end;
$$;

-- Lock it down
revoke all on function public.exec_sql(text) from public, anon, authenticated;
grant execute on function public.exec_sql(text) to authenticated; -- Restricted by internal logic check
