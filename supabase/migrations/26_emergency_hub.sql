-- Migration 26: Emergency hub protocols + contacts
-- Purpose: Data-driven emergency hub content

create table if not exists public.emergency_protocols (
  id uuid default uuid_generate_v4() primary key,
  slug text not null,
  title_key text not null,
  description_key text,
  steps_key text,
  category text,
  severity text,
  sort_order integer default 0,
  active boolean default true,
  created_at timestamptz default now()
);

create unique index if not exists idx_emergency_protocols_slug
  on public.emergency_protocols(slug);

create table if not exists public.emergency_contacts (
  id uuid default uuid_generate_v4() primary key,
  label_key text not null,
  phone text not null,
  priority integer default 0,
  category text,
  active boolean default true,
  created_at timestamptz default now()
);

create index if not exists idx_emergency_contacts_priority
  on public.emergency_contacts(priority);

alter table public.emergency_protocols enable row level security;
alter table public.emergency_contacts enable row level security;

drop policy if exists "Emergency protocols read" on public.emergency_protocols;
create policy "Emergency protocols read" on public.emergency_protocols
  for select using (auth.role() = 'authenticated');

drop policy if exists "Emergency protocols write admin" on public.emergency_protocols;
create policy "Emergency protocols write admin" on public.emergency_protocols
  for all using (public.is_admin_or_tech());

drop policy if exists "Emergency contacts read" on public.emergency_contacts;
create policy "Emergency contacts read" on public.emergency_contacts
  for select using (auth.role() = 'authenticated');

drop policy if exists "Emergency contacts write admin" on public.emergency_contacts;
create policy "Emergency contacts write admin" on public.emergency_contacts
  for all using (public.is_admin_or_tech());

insert into public.emergency_contacts (label_key, phone, priority, category, active)
values
  ('emergency.contacts.general', '112', 1, 'general', true),
  ('emergency.contacts.fire', '101', 2, 'fire', true),
  ('emergency.contacts.medical', '103', 3, 'medical', true),
  ('emergency.contacts.police', '102', 4, 'police', true),
  ('emergency.contacts.gas', '104', 5, 'utility', true),
  ('emergency.contacts.security', '(71) 000-00-00', 6, 'campus', true)
on conflict do nothing;

insert into public.emergency_protocols (slug, title_key, description_key, steps_key, category, severity, sort_order, active)
values
  ('fire', 'emergency.protocols.fire.title', 'emergency.protocols.fire.description', 'emergency.protocols.fire.steps', 'fire', 'critical', 1, true),
  ('spill', 'emergency.protocols.spill.title', 'emergency.protocols.spill.description', 'emergency.protocols.spill.steps', 'chemical', 'high', 2, true),
  ('chemical_burn', 'emergency.protocols.chemical_burn.title', 'emergency.protocols.chemical_burn.description', 'emergency.protocols.chemical_burn.steps', 'chemical', 'high', 3, true),
  ('shock', 'emergency.protocols.shock.title', 'emergency.protocols.shock.description', 'emergency.protocols.shock.steps', 'electrical', 'critical', 4, true),
  ('trauma', 'emergency.protocols.trauma.title', 'emergency.protocols.trauma.description', 'emergency.protocols.trauma.steps', 'medical', 'high', 5, true)
on conflict (slug) do update set
  title_key = excluded.title_key,
  description_key = excluded.description_key,
  steps_key = excluded.steps_key,
  category = excluded.category,
  severity = excluded.severity,
  sort_order = excluded.sort_order,
  active = excluded.active;
