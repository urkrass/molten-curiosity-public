-- Migration 30: Migration Helper RPC
-- Purpose: Allow admin scripts to verify which migrations have been applied

create or replace function public.get_applied_migrations()
returns table (version text)
language sql
security definer
as $$
  select version from supabase_migrations.schema_migrations order by version;
$$;

-- Protect this function (admin only)
revoke all on function public.get_applied_migrations() from public;
revoke all on function public.get_applied_migrations() from anon;
revoke all on function public.get_applied_migrations() from authenticated;
grant execute on function public.get_applied_migrations() to service_role;
