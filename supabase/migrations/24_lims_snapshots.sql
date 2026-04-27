-- Migration 24: LIMS snapshots (read-only integration)
-- Purpose: Store read-only LIMS data for comparison

create table if not exists public.lims_snapshots (
  id uuid default uuid_generate_v4() primary key,
  source text,
  synced_at timestamptz default now(),
  raw jsonb
);

create table if not exists public.lims_snapshot_items (
  id uuid default uuid_generate_v4() primary key,
  snapshot_id uuid references public.lims_snapshots(id) on delete cascade,
  item_name text,
  quantity numeric,
  unit text,
  expiry_at date,
  location_name text,
  created_at timestamptz default now()
);

create index if not exists idx_lims_snapshot_items_snapshot
  on public.lims_snapshot_items(snapshot_id);

alter table public.lims_snapshots enable row level security;
alter table public.lims_snapshot_items enable row level security;

drop policy if exists "LIMS snapshots read" on public.lims_snapshots;
create policy "LIMS snapshots read" on public.lims_snapshots
  for select using (auth.role() = 'authenticated');

drop policy if exists "LIMS snapshots write admin" on public.lims_snapshots;
create policy "LIMS snapshots write admin" on public.lims_snapshots
  for all using (public.is_admin_or_tech());

drop policy if exists "LIMS snapshot items read" on public.lims_snapshot_items;
create policy "LIMS snapshot items read" on public.lims_snapshot_items
  for select using (auth.role() = 'authenticated');

drop policy if exists "LIMS snapshot items write admin" on public.lims_snapshot_items;
create policy "LIMS snapshot items write admin" on public.lims_snapshot_items
  for all using (public.is_admin_or_tech());
