-- Migration 21: Training + onboarding subsystem
-- Purpose: Track training completion and onboarding checklists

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

create table if not exists public.training_completions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  module_id uuid references public.training_modules(id) on delete cascade,
  completed_at timestamptz default now(),
  expires_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  notes text
);

create unique index if not exists idx_training_completions_user_module
  on public.training_completions(user_id, module_id);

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

create table if not exists public.onboarding_progress (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  item_id uuid references public.onboarding_items(id) on delete cascade,
  completed_at timestamptz default now()
);

create unique index if not exists idx_onboarding_progress_user_item
  on public.onboarding_progress(user_id, item_id);

create table if not exists public.action_gates (
  action_key text primary key,
  label_key text,
  required_module_slugs text[] default ARRAY[]::text[],
  require_ack boolean default false,
  roles text[],
  active boolean default true,
  created_at timestamptz default now()
);

alter table public.training_modules enable row level security;
alter table public.training_requirements enable row level security;
alter table public.training_completions enable row level security;
alter table public.onboarding_checklists enable row level security;
alter table public.onboarding_items enable row level security;
alter table public.onboarding_progress enable row level security;
alter table public.action_gates enable row level security;

drop policy if exists "Training modules read" on public.training_modules;
create policy "Training modules read" on public.training_modules
  for select using (auth.role() = 'authenticated');

drop policy if exists "Training modules write admin" on public.training_modules;
create policy "Training modules write admin" on public.training_modules
  for all using (public.is_admin_or_tech());

drop policy if exists "Training requirements read" on public.training_requirements;
create policy "Training requirements read" on public.training_requirements
  for select using (auth.role() = 'authenticated');

drop policy if exists "Training requirements write admin" on public.training_requirements;
create policy "Training requirements write admin" on public.training_requirements
  for all using (public.is_admin_or_tech());

drop policy if exists "Training completions read own" on public.training_completions;
create policy "Training completions read own" on public.training_completions
  for select using (auth.uid() = user_id);

drop policy if exists "Training completions read admin" on public.training_completions;
create policy "Training completions read admin" on public.training_completions
  for select using (public.is_admin_or_tech());

drop policy if exists "Training completions insert own" on public.training_completions;
create policy "Training completions insert own" on public.training_completions
  for insert with check (auth.uid() = user_id);

drop policy if exists "Training completions update own" on public.training_completions;
create policy "Training completions update own" on public.training_completions
  for update using (auth.uid() = user_id);

drop policy if exists "Training completions update admin" on public.training_completions;
create policy "Training completions update admin" on public.training_completions
  for update using (public.is_admin_or_tech());

drop policy if exists "Training completions delete own" on public.training_completions;
create policy "Training completions delete own" on public.training_completions
  for delete using (auth.uid() = user_id);

drop policy if exists "Training completions delete admin" on public.training_completions;
create policy "Training completions delete admin" on public.training_completions
  for delete using (public.is_admin_or_tech());

drop policy if exists "Onboarding checklists read" on public.onboarding_checklists;
create policy "Onboarding checklists read" on public.onboarding_checklists
  for select using (auth.role() = 'authenticated');

drop policy if exists "Onboarding checklists write admin" on public.onboarding_checklists;
create policy "Onboarding checklists write admin" on public.onboarding_checklists
  for all using (public.is_admin_or_tech());

drop policy if exists "Onboarding items read" on public.onboarding_items;
create policy "Onboarding items read" on public.onboarding_items
  for select using (auth.role() = 'authenticated');

drop policy if exists "Onboarding items write admin" on public.onboarding_items;
create policy "Onboarding items write admin" on public.onboarding_items
  for all using (public.is_admin_or_tech());

drop policy if exists "Onboarding progress read own" on public.onboarding_progress;
create policy "Onboarding progress read own" on public.onboarding_progress
  for select using (auth.uid() = user_id);

drop policy if exists "Onboarding progress read admin" on public.onboarding_progress;
create policy "Onboarding progress read admin" on public.onboarding_progress
  for select using (public.is_admin_or_tech());

drop policy if exists "Onboarding progress write own" on public.onboarding_progress;
create policy "Onboarding progress write own" on public.onboarding_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "Onboarding progress update own" on public.onboarding_progress;
create policy "Onboarding progress update own" on public.onboarding_progress
  for update using (auth.uid() = user_id);

drop policy if exists "Onboarding progress delete own" on public.onboarding_progress;
create policy "Onboarding progress delete own" on public.onboarding_progress
  for delete using (auth.uid() = user_id);

drop policy if exists "Action gates read" on public.action_gates;
create policy "Action gates read" on public.action_gates
  for select using (auth.role() = 'authenticated');

drop policy if exists "Action gates write admin" on public.action_gates;
create policy "Action gates write admin" on public.action_gates
  for all using (public.is_admin_or_tech());
