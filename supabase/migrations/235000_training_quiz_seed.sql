-- Migration 23: Training Quiz Questions
-- Purpose: Add support for quiz-based training verification

create table if not exists public.training_questions (
    id uuid not null default gen_random_uuid(),
    module_slug text not null,
    question_key text not null,
    options_key text not null,
    correct_index integer not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint training_questions_pkey primary key (id),
    constraint training_questions_module_slug_fkey foreign key (module_slug) references public.training_modules (slug)
);

-- RLS Policies
alter table public.training_questions enable row level security;

drop policy if exists "Enable read access for authenticated users" on public.training_questions;
create policy "Enable read access for authenticated users" on public.training_questions
    for select using (auth.role() = 'authenticated');

-- Seed Data
insert into public.training_questions (module_slug, question_key, options_key, correct_index)
values
    -- Basic Lab Safety
    ('basic_lab_safety', 'training.modules.basic_lab_safety.quiz.q1', 'training.modules.basic_lab_safety.quiz.o1', 1),
    ('basic_lab_safety', 'training.modules.basic_lab_safety.quiz.q2', 'training.modules.basic_lab_safety.quiz.o2', 2),
    
    -- Chemical Handling
    ('chemical_handling', 'training.modules.chemical_handling.quiz.q1', 'training.modules.chemical_handling.quiz.o1', 0),
    ('chemical_handling', 'training.modules.chemical_handling.quiz.q2', 'training.modules.chemical_handling.quiz.o2', 2),

    -- Storage Compatibility
    ('storage_compatibility', 'training.modules.storage_compatibility.quiz.q1', 'training.modules.storage_compatibility.quiz.o1', 1),
    ('storage_compatibility', 'training.modules.storage_compatibility.quiz.q2', 'training.modules.storage_compatibility.quiz.o2', 0),

    -- Waste Handling
    ('waste_handling', 'training.modules.waste_handling.quiz.q1', 'training.modules.waste_handling.quiz.o1', 2),
    ('waste_handling', 'training.modules.waste_handling.quiz.q2', 'training.modules.waste_handling.quiz.o2', 1),

    -- Equipment Safety
    ('equipment_safety', 'training.modules.equipment_safety.quiz.q1', 'training.modules.equipment_safety.quiz.o1', 3),

    -- Inventory Receiving
    ('inventory_receiving', 'training.modules.inventory_receiving.quiz.q1', 'training.modules.inventory_receiving.quiz.o1', 1)
on conflict do nothing;
