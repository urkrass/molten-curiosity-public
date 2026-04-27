-- Migration 19: Curriculum planning + requirements
-- Purpose: Connect curriculum modules to inventory availability

create table if not exists public.modules (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  grade_level text,
  tags text[],
  created_at timestamptz default now()
);

create table if not exists public.experiments (
  id uuid default uuid_generate_v4() primary key,
  module_id text,
  name text not null,
  protocol jsonb,
  media jsonb,
  safety jsonb,
  created_at timestamptz default now()
);

create table if not exists public.experiment_requirements (
  id uuid default uuid_generate_v4() primary key,
  experiment_id text,
  item_id uuid references public.inventory(id) on delete set null,
  item_name text,
  requirement_type text default 'fixed',
  quantity numeric default 0,
  unit text,
  group_size integer,
  hazard_notes text,
  prep_notes text,
  is_consumable boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.module_plans (
  id uuid default uuid_generate_v4() primary key,
  module_id text,
  planned_for date,
  class_size integer default 30,
  notes text,
  teacher_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.modules
  add column if not exists description text,
  add column if not exists grade_level text,
  add column if not exists tags text[],
  add column if not exists created_at timestamptz default now();

alter table public.experiments
  add column if not exists module_id text,
  add column if not exists protocol jsonb,
  add column if not exists media jsonb,
  add column if not exists safety jsonb,
  add column if not exists created_at timestamptz default now();

alter table public.experiment_requirements
  add column if not exists experiment_id text,
  add column if not exists item_id uuid,
  add column if not exists item_name text,
  add column if not exists requirement_type text default 'fixed',
  add column if not exists quantity numeric default 0,
  add column if not exists unit text,
  add column if not exists group_size integer,
  add column if not exists hazard_notes text,
  add column if not exists prep_notes text,
  add column if not exists is_consumable boolean default true,
  add column if not exists created_at timestamptz default now();

alter table public.module_plans
  add column if not exists module_id text,
  add column if not exists planned_for date,
  add column if not exists class_size integer default 30,
  add column if not exists notes text,
  add column if not exists teacher_user_id uuid,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

create index if not exists idx_experiments_module_id
  on public.experiments(module_id);

create index if not exists idx_experiment_requirements_experiment
  on public.experiment_requirements(experiment_id);

create index if not exists idx_experiment_requirements_item
  on public.experiment_requirements(item_id);

create index if not exists idx_module_plans_module
  on public.module_plans(module_id);

create unique index if not exists idx_module_plans_module_unique
  on public.module_plans(module_id);

create or replace function public.is_teacher_or_admin()
returns boolean as $$
begin
  return public.profile_role(auth.uid()) in ('admin', 'lab_tech', 'lab_technician', 'teacher');
end;
$$ language plpgsql stable;

alter table public.modules enable row level security;
alter table public.experiments enable row level security;
alter table public.experiment_requirements enable row level security;
alter table public.module_plans enable row level security;

drop policy if exists "Modules read all" on public.modules;
create policy "Modules read all" on public.modules
  for select using (auth.role() = 'authenticated');

drop policy if exists "Modules write admin/tech" on public.modules;
create policy "Modules write admin/tech" on public.modules
  for all using (public.is_admin_or_tech());

drop policy if exists "Experiments read all" on public.experiments;
create policy "Experiments read all" on public.experiments
  for select using (auth.role() = 'authenticated');

drop policy if exists "Experiments write admin/tech" on public.experiments;
create policy "Experiments write admin/tech" on public.experiments
  for all using (public.is_admin_or_tech());

drop policy if exists "Experiment requirements read all" on public.experiment_requirements;
create policy "Experiment requirements read all" on public.experiment_requirements
  for select using (auth.role() = 'authenticated');

drop policy if exists "Experiment requirements write admin/tech" on public.experiment_requirements;
create policy "Experiment requirements write admin/tech" on public.experiment_requirements
  for all using (public.is_admin_or_tech());

drop policy if exists "Module plans read all" on public.module_plans;
create policy "Module plans read all" on public.module_plans
  for select using (auth.role() = 'authenticated');

drop policy if exists "Module plans insert teacher/admin" on public.module_plans;
create policy "Module plans insert teacher/admin" on public.module_plans
  for insert with check (public.is_teacher_or_admin());

drop policy if exists "Module plans update teacher/admin" on public.module_plans;
create policy "Module plans update teacher/admin" on public.module_plans
  for update using (public.is_teacher_or_admin());

drop policy if exists "Module plans delete teacher/admin" on public.module_plans;
create policy "Module plans delete teacher/admin" on public.module_plans
  for delete using (public.is_teacher_or_admin());
