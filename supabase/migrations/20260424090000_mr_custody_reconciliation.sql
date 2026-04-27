-- M&R custody reconciliation and missing atomic write paths.
-- This keeps legacy lots usable while moving cradle-to-grave accountability to
-- material_containers + container_events.

alter table public.container_events
  alter column container_id drop not null;
