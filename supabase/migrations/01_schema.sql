-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- LOCATIONS
create table if not exists public.locations (
    id uuid default uuid_generate_v4() primary key,
    name text not null,
    room text,
    cabinet text,
    shelf text,
    storage_type text, -- 'cabinet', 'shelf', 'fridge', 'bin'
    constraints jsonb default '{}'::jsonb, -- e.g. { "allowed_hazards": ["flammable"] }
    parent_id uuid references public.locations(id),
    created_at timestamptz default now()
);

-- INVENTORY Items (The definition of a chemical/equipment)
create table if not exists public.inventory (
    id uuid default uuid_generate_v4() primary key,
    name text not null,
    category text not null, -- 'reagent', 'glassware', 'equipment'
    hazard_groups text[], -- ['flammable', 'toxic']
    unit text,
    min_stock numeric default 0,
    notes text,
    ghs text[], -- Array of GHS codes 'GHS01', etc.
    location text, -- Legacy string location, to be phased out for location_id relation in lots
    quantity numeric default 0, -- Total aggregated quantity (denormalized for easy access)
    expiry_date date, -- Earliest expiry (denormalized)
    created_at timestamptz default now()
);

-- LOTS (Specific instances/bottles of an item)
create table if not exists public.lots (
    id uuid default uuid_generate_v4() primary key,
    item_id uuid references public.inventory(id) on delete cascade not null,
    location_id uuid references public.locations(id) on delete set null,
    lot_number text,
    quantity numeric not null default 0,
    unit text,
    status text default 'active', -- 'active', 'consumed', 'disposed'
    received_at timestamptz default now(),
    expiry_at date,
    created_at timestamptz default now()
);

-- SDS Documents
create table if not exists public.sds_docs (
    id uuid default uuid_generate_v4() primary key,
    item_id uuid references public.inventory(id) on delete cascade,
    url text, -- Remote URL
    file_path text, -- Supabase Storage path
    revision_date date,
    created_at timestamptz default now()
);

-- WASTE Logs
create table if not exists public.waste_logs (
    id uuid default uuid_generate_v4() primary key,
    lot_id uuid references public.lots(id) on delete set null,
    item_name text not null, -- Store name in case lot/item is deleted
    description text,
    hazard_groups text[],
    quantity numeric,
    unit text,
    disposal_method text,
    handler_user_id uuid references auth.users(id),
    date timestamptz default now(),
    created_at timestamptz default now()
);

-- ACTIVITY / AUDIT Logs
create table if not exists public.activity_logs (
    id uuid default uuid_generate_v4() primary key,
    actor_user_id uuid references auth.users(id),
    user_name text, -- Denormalized for display if user deleted
    action text not null, -- 'create', 'update', 'delete', 'move'
    entity_type text, -- 'item', 'lot', 'location'
    entity_id uuid,
    details text,
    timestamp timestamptz default now()
);

-- Enable Row Level Security (RLS) on all tables
alter table public.locations enable row level security;
alter table public.inventory enable row level security;
alter table public.lots enable row level security;
alter table public.sds_docs enable row level security;
alter table public.waste_logs enable row level security;
alter table public.activity_logs enable row level security;
