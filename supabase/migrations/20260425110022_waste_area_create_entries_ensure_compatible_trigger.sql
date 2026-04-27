create trigger waste_entries_ensure_compatible
  before insert on public.waste_entries
  for each row execute function public.ensure_waste_entry_compatible();
