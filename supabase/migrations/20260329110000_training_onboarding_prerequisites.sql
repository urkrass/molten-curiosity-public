-- Restore training/onboarding prerequisites before multi-role auth seeds them.
-- Migration 21 owns RLS and the full onboarding subsystem; this earlier
-- migration only makes zero-state replay possible for 20260329120000.

create table if not exists public.training_modules (
  id uuid default uuid_generate_v4() primary key,
  slug text not null,
  title_key text,
  summary_key text,
  content_key text,
  risk_level text default 'low',
  active boolean default true,
  created_at timestamptz default now()
);

create unique index if not exists idx_training_modules_slug
  on public.training_modules(slug);

create table if not exists public.training_requirements (
  id uuid default uuid_generate_v4() primary key,
  module_id uuid references public.training_modules(id) on delete cascade,
  role text not null,
  required boolean default true,
  expires_after_days integer,
  created_at timestamptz default now()
);

create index if not exists idx_training_requirements_role
  on public.training_requirements(role);

create unique index if not exists idx_training_requirements_module_role
  on public.training_requirements(module_id, role);

create table if not exists public.onboarding_checklists (
  id uuid default uuid_generate_v4() primary key,
  role text not null,
  title_key text,
  active boolean default true,
  created_at timestamptz default now()
);

create unique index if not exists idx_onboarding_checklists_role
  on public.onboarding_checklists(role);

create table if not exists public.onboarding_items (
  id uuid default uuid_generate_v4() primary key,
  checklist_id uuid references public.onboarding_checklists(id) on delete cascade,
  item_key text not null,
  description_key text,
  order_index integer default 0,
  required boolean default true,
  created_at timestamptz default now()
);

create index if not exists idx_onboarding_items_checklist
  on public.onboarding_items(checklist_id);

create unique index if not exists idx_onboarding_items_key
  on public.onboarding_items(checklist_id, item_key);
