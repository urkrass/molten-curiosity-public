-- Migration 25: Incident reporting
-- Purpose: Audit-friendly incident log with links and attachments

create table if not exists public.incidents (
  id uuid default uuid_generate_v4() primary key,
  incident_type text not null,
  severity text default 'medium',
  status text default 'open',
  location_id uuid references public.locations(id) on delete set null,
  occurred_at timestamptz default now(),
  reported_at timestamptz default now(),
  reported_by uuid references auth.users(id) on delete set null,
  summary text,
  substances_involved text,
  actions_taken text,
  injuries text,
  evacuation boolean default false,
  notes text
);

create index if not exists idx_incidents_status
  on public.incidents(status, occurred_at desc);

create index if not exists idx_incidents_location
  on public.incidents(location_id, occurred_at desc);

create index if not exists idx_incidents_type
  on public.incidents(incident_type, occurred_at desc);

create table if not exists public.incident_links (
  id uuid default uuid_generate_v4() primary key,
  incident_id uuid references public.incidents(id) on delete cascade,
  lot_id uuid references public.lots(id) on delete set null,
  item_id uuid references public.inventory(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  item_name text,
  lot_label text,
  hazard_groups text[],
  ghs jsonb,
  created_at timestamptz default now()
);

create index if not exists idx_incident_links_incident
  on public.incident_links(incident_id);

create table if not exists public.incident_attachments (
  id uuid default uuid_generate_v4() primary key,
  incident_id uuid references public.incidents(id) on delete cascade,
  file_path text not null,
  file_name text,
  mime_type text,
  file_size integer,
  uploaded_by uuid references auth.users(id) on delete set null,
  uploaded_at timestamptz default now()
);

create index if not exists idx_incident_attachments_incident
  on public.incident_attachments(incident_id);

alter table public.incidents enable row level security;
alter table public.incident_links enable row level security;
alter table public.incident_attachments enable row level security;

drop policy if exists "Incidents read" on public.incidents;
create policy "Incidents read" on public.incidents
  for select using (auth.role() = 'authenticated');

drop policy if exists "Incidents insert" on public.incidents;
create policy "Incidents insert" on public.incidents
  for insert with check (auth.uid() = reported_by);

drop policy if exists "Incidents update admin" on public.incidents;
create policy "Incidents update admin" on public.incidents
  for update using (public.is_admin_or_tech());

drop policy if exists "Incidents update reporter open" on public.incidents;
create policy "Incidents update reporter open" on public.incidents
  for update using (auth.uid() = reported_by and status = 'open')
  with check (auth.uid() = reported_by and status = 'open');

drop policy if exists "Incidents delete admin" on public.incidents;
create policy "Incidents delete admin" on public.incidents
  for delete using (public.is_admin_or_tech());

drop policy if exists "Incident links read" on public.incident_links;
create policy "Incident links read" on public.incident_links
  for select using (auth.role() = 'authenticated');

drop policy if exists "Incident links insert" on public.incident_links;
create policy "Incident links insert" on public.incident_links
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "Incident links update admin" on public.incident_links;
create policy "Incident links update admin" on public.incident_links
  for update using (public.is_admin_or_tech());

drop policy if exists "Incident links delete admin" on public.incident_links;
create policy "Incident links delete admin" on public.incident_links
  for delete using (public.is_admin_or_tech());

drop policy if exists "Incident attachments read" on public.incident_attachments;
create policy "Incident attachments read" on public.incident_attachments
  for select using (auth.role() = 'authenticated');

drop policy if exists "Incident attachments insert" on public.incident_attachments;
create policy "Incident attachments insert" on public.incident_attachments
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "Incident attachments delete admin" on public.incident_attachments;
create policy "Incident attachments delete admin" on public.incident_attachments
  for delete using (public.is_admin_or_tech() or auth.uid() = uploaded_by);

insert into storage.buckets (id, name, public)
values ('incident-attachments', 'incident-attachments', false)
on conflict (id) do nothing;

drop policy if exists "Incident attachments storage read" on storage.objects;
create policy "Incident attachments storage read" on storage.objects
  for select using (bucket_id = 'incident-attachments' and auth.role() = 'authenticated');

drop policy if exists "Incident attachments storage insert" on storage.objects;
create policy "Incident attachments storage insert" on storage.objects
  for insert with check (bucket_id = 'incident-attachments' and auth.role() = 'authenticated');

drop policy if exists "Incident attachments storage delete" on storage.objects;
create policy "Incident attachments storage delete" on storage.objects
  for delete using (bucket_id = 'incident-attachments' and (public.is_admin_or_tech() or auth.uid() = owner));
