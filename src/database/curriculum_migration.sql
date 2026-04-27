-- Curriculum Modules
create table if not exists public.modules (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  image_url text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Experiments
create table if not exists public.experiments (
  id uuid default uuid_generate_v4() primary key,
  module_id uuid references public.modules(id),
  name text not null,
  description text,
  difficulty text, -- 'Beginner', 'Advanced'
  duration_minutes integer,
  procedure_steps jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Experiment Requirements (Items needed)
create table if not exists public.experiment_requirements (
  id uuid default uuid_generate_v4() primary key,
  experiment_id uuid references public.experiments(id),
  item_name text not null, -- Name to match in Inventory
  quantity numeric not null,
  unit text,
  type text default 'fixed', -- 'fixed', 'per-student', 'per-group'
  group_size integer default 1
);

-- RLS Policies
alter table public.modules enable row level security;
alter table public.experiments enable row level security;
alter table public.experiment_requirements enable row level security;

-- VIEW: All can view
create policy "Curriculum Viewable by All" on public.modules for select using (true);
create policy "Experiments Viewable by All" on public.experiments for select using (true);
create policy "Requirements Viewable by All" on public.experiment_requirements for select using (true);

-- EDIT: Teachers/Admins only
create policy "Curriculum Editable by Teachers" on public.modules for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'teacher'))
);
create policy "Experiments Editable by Teachers" on public.experiments for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'teacher'))
);
create policy "Requirements Editable by Teachers" on public.experiment_requirements for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'teacher'))
);
