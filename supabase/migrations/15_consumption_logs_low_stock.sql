-- Migration 15: Consumption logs + low-stock fields
-- Purpose: Track usage and deterministic low-stock state

-- ========================================================
-- LOTS: Optional low stock threshold per lot
-- ========================================================

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS low_stock_threshold numeric;

-- ========================================================
-- INVENTORY: Deterministic low-stock tracking
-- ========================================================

ALTER TABLE public.inventory
  ADD COLUMN IF NOT EXISTS low_stock boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS low_stock_at timestamptz,
  ADD COLUMN IF NOT EXISTS low_stock_cleared_at timestamptz;

-- ========================================================
-- CONSUMPTION_LOGS: Usage tracking
-- ========================================================

CREATE TABLE IF NOT EXISTS public.consumption_logs (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  item_id uuid REFERENCES public.inventory(id) ON DELETE SET NULL,
  lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
  quantity numeric NOT NULL,
  unit text,
  reason_code text NOT NULL,
  session_label text,
  notes text,
  actor_user_id uuid REFERENCES auth.users(id),
  user_name text,
  created_at timestamptz DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE public.consumption_logs
    ADD CONSTRAINT consumption_logs_reason_code_check
      CHECK (reason_code IN ('prep', 'class', 'experiment', 'waste', 'other'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.consumption_logs
    ADD CONSTRAINT consumption_logs_quantity_positive
      CHECK (quantity > 0);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.consumption_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Consumption logs read" ON public.consumption_logs
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Consumption logs insert admin/tech" ON public.consumption_logs
  FOR INSERT WITH CHECK (public.is_admin_or_tech());

CREATE INDEX IF NOT EXISTS idx_consumption_logs_item_id
  ON public.consumption_logs(item_id);

CREATE INDEX IF NOT EXISTS idx_consumption_logs_lot_id
  ON public.consumption_logs(lot_id);

CREATE INDEX IF NOT EXISTS idx_consumption_logs_created_at
  ON public.consumption_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_consumption_logs_session
  ON public.consumption_logs(session_label);

-- ========================================================
-- LOW STOCK: Triggered updates based on inventory totals
-- ========================================================

create or replace function public.update_inventory_low_stock_state()
returns trigger as $$
begin
  if new.min_stock > 0 and new.quantity < new.min_stock then
    new.low_stock := true;
    if new.low_stock_at is null then
      new.low_stock_at := now();
    end if;
    new.low_stock_cleared_at := null;
  else
    if new.low_stock = true then
      new.low_stock_cleared_at := now();
    end if;
    new.low_stock := false;
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists inventory_low_stock_state on public.inventory;
create trigger inventory_low_stock_state
  before insert or update of quantity, min_stock on public.inventory
  for each row execute function public.update_inventory_low_stock_state();

-- Backfill low stock state
update public.inventory
set low_stock = case when min_stock > 0 and quantity < min_stock then true else false end,
    low_stock_at = case when min_stock > 0 and quantity < min_stock then coalesce(low_stock_at, now()) else null end,
    low_stock_cleared_at = case when min_stock > 0 and quantity >= min_stock then coalesce(low_stock_cleared_at, now()) else null end;

CREATE INDEX IF NOT EXISTS idx_inventory_low_stock_flag
  ON public.inventory(low_stock)
  WHERE low_stock = true;
