-- Add item_name column to activity_logs for easier display
-- This allows us to show the item name even if the entity is deleted
alter table public.activity_logs
add column if not exists item_name text;

-- Add index for faster queries on recent logs
create index if not exists idx_activity_logs_timestamp 
on public.activity_logs(timestamp desc);
