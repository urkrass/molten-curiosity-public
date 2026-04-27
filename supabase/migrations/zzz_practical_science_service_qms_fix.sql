-- Idempotent final override for public occurrence policies.
-- The local migration runner replays every file in lexical order, so this
-- migration must be able to clean up both legacy permissive policies and
-- earlier QMS policy names on every run.

do $$
declare
  rec record;
begin
  for rec in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'incidents',
        'incident_links',
        'incident_attachments',
        'student_incidents',
        'employee_incidents',
        'near_misses'
      )
  loop
    execute format('drop policy if exists %I on public.%I', rec.policyname, rec.tablename);
  end loop;
end $$;

create policy "Service QMS incidents read"
on public.incidents
for select
using (public.can_view_incident(id));

create policy "Service QMS incidents insert"
on public.incidents
for insert
with check (auth.uid() = reported_by);

create policy "Service QMS incidents update"
on public.incidents
for update
using (public.can_manage_incident(id))
with check (public.can_manage_incident(id));

create policy "Service QMS incidents delete"
on public.incidents
for delete
using (public.can_manage_incident(id));

create policy "Service QMS incident links read"
on public.incident_links
for select
using (public.can_view_incident(incident_id));

create policy "Service QMS incident links insert"
on public.incident_links
for insert
with check (public.can_manage_incident(incident_id));

create policy "Service QMS incident links update"
on public.incident_links
for update
using (public.can_manage_incident(incident_id))
with check (public.can_manage_incident(incident_id));

create policy "Service QMS incident links delete"
on public.incident_links
for delete
using (public.can_manage_incident(incident_id));

create policy "Service QMS incident attachments read"
on public.incident_attachments
for select
using (public.can_view_incident(incident_id));

create policy "Service QMS incident attachments insert"
on public.incident_attachments
for insert
with check (public.can_manage_incident(incident_id));

create policy "Service QMS incident attachments delete"
on public.incident_attachments
for delete
using (public.can_manage_incident(incident_id));

create policy "Service QMS student incidents read"
on public.student_incidents
for select
using (public.can_view_incident(incident_id));

create policy "Service QMS student incidents write"
on public.student_incidents
for all
using (public.can_manage_incident(incident_id))
with check (public.can_manage_incident(incident_id));

create policy "Service QMS employee incidents read"
on public.employee_incidents
for select
using (public.can_view_incident(incident_id));

create policy "Service QMS employee incidents write"
on public.employee_incidents
for all
using (public.can_manage_incident(incident_id))
with check (public.can_manage_incident(incident_id));

create policy "Service QMS near misses read"
on public.near_misses
for select
using (public.can_view_incident(incident_id));

create policy "Service QMS near misses write"
on public.near_misses
for all
using (public.can_manage_incident(incident_id))
with check (public.can_manage_incident(incident_id));
