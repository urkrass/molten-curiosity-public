-- Migration 99: Force fix health probes infrastructure
-- Purpose: Ensure storage bucket exists and policies are strictly correct

-- 1. Ensure Bucket Exists (The "Nuclear" Option)
-- We insert directly into storage.buckets. 
-- Note: In a real prod env, we might want to be careful, but here we need to guarantee existence.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'health-probes',
    'health-probes',
    false,
    null,
    null
)
on conflict (id) do update set
    public = false;

-- 2. Create Health Snapshots Table (Safety Net)
create table if not exists public.health_snapshots (
    id uuid default gen_random_uuid() primary key,
    run_id uuid,
    created_at timestamptz default now() not null,
    results jsonb,
    status text
);

-- 3. Reset Health Snapshots RLS
alter table public.health_snapshots enable row level security;

drop policy if exists "Health snapshots read admin" on public.health_snapshots;
create policy "Health snapshots read admin" on public.health_snapshots
    for select
    to authenticated
    using (public.profile_role(auth.uid()) = 'admin');

-- Allow insert if admin, OR if it's the edge function (which might not have a user_id context sometimes)
-- But for now, we stick to our app logic: Admin users trigger it.
drop policy if exists "Health snapshots insert admin" on public.health_snapshots;
create policy "Health snapshots insert admin" on public.health_snapshots
    for insert
    to authenticated
    with check (public.profile_role(auth.uid()) = 'admin');

-- 3. Reset Storage RLS for this bucket
drop policy if exists "Health probes storage read" on storage.objects;
create policy "Health probes storage read" on storage.objects
    for select
    to authenticated
    using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage insert" on storage.objects;
create policy "Health probes storage insert" on storage.objects
    for insert
    to authenticated
    with check (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage update" on storage.objects;
create policy "Health probes storage update" on storage.objects
    for update
    to authenticated
    using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin')
    with check (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');

drop policy if exists "Health probes storage delete" on storage.objects;
create policy "Health probes storage delete" on storage.objects
    for delete
    to authenticated
    using (bucket_id = 'health-probes' and public.profile_role(auth.uid()) = 'admin');
