-- Create storage bucket for protocol media
insert into storage.buckets (id, name, public)
values ('protocol-media', 'protocol-media', true)
on conflict (id) do nothing;

-- Supabase storage objects can be owned by a managed role in local stacks.
-- Keep reruns safe by tolerating "already exists" and ownership-only failures.
do $$
begin
  create policy "Protocol Media Public Read"
  on storage.objects for select
  to public
  using (bucket_id = 'protocol-media');
exception
  when duplicate_object then null;
  when insufficient_privilege then null;
end $$;

do $$
begin
  create policy "Protocol Media Authenticated Upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'protocol-media');
exception
  when duplicate_object then null;
  when insufficient_privilege then null;
end $$;
