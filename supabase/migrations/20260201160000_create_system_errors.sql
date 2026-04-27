-- Create system_errors table for centralized error/crash logging from Control Plane
create table if not exists system_errors (
    id uuid default gen_random_uuid() primary key,
    created_at timestamptz default now() not null,
    
    service text not null,       -- e.g. 'admin-action', 'webapp'
    error_type text,             -- e.g. 'AuthError', 'DatabaseError'
    message text not null,
    stack_trace text,
    severity text default 'error' check (severity in ('info', 'warn', 'error', 'critical')),
    metadata jsonb,              -- Extra context (e.g. user_id, request_id)
    
    resolved boolean default false,
    resolved_at timestamptz,
    resolved_by uuid references auth.users(id)
);

-- Secure it: Only Service Role can insert (from Edge Functions)
-- Admins can read
alter table system_errors enable row level security;

create policy "Admins can view errors"
    on system_errors for select
    to authenticated
    using (
        exists (
            select 1 from profiles
            where profiles.id = auth.uid()
            and profiles.role = 'admin'
        )
    );

-- Service Role (Edge Functions) can insert
create policy "Service Role can insert errors"
    on system_errors for insert
    to service_role
    with check (true);

-- Index for timeline storage
create index if not exists idx_system_errors_created_at on system_errors(created_at desc);
create index if not exists idx_system_errors_severity on system_errors(severity);
