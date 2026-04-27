-- Migration to robustness ensure system_errors exists and has permissions
-- Run this to fix "relation does not exist" or permission errors

create table if not exists public.system_errors (
    id uuid default gen_random_uuid() primary key,
    created_at timestamptz default now() not null,
    
    service text not null,       -- e.g. 'admin-action', 'webapp'
    error_type text,             -- e.g. 'AuthError', 'DatabaseError'
    message text not null,
    stack_trace text,
    severity text default 'error', -- check constraint might fail if already exists, skipping
    metadata jsonb,
    
    resolved boolean default false,
    resolved_at timestamptz,
    resolved_by uuid references auth.users(id)
);

-- Ensure RLS is enabled
alter table public.system_errors enable row level security;

-- Grant permissions to Service Role (Edge Functions)
grant all on public.system_errors to service_role;

-- Policies for Service Role (Full Access)
drop policy if exists "Service_Role_All" on public.system_errors;
create policy "Service_Role_All" on public.system_errors
    for all
    to service_role
    using (true)
    with check (true);

-- Policies for Admins (View Only)
drop policy if exists "Admins_Select" on public.system_errors;
create policy "Admins_Select" on public.system_errors
    for select
    to authenticated
    using (
        exists (
            select 1 from public.profiles
            where id = auth.uid()
            and role = 'admin'
        )
    );
