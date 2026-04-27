
-- Check active policies
select schemaname, tablename, policyname, roles, cmd, qual, with_check 
from pg_policies 
where tablename in ('system_errors', 'integrity_checks', 'profiles');

-- Check user profiles
select id, email, role from public.profiles;

-- Check users
select id, email from auth.users;
