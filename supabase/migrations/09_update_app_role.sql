-- Migration 09: Extend app_role enum values
-- Purpose: Support lab tech roles used by app and tests

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'app_role'::regtype AND enumlabel = 'lab_tech'
    ) THEN
      EXECUTE 'ALTER TYPE app_role ADD VALUE ''lab_tech''';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_enum
      WHERE enumtypid = 'app_role'::regtype AND enumlabel = 'lab_technician'
    ) THEN
      EXECUTE 'ALTER TYPE app_role ADD VALUE ''lab_technician''';
    END IF;
  END IF;
END $$;
