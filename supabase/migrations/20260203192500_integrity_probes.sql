-- Sprint A6: Data Integrity Probes (Agentic-Native)

-- 1. Checks Definitions (The Rules)
create table if not exists public.integrity_checks (
    check_name text primary key, -- Human readable ID "Negative Inventory"
    code text unique not null,   -- Stable Agentic ID "INV-001"
    description text,            -- Human explanation
    severity text check (severity in ('critical', 'warning', 'info')),
    query text not null,         -- The SQL that finds bad rows. Must return 'id' and 'details' (jsonb).
    fix_hint text,               -- Human instructions
    remediation_action jsonb,    -- Agent instructions { "tool": "...", "params": {} }
    is_enabled boolean default true,
    created_at timestamptz default now()
);

-- 2. Runs History
create table if not exists public.integrity_runs (
    id uuid default gen_random_uuid() primary key,
    started_at timestamptz default now(),
    completed_at timestamptz,
    status text check (status in ('running', 'completed', 'failed')),
    summary jsonb default '{}'::jsonb, -- e.g. { "passed": 10, "failed": 2 }
    actor_user_id uuid references auth.users(id) on delete set null
);

-- 3. Violations (The Dead Letter Queue)
create table if not exists public.integrity_violations (
    id uuid default gen_random_uuid() primary key,
    run_id uuid references public.integrity_runs(id) on delete cascade,
    check_name text references public.integrity_checks(check_name),
    violating_record_id text, -- Flexible ID reference
    details jsonb, -- Snapshot of the bad data at time of check
    created_at timestamptz default now()
);

-- 4. RLS Policies
alter table public.integrity_checks enable row level security;
alter table public.integrity_runs enable row level security;
alter table public.integrity_violations enable row level security;

-- Admin Only Access
create policy "Integrity checks read admin" on public.integrity_checks
  for select using (public.profile_role(auth.uid()) = 'admin');

create policy "Integrity checks write admin" on public.integrity_checks
  for all using (public.profile_role(auth.uid()) = 'admin');

create policy "Integrity runs read admin" on public.integrity_runs
  for select using (public.profile_role(auth.uid()) = 'admin');

create policy "Integrity runs insert admin" on public.integrity_runs
  for insert with check (public.profile_role(auth.uid()) = 'admin'); -- or service role

create policy "Integrity violations read admin" on public.integrity_violations
  for select using (public.profile_role(auth.uid()) = 'admin');

create policy "Integrity violations insert admin" on public.integrity_violations
  for insert with check (public.profile_role(auth.uid()) = 'admin');

-- 5. Seed Initial Checks
insert into public.integrity_checks 
(check_name, code, description, severity, query, fix_hint, remediation_action)
values 
(
    'Negative Inventory',
    'INV-001',
    'Items with quantity less than zero, which is physically impossible.',
    'critical',
    'select id::text, jsonb_build_object(''name'', name, ''quantity'', quantity) as details from public.inventory where quantity < 0',
    'Audit physical stock and update the record to match reality.',
    '{"tool": "inventory_adjust", "args": {"reason": "integrity_fix_negative"}}'
),
(
    'Orphaned Lots',
    'INV-002',
    'Inventory lots that reference a non-existent item_id.',
    'warning',
    'select id::text, jsonb_build_object(''item_id'', item_id, ''lot_number'', lot_number) as details from public.inventory_lots where item_id not in (select id from public.inventory)',
    'Delete the checking lot or restore the missing item.',
    '{"tool": "delete_lot", "args": {"force": true}}'
)
on conflict (check_name) do update set 
    query = excluded.query,
    remediation_action = excluded.remediation_action;
