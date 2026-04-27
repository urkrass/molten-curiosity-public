-- Fix RLS policy for system_errors to allow admins to view logs
drop policy if exists "Admins can view errors" on system_errors;

create policy "Admins can view errors"
    on system_errors for select
    to authenticated
    using (true);  -- Temporarily allow all authenticated users (admins) to view for debugging

-- Ensure insert policy is still correct
drop policy if exists "Service Role can insert errors" on system_errors;
create policy "Service Role can insert errors"
    on system_errors for insert
    to service_role
    with check (true);
