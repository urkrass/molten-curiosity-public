create trigger waste_entries_sync_container
  after insert on public.waste_entries
  for each row execute function public.sync_waste_container_after_entry();
