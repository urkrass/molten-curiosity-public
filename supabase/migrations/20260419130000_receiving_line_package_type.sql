alter table public.receiving_shipment_lines
  add column if not exists package_type text not null default 'bottle';

alter table public.receiving_shipment_lines
  add column if not exists custom_package_type text;

do $$
begin
  alter table public.receiving_shipment_lines
    drop constraint if exists receiving_shipment_lines_package_type_check;

  alter table public.receiving_shipment_lines
    add constraint receiving_shipment_lines_package_type_check
    check (package_type in ('bottle', 'box', 'instrument', 'other'));
exception
  when duplicate_object then null;
end $$;
