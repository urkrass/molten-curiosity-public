-- Migration 38: Practical science service QMS architecture
-- Purpose: Reframe the product around auditable lab sessions, controlled
-- documents, safety-program controls, split incident detail tables, and
-- traceable closeout evidence for school chemistry operations.

create or replace function public.touch_updated_at_column()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.controlled_documents (
  id uuid default uuid_generate_v4() primary key,
  document_type text not null default 'sop',
  title text not null,
  document_code text,
  module_id uuid references public.modules(id) on delete set null,
  experiment_id uuid references public.experiments(id) on delete set null,
  version text not null default '1.0',
  status text not null default 'draft',
  effective_at timestamptz,
  review_due_at timestamptz,
  owner_user_id uuid references auth.users(id) on delete set null,
  owner_name text,
  approval_notes text,
  file_path text,
  content text,
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.controlled_documents drop constraint if exists controlled_documents_type_check;
  alter table public.controlled_documents add constraint controlled_documents_type_check
    check (document_type in ('sop', 'risk_assessment', 'work_instruction', 'chp', 'policy', 'session_pack'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.controlled_documents drop constraint if exists controlled_documents_status_check;
  alter table public.controlled_documents add constraint controlled_documents_status_check
    check (status in ('draft', 'approved', 'retired'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_controlled_documents_module_status
  on public.controlled_documents(module_id, status);

create index if not exists idx_controlled_documents_review_due
  on public.controlled_documents(review_due_at);

drop trigger if exists controlled_documents_touch_updated_at on public.controlled_documents;
create trigger controlled_documents_touch_updated_at
  before update on public.controlled_documents
  for each row execute function public.touch_updated_at_column();

create table if not exists public.document_reviews (
  id uuid default uuid_generate_v4() primary key,
  document_id uuid not null references public.controlled_documents(id) on delete cascade,
  review_type text not null default 'scheduled',
  status text not null default 'pending',
  due_at timestamptz,
  reviewed_at timestamptz,
  reviewer_user_id uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

do $$
begin
  alter table public.document_reviews drop constraint if exists document_reviews_status_check;
  alter table public.document_reviews add constraint document_reviews_status_check
    check (status in ('pending', 'completed', 'overdue'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_document_reviews_document
  on public.document_reviews(document_id, due_at desc);

create table if not exists public.chemical_hygiene_plans (
  id uuid default uuid_generate_v4() primary key,
  controlled_document_id uuid references public.controlled_documents(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  module_id uuid references public.modules(id) on delete set null,
  scope text,
  status text not null default 'active',
  responsible_user_id uuid references auth.users(id) on delete set null,
  responsible_name text,
  annual_review_due_at timestamptz,
  last_reviewed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.chemical_hygiene_plans drop constraint if exists chemical_hygiene_plans_status_check;
  alter table public.chemical_hygiene_plans add constraint chemical_hygiene_plans_status_check
    check (status in ('active', 'archived'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists chemical_hygiene_plans_touch_updated_at on public.chemical_hygiene_plans;
create trigger chemical_hygiene_plans_touch_updated_at
  before update on public.chemical_hygiene_plans
  for each row execute function public.touch_updated_at_column();

create table if not exists public.responsibility_assignments (
  id uuid default uuid_generate_v4() primary key,
  assignment_type text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id uuid references public.modules(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  assigned_by uuid references auth.users(id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.responsibility_assignments drop constraint if exists responsibility_assignments_type_check;
  alter table public.responsibility_assignments add constraint responsibility_assignments_type_check
    check (assignment_type in ('lab_safety_officer', 'responsible_teacher', 'osh_officer', 'document_owner', 'session_approver', 'medical_reviewer'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_responsibility_assignments_scope
  on public.responsibility_assignments(assignment_type, active, module_id, location_id);

drop trigger if exists responsibility_assignments_touch_updated_at on public.responsibility_assignments;
create trigger responsibility_assignments_touch_updated_at
  before update on public.responsibility_assignments
  for each row execute function public.touch_updated_at_column();

create table if not exists public.lab_sessions (
  id uuid default uuid_generate_v4() primary key,
  session_code text not null unique,
  module_id uuid not null references public.modules(id) on delete cascade,
  module_plan_id uuid references public.module_plans(id) on delete set null,
  controlled_document_id uuid references public.controlled_documents(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  assigned_teacher_user_id uuid references auth.users(id) on delete set null,
  assigned_teacher_name text,
  curriculum_objective text,
  service_outcome text,
  planned_for timestamptz,
  status text not null default 'planned',
  emergency_ready boolean not null default false,
  teacher_authorized boolean not null default false,
  readiness_confirmed_at timestamptz,
  readiness_confirmed_by uuid references auth.users(id) on delete set null,
  started_at timestamptz,
  closed_at timestamptz,
  evidence_pack_generated_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.lab_sessions drop constraint if exists lab_sessions_status_check;
  alter table public.lab_sessions add constraint lab_sessions_status_check
    check (status in ('planned', 'ready', 'active', 'closed', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_lab_sessions_module_status
  on public.lab_sessions(module_id, status, planned_for desc, created_at desc);

drop trigger if exists lab_sessions_touch_updated_at on public.lab_sessions;
create trigger lab_sessions_touch_updated_at
  before update on public.lab_sessions
  for each row execute function public.touch_updated_at_column();

create table if not exists public.session_materials (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade,
  material_key text not null,
  experiment_id uuid references public.experiments(id) on delete set null,
  item_id uuid references public.inventory(id) on delete set null,
  item_name text not null,
  required_qty numeric not null default 0,
  planned_qty numeric not null default 0,
  issued_qty numeric not null default 0,
  returned_qty numeric not null default 0,
  unit text,
  status text not null default 'planned',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, material_key)
);

do $$
begin
  alter table public.session_materials drop constraint if exists session_materials_status_check;
  alter table public.session_materials add constraint session_materials_status_check
    check (status in ('planned', 'issued', 'returned', 'short'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.session_materials drop constraint if exists session_materials_required_qty_check;
  alter table public.session_materials add constraint session_materials_required_qty_check
    check (required_qty >= 0 and planned_qty >= 0 and issued_qty >= 0 and returned_qty >= 0);
exception
  when duplicate_object then null;
end $$;

drop trigger if exists session_materials_touch_updated_at on public.session_materials;
create trigger session_materials_touch_updated_at
  before update on public.session_materials
  for each row execute function public.touch_updated_at_column();

create table if not exists public.session_readiness_signoffs (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade,
  signoff_type text not null default 'pre_session',
  completed_by uuid references auth.users(id) on delete set null,
  completed_at timestamptz not null default now(),
  checklist jsonb not null default '{}'::jsonb,
  notes text,
  unique (session_id, signoff_type)
);

create table if not exists public.session_briefings (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade,
  audience text not null default 'students',
  attendee_count integer,
  summary text,
  absent_students text,
  recorded_by uuid references auth.users(id) on delete set null,
  occurred_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id)
);

drop trigger if exists session_briefings_touch_updated_at on public.session_briefings;
create trigger session_briefings_touch_updated_at
  before update on public.session_briefings
  for each row execute function public.touch_updated_at_column();

create table if not exists public.session_learning_evidence (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade,
  evidence_type text not null default 'session_outcome',
  title text,
  summary text,
  competency_outcome text,
  artifact_url text,
  entered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, evidence_type)
);

drop trigger if exists session_learning_evidence_touch_updated_at on public.session_learning_evidence;
create trigger session_learning_evidence_touch_updated_at
  before update on public.session_learning_evidence
  for each row execute function public.touch_updated_at_column();

create table if not exists public.waste_disposal_evidence (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade unique,
  manifest_id uuid references public.waste_manifests(id) on delete set null,
  container_ids jsonb,
  transporter text,
  route_notes text,
  disposal_status text not null default 'documented',
  documented_by uuid references auth.users(id) on delete set null,
  documented_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.waste_disposal_evidence drop constraint if exists waste_disposal_evidence_status_check;
  alter table public.waste_disposal_evidence add constraint waste_disposal_evidence_status_check
    check (disposal_status in ('documented', 'pending', 'closed'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists waste_disposal_evidence_touch_updated_at on public.waste_disposal_evidence;
create trigger waste_disposal_evidence_touch_updated_at
  before update on public.waste_disposal_evidence
  for each row execute function public.touch_updated_at_column();

create table if not exists public.session_closeouts (
  id uuid default uuid_generate_v4() primary key,
  session_id uuid not null references public.lab_sessions(id) on delete cascade unique,
  material_reconciled boolean not null default false,
  waste_closed boolean not null default false,
  incidents_reviewed boolean not null default false,
  post_session_review text,
  learning_summary text,
  nonconformity_summary text,
  closeout_status text not null default 'open',
  closed_by uuid references auth.users(id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.session_closeouts drop constraint if exists session_closeouts_status_check;
  alter table public.session_closeouts add constraint session_closeouts_status_check
    check (closeout_status in ('open', 'closed'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists session_closeouts_touch_updated_at on public.session_closeouts;
create trigger session_closeouts_touch_updated_at
  before update on public.session_closeouts
  for each row execute function public.touch_updated_at_column();

create table if not exists public.lab_inspections (
  id uuid default uuid_generate_v4() primary key,
  inspection_code text,
  title text not null,
  inspection_type text not null default 'routine',
  module_id uuid references public.modules(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  status text not null default 'open',
  scheduled_for timestamptz,
  completed_at timestamptz,
  inspector_user_id uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.lab_inspections drop constraint if exists lab_inspections_type_check;
  alter table public.lab_inspections add constraint lab_inspections_type_check
    check (inspection_type in ('routine', 'session', 'incident_follow_up', 'document_review'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.lab_inspections drop constraint if exists lab_inspections_status_check;
  alter table public.lab_inspections add constraint lab_inspections_status_check
    check (status in ('open', 'completed', 'verified'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists lab_inspections_touch_updated_at on public.lab_inspections;
create trigger lab_inspections_touch_updated_at
  before update on public.lab_inspections
  for each row execute function public.touch_updated_at_column();

create table if not exists public.inspection_findings (
  id uuid default uuid_generate_v4() primary key,
  inspection_id uuid not null references public.lab_inspections(id) on delete cascade,
  severity text not null default 'medium',
  summary text not null,
  status text not null default 'open',
  due_at timestamptz,
  corrective_action_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.inspection_findings drop constraint if exists inspection_findings_severity_check;
  alter table public.inspection_findings add constraint inspection_findings_severity_check
    check (severity in ('low', 'medium', 'high', 'critical'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.inspection_findings drop constraint if exists inspection_findings_status_check;
  alter table public.inspection_findings add constraint inspection_findings_status_check
    check (status in ('open', 'closed'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists inspection_findings_touch_updated_at on public.inspection_findings;
create trigger inspection_findings_touch_updated_at
  before update on public.inspection_findings
  for each row execute function public.touch_updated_at_column();

create table if not exists public.corrective_actions (
  id uuid default uuid_generate_v4() primary key,
  source_type text not null,
  source_id uuid,
  title text not null,
  description text,
  status text not null default 'open',
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.corrective_actions drop constraint if exists corrective_actions_source_type_check;
  alter table public.corrective_actions add constraint corrective_actions_source_type_check
    check (source_type in ('session', 'inspection', 'incident', 'document', 'manual'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.corrective_actions drop constraint if exists corrective_actions_status_check;
  alter table public.corrective_actions add constraint corrective_actions_status_check
    check (status in ('open', 'in_progress', 'verified', 'closed'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_corrective_actions_source
  on public.corrective_actions(source_type, source_id);

drop trigger if exists corrective_actions_touch_updated_at on public.corrective_actions;
create trigger corrective_actions_touch_updated_at
  before update on public.corrective_actions
  for each row execute function public.touch_updated_at_column();

create table if not exists public.record_retention_rules (
  id uuid default uuid_generate_v4() primary key,
  record_type text not null unique,
  retention_years integer not null,
  legal_basis text,
  locked_on_close boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.record_holds (
  id uuid default uuid_generate_v4() primary key,
  record_type text not null,
  record_id uuid not null,
  hold_reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  released_at timestamptz
);

alter table public.incidents
  add column if not exists case_type text,
  add column if not exists lab_session_id uuid references public.lab_sessions(id) on delete set null,
  add column if not exists reviewer_user_id uuid references auth.users(id) on delete set null,
  add column if not exists restricted_access boolean not null default false,
  add column if not exists resolution_notes text;

update public.incidents i
set case_type = case
  when i.incident_type = 'near_miss' then 'near_miss'
  when exists (
    select 1
    from public.user_roles ur
    where ur.user_id = i.reported_by
      and ur.role in ('master_admin', 'admin', 'lab_tech', 'teacher')
  ) then 'employee_incident'
  else 'student_incident'
end
where i.case_type is null;

do $$
begin
  alter table public.incidents alter column case_type set default 'near_miss';
  alter table public.incidents drop constraint if exists incidents_case_type_check;
  alter table public.incidents add constraint incidents_case_type_check
    check (case_type in ('student_incident', 'employee_incident', 'near_miss'));
exception
  when duplicate_object then null;
end $$;

create index if not exists idx_incidents_case_type
  on public.incidents(case_type, occurred_at desc);

create table if not exists public.student_incidents (
  incident_id uuid primary key references public.incidents(id) on delete cascade,
  student_name text,
  student_count integer not null default 1,
  assigned_staff_user_id uuid references auth.users(id) on delete set null,
  legal_sensitivity text not null default 'sealed',
  retention_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  alter table public.student_incidents drop constraint if exists student_incidents_sensitivity_check;
  alter table public.student_incidents add constraint student_incidents_sensitivity_check
    check (legal_sensitivity in ('sealed', 'restricted'));
exception
  when duplicate_object then null;
end $$;

drop trigger if exists student_incidents_touch_updated_at on public.student_incidents;
create trigger student_incidents_touch_updated_at
  before update on public.student_incidents
  for each row execute function public.touch_updated_at_column();

create table if not exists public.employee_incidents (
  incident_id uuid primary key references public.incidents(id) on delete cascade,
  employee_name text,
  exposure_follow_up text,
  medical_follow_up_required boolean not null default false,
  retention_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists employee_incidents_touch_updated_at on public.employee_incidents;
create trigger employee_incidents_touch_updated_at
  before update on public.employee_incidents
  for each row execute function public.touch_updated_at_column();

create table if not exists public.near_misses (
  incident_id uuid primary key references public.incidents(id) on delete cascade,
  potential_severity text,
  control_gap text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists near_misses_touch_updated_at on public.near_misses;
create trigger near_misses_touch_updated_at
  before update on public.near_misses
  for each row execute function public.touch_updated_at_column();

insert into public.student_incidents (incident_id)
select i.id
from public.incidents i
left join public.student_incidents si on si.incident_id = i.id
where i.case_type = 'student_incident'
  and si.incident_id is null;

insert into public.employee_incidents (incident_id)
select i.id
from public.incidents i
left join public.employee_incidents ei on ei.incident_id = i.id
where i.case_type = 'employee_incident'
  and ei.incident_id is null;

insert into public.near_misses (incident_id, potential_severity)
select i.id, i.severity
from public.incidents i
left join public.near_misses nm on nm.incident_id = i.id
where i.case_type = 'near_miss'
  and nm.incident_id is null;

insert into public.record_retention_rules (record_type, retention_years, legal_basis, locked_on_close)
values
  ('lab_session', 5, 'Practical science instructional service record', true),
  ('student_incident', 5, 'Student safety case record', true),
  ('employee_incident', 5, 'Employee exposure / injury record', true),
  ('controlled_document', 3, 'Controlled document history', true),
  ('corrective_action', 5, 'Corrective action traceability', true),
  ('waste_disposal_evidence', 5, 'Waste route and closeout evidence', true)
on conflict (record_type) do update
set retention_years = excluded.retention_years,
    legal_basis = excluded.legal_basis,
    locked_on_close = excluded.locked_on_close;

create or replace function public.can_view_lab_session(target_session_id uuid)
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.lab_sessions s
    where s.id = target_session_id
      and public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
  )
$$;

create or replace function public.can_edit_lab_session(target_session_id uuid)
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.lab_sessions s
    where s.id = target_session_id
      and (
        public.has_any_role(array['master_admin', 'admin', 'lab_tech'])
        or auth.uid() = s.assigned_teacher_user_id
        or auth.uid() = s.created_by
        or public.has_role('teacher')
      )
  )
$$;

create or replace function public.can_view_incident(target_incident_id uuid)
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.incidents i
    left join public.student_incidents si on si.incident_id = i.id
    where i.id = target_incident_id
      and (
        case i.case_type
          when 'student_incident' then (
            public.has_any_role(array['master_admin', 'admin', 'director'])
            or auth.uid() = i.reported_by
            or auth.uid() = i.reviewer_user_id
            or auth.uid() = si.assigned_staff_user_id
          )
          when 'employee_incident' then (
            public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director'])
            or auth.uid() = i.reported_by
            or auth.uid() = i.reviewer_user_id
          )
          else (
            public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
            or auth.uid() = i.reported_by
            or auth.uid() = i.reviewer_user_id
          )
        end
      )
  )
$$;

create or replace function public.can_manage_incident(target_incident_id uuid)
returns boolean
language sql
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.incidents i
    left join public.student_incidents si on si.incident_id = i.id
    where i.id = target_incident_id
      and (
        case i.case_type
          when 'student_incident' then (
            public.has_any_role(array['master_admin', 'admin', 'director'])
            or auth.uid() = i.reviewer_user_id
            or auth.uid() = si.assigned_staff_user_id
            or (auth.uid() = i.reported_by and i.status = 'open')
          )
          when 'employee_incident' then (
            public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director'])
            or auth.uid() = i.reviewer_user_id
            or (auth.uid() = i.reported_by and i.status = 'open')
          )
          else (
            public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
            or auth.uid() = i.reviewer_user_id
            or (auth.uid() = i.reported_by and i.status = 'open')
          )
        end
      )
  )
$$;

alter table public.controlled_documents enable row level security;
alter table public.document_reviews enable row level security;
alter table public.chemical_hygiene_plans enable row level security;
alter table public.responsibility_assignments enable row level security;
alter table public.lab_sessions enable row level security;
alter table public.session_materials enable row level security;
alter table public.session_readiness_signoffs enable row level security;
alter table public.session_briefings enable row level security;
alter table public.session_learning_evidence enable row level security;
alter table public.waste_disposal_evidence enable row level security;
alter table public.session_closeouts enable row level security;
alter table public.lab_inspections enable row level security;
alter table public.inspection_findings enable row level security;
alter table public.corrective_actions enable row level security;
alter table public.record_retention_rules enable row level security;
alter table public.record_holds enable row level security;
alter table public.student_incidents enable row level security;
alter table public.employee_incidents enable row level security;
alter table public.near_misses enable row level security;

drop policy if exists "Controlled documents read" on public.controlled_documents;
create policy "Controlled documents read" on public.controlled_documents
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Controlled documents write" on public.controlled_documents;
create policy "Controlled documents write" on public.controlled_documents
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

drop policy if exists "Document reviews read" on public.document_reviews;
create policy "Document reviews read" on public.document_reviews
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Document reviews write" on public.document_reviews;
create policy "Document reviews write" on public.document_reviews
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

drop policy if exists "CHP read" on public.chemical_hygiene_plans;
create policy "CHP read" on public.chemical_hygiene_plans
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "CHP write" on public.chemical_hygiene_plans;
create policy "CHP write" on public.chemical_hygiene_plans
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech']));

drop policy if exists "Responsibility assignments read" on public.responsibility_assignments;
create policy "Responsibility assignments read" on public.responsibility_assignments
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Responsibility assignments write" on public.responsibility_assignments;
create policy "Responsibility assignments write" on public.responsibility_assignments
  for all
  using (public.has_any_role(array['master_admin', 'admin']))
  with check (public.has_any_role(array['master_admin', 'admin']));

drop policy if exists "Lab sessions read" on public.lab_sessions;
create policy "Lab sessions read" on public.lab_sessions
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Lab sessions write" on public.lab_sessions;
create policy "Lab sessions write" on public.lab_sessions
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

drop policy if exists "Session materials read" on public.session_materials;
create policy "Session materials read" on public.session_materials
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Session materials write" on public.session_materials;
create policy "Session materials write" on public.session_materials
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Session readiness read" on public.session_readiness_signoffs;
create policy "Session readiness read" on public.session_readiness_signoffs
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Session readiness write" on public.session_readiness_signoffs;
create policy "Session readiness write" on public.session_readiness_signoffs
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Session briefings read" on public.session_briefings;
create policy "Session briefings read" on public.session_briefings
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Session briefings write" on public.session_briefings;
create policy "Session briefings write" on public.session_briefings
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Session learning evidence read" on public.session_learning_evidence;
create policy "Session learning evidence read" on public.session_learning_evidence
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Session learning evidence write" on public.session_learning_evidence;
create policy "Session learning evidence write" on public.session_learning_evidence
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Waste disposal evidence read" on public.waste_disposal_evidence;
create policy "Waste disposal evidence read" on public.waste_disposal_evidence
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Waste disposal evidence write" on public.waste_disposal_evidence;
create policy "Waste disposal evidence write" on public.waste_disposal_evidence
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Session closeouts read" on public.session_closeouts;
create policy "Session closeouts read" on public.session_closeouts
  for select using (public.can_view_lab_session(session_id));

drop policy if exists "Session closeouts write" on public.session_closeouts;
create policy "Session closeouts write" on public.session_closeouts
  for all
  using (public.can_edit_lab_session(session_id))
  with check (public.can_edit_lab_session(session_id));

drop policy if exists "Lab inspections read" on public.lab_inspections;
create policy "Lab inspections read" on public.lab_inspections
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Lab inspections write" on public.lab_inspections;
create policy "Lab inspections write" on public.lab_inspections
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

drop policy if exists "Inspection findings read" on public.inspection_findings;
create policy "Inspection findings read" on public.inspection_findings
  for select using (
    exists (
      select 1 from public.lab_inspections li
      where li.id = inspection_id
        and public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher'])
    )
  );

drop policy if exists "Inspection findings write" on public.inspection_findings;
create policy "Inspection findings write" on public.inspection_findings
  for all
  using (
    exists (
      select 1 from public.lab_inspections li
      where li.id = inspection_id
        and public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher'])
    )
  )
  with check (
    exists (
      select 1 from public.lab_inspections li
      where li.id = inspection_id
        and public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher'])
    )
  );

drop policy if exists "Corrective actions read" on public.corrective_actions;
create policy "Corrective actions read" on public.corrective_actions
  for select using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'director', 'teacher']));

drop policy if exists "Corrective actions write" on public.corrective_actions;
create policy "Corrective actions write" on public.corrective_actions
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']))
  with check (public.has_any_role(array['master_admin', 'admin', 'lab_tech', 'teacher']));

drop policy if exists "Retention rules read" on public.record_retention_rules;
create policy "Retention rules read" on public.record_retention_rules
  for select using (public.has_any_role(array['master_admin', 'admin', 'director']));

drop policy if exists "Retention rules write" on public.record_retention_rules;
create policy "Retention rules write" on public.record_retention_rules
  for all
  using (public.has_any_role(array['master_admin', 'admin']))
  with check (public.has_any_role(array['master_admin', 'admin']));

drop policy if exists "Record holds read" on public.record_holds;
create policy "Record holds read" on public.record_holds
  for select using (public.has_any_role(array['master_admin', 'admin', 'director']));

drop policy if exists "Record holds write" on public.record_holds;
create policy "Record holds write" on public.record_holds
  for all
  using (public.has_any_role(array['master_admin', 'admin', 'director']))
  with check (public.has_any_role(array['master_admin', 'admin', 'director']));

drop policy if exists "Incidents read" on public.incidents;
create policy "Incidents read" on public.incidents
  for select using (public.can_view_incident(id));

drop policy if exists "Incidents insert" on public.incidents;
create policy "Incidents insert" on public.incidents
  for insert with check (auth.uid() = reported_by and auth.role() = 'authenticated');

drop policy if exists "Incidents update admin" on public.incidents;
drop policy if exists "Incidents update reporter open" on public.incidents;
create policy "Incidents update managed" on public.incidents
  for update
  using (public.can_manage_incident(id))
  with check (public.can_manage_incident(id));

drop policy if exists "Incidents delete admin" on public.incidents;
create policy "Incidents delete managed" on public.incidents
  for delete using (public.can_manage_incident(id));

drop policy if exists "Incident links read" on public.incident_links;
create policy "Incident links read" on public.incident_links
  for select using (public.can_view_incident(incident_id));

drop policy if exists "Incident links insert" on public.incident_links;
create policy "Incident links insert" on public.incident_links
  for insert with check (public.can_manage_incident(incident_id));

drop policy if exists "Incident links update admin" on public.incident_links;
create policy "Incident links update" on public.incident_links
  for update
  using (public.can_manage_incident(incident_id))
  with check (public.can_manage_incident(incident_id));

drop policy if exists "Incident links delete admin" on public.incident_links;
create policy "Incident links delete" on public.incident_links
  for delete using (public.can_manage_incident(incident_id));

drop policy if exists "Incident attachments read" on public.incident_attachments;
create policy "Incident attachments read" on public.incident_attachments
  for select using (public.can_view_incident(incident_id));

drop policy if exists "Incident attachments insert" on public.incident_attachments;
create policy "Incident attachments insert" on public.incident_attachments
  for insert with check (public.can_manage_incident(incident_id));

drop policy if exists "Incident attachments delete admin" on public.incident_attachments;
create policy "Incident attachments delete" on public.incident_attachments
  for delete using (public.can_manage_incident(incident_id));

drop policy if exists "Student incidents read" on public.student_incidents;
create policy "Student incidents read" on public.student_incidents
  for select using (public.can_view_incident(incident_id));

drop policy if exists "Student incidents write" on public.student_incidents;
create policy "Student incidents write" on public.student_incidents
  for all
  using (public.can_manage_incident(incident_id))
  with check (public.can_manage_incident(incident_id));

drop policy if exists "Employee incidents read" on public.employee_incidents;
create policy "Employee incidents read" on public.employee_incidents
  for select using (public.can_view_incident(incident_id));

drop policy if exists "Employee incidents write" on public.employee_incidents;
create policy "Employee incidents write" on public.employee_incidents
  for all
  using (public.can_manage_incident(incident_id))
  with check (public.can_manage_incident(incident_id));

drop policy if exists "Near misses read" on public.near_misses;
create policy "Near misses read" on public.near_misses
  for select using (public.can_view_incident(incident_id));

drop policy if exists "Near misses write" on public.near_misses;
create policy "Near misses write" on public.near_misses
  for all
  using (public.can_manage_incident(incident_id))
  with check (public.can_manage_incident(incident_id));

drop policy if exists "Incident attachments storage read" on storage.objects;
create policy "Incident attachments storage read" on storage.objects
  for select using (
    bucket_id = 'incident-attachments'
    and public.can_view_incident(nullif(split_part(name, '/', 1), '')::uuid)
  );

drop policy if exists "Incident attachments storage insert" on storage.objects;
create policy "Incident attachments storage insert" on storage.objects
  for insert with check (
    bucket_id = 'incident-attachments'
    and public.can_manage_incident(nullif(split_part(name, '/', 1), '')::uuid)
  );

drop policy if exists "Incident attachments storage delete" on storage.objects;
create policy "Incident attachments storage delete" on storage.objects
  for delete using (
    bucket_id = 'incident-attachments'
    and public.can_manage_incident(nullif(split_part(name, '/', 1), '')::uuid)
  );
