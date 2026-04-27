-- Migration 22: Seed training modules + onboarding
-- Purpose: Default training and onboarding content hooks

insert into public.training_modules (slug, title_key, summary_key, content_key, risk_level, active)
values
  ('basic_lab_safety', 'training.modules.basic_lab_safety.title', 'training.modules.basic_lab_safety.summary', 'training.modules.basic_lab_safety.sections', 'low', true),
  ('chemical_handling', 'training.modules.chemical_handling.title', 'training.modules.chemical_handling.summary', 'training.modules.chemical_handling.sections', 'medium', true),
  ('storage_compatibility', 'training.modules.storage_compatibility.title', 'training.modules.storage_compatibility.summary', 'training.modules.storage_compatibility.sections', 'high', true),
  ('waste_handling', 'training.modules.waste_handling.title', 'training.modules.waste_handling.summary', 'training.modules.waste_handling.sections', 'high', true),
  ('equipment_safety', 'training.modules.equipment_safety.title', 'training.modules.equipment_safety.summary', 'training.modules.equipment_safety.sections', 'medium', true),
  ('inventory_receiving', 'training.modules.inventory_receiving.title', 'training.modules.inventory_receiving.summary', 'training.modules.inventory_receiving.sections', 'medium', true)
on conflict (slug) do update set
  title_key = excluded.title_key,
  summary_key = excluded.summary_key,
  content_key = excluded.content_key,
  risk_level = excluded.risk_level,
  active = excluded.active;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'student', true, 365 from public.training_modules where slug in ('basic_lab_safety', 'chemical_handling')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'teacher', true, 365 from public.training_modules where slug in ('basic_lab_safety', 'chemical_handling', 'storage_compatibility', 'waste_handling')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'lab_tech', true, 365 from public.training_modules where slug in ('basic_lab_safety', 'chemical_handling', 'storage_compatibility', 'waste_handling', 'equipment_safety', 'inventory_receiving')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'lab_technician', true, 365 from public.training_modules where slug in ('basic_lab_safety', 'chemical_handling', 'storage_compatibility', 'waste_handling', 'equipment_safety', 'inventory_receiving')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.training_requirements (module_id, role, required, expires_after_days)
select id, 'admin', true, 365 from public.training_modules where slug in ('basic_lab_safety', 'chemical_handling', 'storage_compatibility', 'waste_handling', 'equipment_safety', 'inventory_receiving')
on conflict (module_id, role) do update set
  required = excluded.required,
  expires_after_days = excluded.expires_after_days;

insert into public.onboarding_checklists (role, title_key, active)
values
  ('student', 'onboarding.checklists.student.title', true),
  ('teacher', 'onboarding.checklists.teacher.title', true),
  ('lab_tech', 'onboarding.checklists.tech.title', true),
  ('lab_technician', 'onboarding.checklists.tech.title', true)
on conflict (role) do update set
  title_key = excluded.title_key,
  active = excluded.active;

insert into public.onboarding_items (checklist_id, item_key, description_key, order_index, required)
select c.id, i.item_key, i.description_key, i.order_index, i.required
from public.onboarding_checklists c
join (
  values
    ('student', 'student_profile', 'onboarding.items.student_profile.description', 1, true),
    ('student', 'student_ppe', 'onboarding.items.student_ppe.description', 2, true),
    ('student', 'student_storage_labels', 'onboarding.items.student_storage_labels.description', 3, true),
    ('student', 'student_cleanup', 'onboarding.items.student_cleanup.description', 4, true),
    ('student', 'student_emergency', 'onboarding.items.student_emergency.description', 5, true),
    ('teacher', 'teacher_plan_module', 'onboarding.items.teacher_plan_module.description', 1, true),
    ('teacher', 'teacher_check_stock', 'onboarding.items.teacher_check_stock.description', 2, true),
    ('teacher', 'teacher_safety_brief', 'onboarding.items.teacher_safety_brief.description', 3, true),
    ('teacher', 'teacher_waste_flow', 'onboarding.items.teacher_waste_flow.description', 4, true),
    ('teacher', 'teacher_incident', 'onboarding.items.teacher_incident.description', 5, true),
    ('lab_tech', 'tech_walkthrough', 'onboarding.items.tech_walkthrough.description', 1, true),
    ('lab_tech', 'tech_storage_rules', 'onboarding.items.tech_storage_rules.description', 2, true),
    ('lab_tech', 'tech_waste_manifest', 'onboarding.items.tech_waste_manifest.description', 3, true),
    ('lab_tech', 'tech_receiving', 'onboarding.items.tech_receiving.description', 4, true),
    ('lab_tech', 'tech_equipment', 'onboarding.items.tech_equipment.description', 5, true),
    ('lab_technician', 'tech_walkthrough', 'onboarding.items.tech_walkthrough.description', 1, true),
    ('lab_technician', 'tech_storage_rules', 'onboarding.items.tech_storage_rules.description', 2, true),
    ('lab_technician', 'tech_waste_manifest', 'onboarding.items.tech_waste_manifest.description', 3, true),
    ('lab_technician', 'tech_receiving', 'onboarding.items.tech_receiving.description', 4, true),
    ('lab_technician', 'tech_equipment', 'onboarding.items.tech_equipment.description', 5, true)
) as i(role, item_key, description_key, order_index, required)
on c.role = i.role
on conflict (checklist_id, item_key) do update set
  description_key = excluded.description_key,
  order_index = excluded.order_index,
  required = excluded.required;

insert into public.action_gates (action_key, label_key, required_module_slugs, require_ack, roles, active)
values
  ('move_lot', 'training.gates.move_lot', ARRAY['storage_compatibility'], true, null, true),
  ('receive_inventory', 'training.gates.receive_inventory', ARRAY['inventory_receiving'], false, ARRAY['admin','lab_tech','lab_technician'], true),
  ('dispose_lot', 'training.gates.dispose_lot', ARRAY['waste_handling'], false, ARRAY['admin','lab_tech','lab_technician'], true),
  ('update_waste_status', 'training.gates.update_waste_status', ARRAY['waste_handling'], false, ARRAY['admin','lab_tech','lab_technician'], true),
  ('create_waste_manifest', 'training.gates.create_waste_manifest', ARRAY['waste_handling'], false, ARRAY['admin','lab_tech','lab_technician'], true),
  ('add_waste_entry', 'training.gates.add_waste_entry', ARRAY['waste_handling'], false, ARRAY['admin','lab_tech','lab_technician','teacher'], true)
on conflict (action_key) do update set
  label_key = excluded.label_key,
  required_module_slugs = excluded.required_module_slugs,
  require_ack = excluded.require_ack,
  roles = excluded.roles,
  active = excluded.active;
