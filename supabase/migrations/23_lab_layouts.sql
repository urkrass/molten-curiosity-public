-- Migration 23: Lab layout persistence
-- Purpose: Save 3D lab editor layout safely

create table if not exists public.lab_layouts (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  layout jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null
);

create unique index if not exists idx_lab_layouts_name
  on public.lab_layouts(name);

alter table public.lab_layouts enable row level security;

drop policy if exists "Lab layouts read" on public.lab_layouts;
create policy "Lab layouts read" on public.lab_layouts
  for select using (auth.role() = 'authenticated');

drop policy if exists "Lab layouts write admin" on public.lab_layouts;
create policy "Lab layouts write admin" on public.lab_layouts
  for all using (public.is_admin_or_tech());

insert into public.lab_layouts (name, layout)
values ('default', '{"placedItems": [], "walls": [], "version": 1}'::jsonb)
on conflict (name) do nothing;
