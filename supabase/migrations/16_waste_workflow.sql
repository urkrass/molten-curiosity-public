-- Migration 16: Waste workflow tables
-- Purpose: Cradle-to-grave waste tracking with containers, entries, and manifests

-- ========================================================
-- WASTE_CONTAINERS
-- ========================================================

create table if not exists public.waste_containers (
  id uuid default uuid_generate_v4() primary key,
  label text not null,
  container_type text,
  waste_stream text,
  hazard_groups text[],
  status text default 'open',
  accumulation_start timestamptz,
  location_id uuid references public.locations(id) on delete set null,
  responsible_user_id uuid references auth.users(id),
  responsible_name text,
  capacity numeric default 5000,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

do $$ begin
  alter table public.waste_containers
    add constraint waste_containers_status_check
      check (status in ('open', 'ready', 'picked_up', 'closed'));
exception
  when duplicate_object then null;
end $$;

create or replace function public.update_waste_container_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists waste_containers_updated_at on public.waste_containers;
create trigger waste_containers_updated_at
  before update on public.waste_containers
  for each row execute function public.update_waste_container_updated_at();

alter table public.waste_containers enable row level security;

create policy "Waste containers read" on public.waste_containers
  for select using (auth.role() = 'authenticated');

create policy "Waste containers insert admin/tech" on public.waste_containers
  for insert with check (public.is_admin_or_tech());

create policy "Waste containers update admin/tech" on public.waste_containers
  for update using (public.is_admin_or_tech());

create policy "Waste containers delete admin/tech" on public.waste_containers
  for delete using (public.is_admin_or_tech());

create index if not exists idx_waste_containers_status
  on public.waste_containers(status);

create index if not exists idx_waste_containers_location
  on public.waste_containers(location_id);

create index if not exists idx_waste_containers_accumulation
  on public.waste_containers(accumulation_start);

-- ========================================================
-- WASTE_ENTRIES
-- ========================================================

create table if not exists public.waste_entries (
  id uuid default uuid_generate_v4() primary key,
  container_id uuid references public.waste_containers(id) on delete cascade,
  lot_id uuid references public.lots(id) on delete set null,
  item_name text not null,
  hazard_groups text[],
  quantity numeric not null,
  unit text,
  entry_source text default 'standalone',
  added_by uuid references auth.users(id),
  user_name text,
  notes text,
  created_at timestamptz default now()
);

do $$ begin
  alter table public.waste_entries
    add constraint waste_entries_source_check
      check (entry_source in ('lot', 'standalone'));
exception
  when duplicate_object then null;
end $$;

do $$ begin
  alter table public.waste_entries
    add constraint waste_entries_quantity_positive
      check (quantity > 0);
exception
  when duplicate_object then null;
end $$;

alter table public.waste_entries enable row level security;

create policy "Waste entries read" on public.waste_entries
  for select using (auth.role() = 'authenticated');

create policy "Waste entries insert admin/tech" on public.waste_entries
  for insert with check (public.is_admin_or_tech());

create policy "Waste entries update admin/tech" on public.waste_entries
  for update using (public.is_admin_or_tech());

create policy "Waste entries delete admin/tech" on public.waste_entries
  for delete using (public.is_admin_or_tech());

create index if not exists idx_waste_entries_container
  on public.waste_entries(container_id);

create index if not exists idx_waste_entries_lot
  on public.waste_entries(lot_id);

create index if not exists idx_waste_entries_created_at
  on public.waste_entries(created_at desc);

-- ========================================================
-- WASTE_MANIFESTS
-- ========================================================

create table if not exists public.waste_manifests (
  id uuid default uuid_generate_v4() primary key,
  manifest_number text not null,
  status text default 'open',
  transporter text,
  container_ids jsonb,
  pickup_date timestamptz,
  scheduled_return_date date,
  closed_at timestamptz,
  created_at timestamptz default now()
);

do $$ begin
  alter table public.waste_manifests
    add constraint waste_manifests_status_check
      check (status in ('open', 'picked_up', 'closed'));
exception
  when duplicate_object then null;
end $$;

alter table public.waste_manifests enable row level security;

create policy "Waste manifests read" on public.waste_manifests
  for select using (auth.role() = 'authenticated');

create policy "Waste manifests insert admin/tech" on public.waste_manifests
  for insert with check (public.is_admin_or_tech());

create policy "Waste manifests update admin/tech" on public.waste_manifests
  for update using (public.is_admin_or_tech());

create policy "Waste manifests delete admin/tech" on public.waste_manifests
  for delete using (public.is_admin_or_tech());

create index if not exists idx_waste_manifests_status
  on public.waste_manifests(status);
