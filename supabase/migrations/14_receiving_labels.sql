-- Migration 14: Receiving labels + metadata
-- Purpose: Store printed label metadata and receiving-specific lot fields

-- ========================================================
-- LOTS: Add receiving/label fields
-- ========================================================

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS internal_id text,
  ADD COLUMN IF NOT EXISTS concentration text;

-- ========================================================
-- LABEL_PRINTS: Printed label metadata
-- ========================================================

CREATE TABLE IF NOT EXISTS public.label_prints (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  item_id uuid REFERENCES public.inventory(id) ON DELETE SET NULL,
  lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
  label_type text NOT NULL,
  label_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  template_version text,
  printer_name text,
  printed_by uuid REFERENCES auth.users(id),
  user_name text,
  printed_at timestamptz DEFAULT now()
);

ALTER TABLE public.label_prints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Label prints read" ON public.label_prints
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Label prints insert admin/tech" ON public.label_prints
  FOR INSERT WITH CHECK (public.is_admin_or_tech());

CREATE INDEX IF NOT EXISTS idx_label_prints_lot_id
  ON public.label_prints(lot_id);

CREATE INDEX IF NOT EXISTS idx_label_prints_item_id
  ON public.label_prints(item_id);

CREATE INDEX IF NOT EXISTS idx_label_prints_printed_at
  ON public.label_prints(printed_at DESC);

-- ========================================================
-- ACTIVITY_LOGS: Add receiving + label actions
-- ========================================================

ALTER TABLE public.activity_logs
  DROP CONSTRAINT IF EXISTS activity_logs_action_check;

ALTER TABLE public.activity_logs
  ADD CONSTRAINT activity_logs_action_check
    CHECK (
      action IS NOT NULL AND
      lower(action) IN (
        'create', 'created', 'update', 'updated', 'delete', 'deleted',
        'move', 'moved', 'consume', 'consumed', 'dispose', 'disposed',
        'audit', 'restock', 'restocked', 'received',
        'added', 'archived', 'trashed', 'moved to trash', 'restored',
        'permanently deleted', 'emptied trash', 'quantity adjusted',
        'label printed'
      )
    );
