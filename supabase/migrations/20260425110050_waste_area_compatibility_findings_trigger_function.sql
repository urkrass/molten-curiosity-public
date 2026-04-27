
create or replace function public.waste_container_compatibility_findings_trigger()
returns trigger
language plpgsql
as $waste_area_compatibility_findings_trigger$
begin
  perform public.refresh_waste_compatibility_findings(new.id);
  return null;
end;
$waste_area_compatibility_findings_trigger$;
