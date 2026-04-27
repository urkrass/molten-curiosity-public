create or replace function public.record_open_storage_finding(
  p_container_id uuid,
  p_waste_container_id uuid,
  p_item_id uuid,
  p_lot_id uuid,
  p_location_id uuid,
  p_severity text,
  p_finding_type text,
  p_details text
)
returns void
language plpgsql
security definer
set search_path = public
as $mr_custody_record_open_storage_finding$
begin
  update public.storage_findings
  set
    severity = case when p_severity = 'high' then 'high' else 'warning' end,
    location_id = p_location_id,
    details = p_details,
    detected_at = now(),
    resolved_at = null
  where status = 'open'
    and finding_type = p_finding_type
    and (
      (p_container_id is not null and container_id = p_container_id)
      or (p_waste_container_id is not null and waste_container_id = p_waste_container_id)
    );

  if not found then
    insert into public.storage_findings (
      container_id,
      waste_container_id,
      location_id,
      severity,
      finding_type,
      status,
      details
    ) values (
      p_container_id,
      p_waste_container_id,
      p_location_id,
      case when p_severity = 'high' then 'high' else 'warning' end,
      p_finding_type,
      'open',
      p_details
    );
  end if;
end;
$mr_custody_record_open_storage_finding$;
