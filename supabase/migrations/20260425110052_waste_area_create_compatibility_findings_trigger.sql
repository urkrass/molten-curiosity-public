create trigger waste_containers_refresh_compatibility_findings
  after insert or update of waste_area_id, waste_area_cell_id, status, hazard_groups, waste_stream_id
  on public.waste_containers
  for each row execute function public.waste_container_compatibility_findings_trigger();
