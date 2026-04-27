-- Migration 11: Activity log reason and action expansion
-- Purpose: Capture why an action occurred and support new action labels

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS reason text;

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
