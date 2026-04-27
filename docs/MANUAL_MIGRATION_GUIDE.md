# Sprint 1 Migrations - Manual Execution Guide

## ✅ How to Run These Migrations

1. Open Supabase Dashboard: <https://supabase.com/dashboard>
2. Select your project
3. Click **SQL Editor** in the left sidebar
4. For each migration below:
   - Click **New Query**
   - Copy the entire SQL code
   - Paste into the editor
   - Click **Run**
   - Check for success message

---

## Migration 05a: Add UI Columns ✨ NEW

**Purpose**: Align schema with frontend fields (profiles, locations, inventory, waste logs)

**File**: `supabase/migrations/05_add_columns.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 04)

### What it does

- Adds missing columns: `profiles.email`, `profiles.avatar`, `locations.type`, `inventory.location_id`, `inventory.deleted_at`, `waste_logs.amount`, etc.
- Backfills `locations.type` from `storage_type`
- Backfills `inventory.location_id` from legacy location name or default storage
- Adds UI-friendly waste log fields (`waste_stream`, `log_date`, `notes`)

### ⚠️ Important

- Idempotent and safe to re-run
- Required before constraints/indexes

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\05_add_columns.sql`

---

## Migration 05b: Add Constraints ✨ NEW

**Purpose**: Add data integrity constraints (NOT NULL, CHECK, UNIQUE, FK cascades)

**File**: `supabase/migrations/05_add_constraints.sql`

**Status**: ⏸️ Ready to run

### What it does

- Adds NOT NULL constraints on critical fields
- Adds CHECK constraints for status enums (active/consumed/disposed/expired)
- Adds UNIQUE constraints (location names, profile emails)
- Sets up FK cascade rules (delete lots when inventory deleted)
- Adds validation for categories, actions, entity types

### ⚠️ Important

- This migration is idempotent (safe to run multiple times)
- Uses `DO $$ ... EXCEPTION WHEN duplicate_object ...` to skip already-applied constraints
- Should complete in <5 seconds

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\05_add_constraints.sql`

---

## Migration 05c: Update RLS Helper + Profile Policies ✨ NEW

**Purpose**: Ensure role checks work with enum types and allow profile updates

**File**: `supabase/migrations/05_update_rls.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 05b)

### What it does

- Updates `is_admin_or_tech()` to be enum-safe
- Adds profile update policies (self update + admin update)

### ⚠️ Important

- Idempotent; safe to re-run

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\05_update_rls.sql`

---

## Migration 06: Add Performance Indexes ✨ NEW

**Purpose**: Add indexes for fast queries (<500ms target)

**File**: `supabase/migrations/06_add_indexes.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 05)

### What it does

- Search indexes (inventory.name with trigram support)
- Location view indexes (lots by location, status filtering)  
- Expiry tracking indexes (partial index for active lots only)
- Low stock alerts (partial index for items below minimum)
- Activity/waste log indexes (timestamp, entity lookups)

### ⚠️ Important

- Enables `pg_trgm` extension for fuzzy text search
- Creates 20+ indexes
- Should complete in 10-15 seconds

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\06_add_indexes.sql`

---

## Migration 07: Large Seed Data ✨ NEW

**Purpose**: Generate realistic school lab dataset (60+ items, 200-300 lots)

**File**: `supabase/migrations/07_large_seed_data.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 06)

### What it does

- 14 locations with hierarchy (Main Room → Cabinets → Shelves)
- 60+ inventory items (reagents, glassware, equipment, disposables)
- 200-300 lots with realistic distribution:
  - 15% low/empty stock
  - 15% near minimum
  - 70% adequate stock
- 100+ activity logs
- 20-30 waste logs
- 40+ SDS document links

### ⚠️ Important

- Uses procedural PL/pgSQL block to generate lots (takes 30-60 seconds)
- This is the longest-running migration
- Creates fixed UUIDs for predictable test data
- Safe to run multiple times (uses `ON CONFLICT DO NOTHING`)

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\07_large_seed_data.sql`

---

## Migration 08: Reset Core RLS Policies ✨ NEW

**Purpose**: Remove permissive legacy policies and enforce strict role-based access

**File**: `supabase/migrations/08_reset_rls_core.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 07)

### What it does

- Drops existing policies on core tables
- Recreates strict RLS policies for profiles, inventory, lots, locations, logs, and SDS
- Adds safe helper function for role checks

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\08_reset_rls_core.sql`

---

## Migration 09: Extend app_role Enum ✨ NEW

**Purpose**: Adds `lab_tech` and `lab_technician` enum values for tests and role checks

**File**: `supabase/migrations/09_update_app_role.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 08)

### What it does

- Adds enum values when `app_role` exists

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\09_update_app_role.sql`

---

## Migration 10: Inventory + Lots Lifecycle ✨ NEW

**Purpose**: Adds lifecycle fields for inventory/lots and syncs inventory totals from lots

**File**: `supabase/migrations/10_inventory_lifecycle.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 09)

### What it does

- Adds `inventory.status`, `archived_at`, `disposed_at`
- Adds `lots.lifecycle_status`, `disposition`, `deleted_at`, `archived_at`, `disposed_at`
- Backfills lifecycle fields from existing lots status
- Adds trigger to recalc inventory quantity/expiry from lots

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\10_inventory_lifecycle.sql`

---

## Migration 11: Activity Logs Reason ✨ NEW

**Purpose**: Capture "why" for actions and support lifecycle action labels

**File**: `supabase/migrations/11_activity_logs_reason.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 10)

### What it does

- Adds `activity_logs.reason`
- Expands action check constraint to include archive/trash/dispose/adjustment actions

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\11_activity_logs_reason.sql`

---

## Migration 12: Inventory/Lots Trash Cascade ✨ NEW

**Purpose**: Keep lots trash state synced when an item is trashed or restored

**File**: `supabase/migrations/12_inventory_lots_trash_cascade.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 11)

### What it does

- Adds trigger to sync `lots.deleted_at` from `inventory.deleted_at`
- Skips disposed lots to preserve lifecycle history

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\12_inventory_lots_trash_cascade.sql`

---

## Migration 13: Lifecycle Indexes ✨ NEW

**Purpose**: Add lifecycle-aware indexes and active-lot performance indexes

**File**: `supabase/migrations/13_lifecycle_indexes.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 12)

### What it does

- Adds lifecycle indexes for `inventory.status` and `lots.lifecycle_status`
- Adds active lot indexes for location and report queries
- Adds active lot number trigram index for fast lot searches

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\13_lifecycle_indexes.sql`

---

## Migration 14: Receiving Labels + Metadata ✨ NEW

**Purpose**: Add label_prints table, receiving fields, and action labels

**File**: `supabase/migrations/14_receiving_labels.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 13)

### What it does

- Adds `lots.internal_id` and `lots.concentration`
- Creates `label_prints` for printed label metadata
- Adds activity log actions for receiving and label printing

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\14_receiving_labels.sql`

---

## Migration 15: Consumption Logs + Low-Stock State ✨ NEW

**Purpose**: Track consumption usage and deterministic low-stock state

**File**: `supabase/migrations/15_consumption_logs_low_stock.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 14)

### What it does

- Adds optional `lots.low_stock_threshold`
- Adds deterministic low-stock fields on inventory
- Creates `consumption_logs` with RLS
- Adds low-stock state trigger on inventory

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\15_consumption_logs_low_stock.sql`

---

## Migration 16: Waste Workflow Tables ✨ NEW

**Purpose**: Add waste containers, entries, and manifests

**File**: `supabase/migrations/16_waste_workflow.sql`

**Status**: ⏸️ Ready to run (run AFTER migration 15)

### What it does

- Adds `waste_containers` for container metadata + lifecycle
- Adds `waste_entries` for per-entry contents
- Adds `waste_manifests` for pickup tracking

👉 **Copy from**: `c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\16_waste_workflow.sql`

---

## Alternative: Skip Seed Data

If migration 07 is too large for your needs, you can skip it and just run migrations 05 & 06:

```sql
-- Quick verification after migrations 05 & 06
SELECT 
  (SELECT COUNT(*) FROM public.inventory) as inventory_count,
  (SELECT COUNT(*) FROM public.lots) as lots_count,
  (SELECT COUNT(*) FROM public.locations) as locations_count;
```

---

## Verification After All Migrations

Run this query in SQL Editor to verify:

```sql
-- Check constraints
SELECT 
  conname AS constraint_name,
  contype AS constraint_type,
  pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.lots'::regclass
ORDER BY conname;

-- Check indexes  
SELECT 
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('inventory', 'lots', 'activity_logs')
ORDER BY tablename, indexname;

-- Count records
SELECT 
  (SELECT COUNT(*) FROM public.inventory) as inventory_items,
  (SELECT COUNT(*) FROM public.lots) as lots,
  (SELECT COUNT(*) FROM public.locations) as locations,
  (SELECT COUNT(*) FROM public.activity_logs) as activity_logs,
  (SELECT COUNT(*) FROM public.waste_logs) as waste_logs;
```

---

## What to Expect

### After Migration 05a/05b (Columns + Constraints)

- ✅ All tables have proper data validation
- ✅ Foreign keys have cascade rules
- ✅ Status fields limited to valid enums

### After Migration 06 (Indexes)

- ✅ Fast search queries (<100ms)
- ✅ Fast location views (<200ms)
- ✅ Fast expiry/low-stock lookouts (<50ms)

### After Migration 07 (Seed Data)

**Expected counts:**

- 60+ inventory items
- 200-300 lots
- 14 locations
- 100+ activity logs
- 20-30 waste logs

---

## Troubleshooting

### If a migration fails

1. **Read the error message** - It will tell you exactly what's wrong
2. **Check if already applied** - Constraints/indexes may already exist
3. **Run in parts** - You can copy sections of long migrations

### Common issues

**"constraint already exists"** → ✅ Expected, migration is idempotent  
**"column does not exist"** → ❌ Run earlier migrations first (01-04)  
**"timeout"** → ⏱️ Migration 07 takes 30-60 seconds, this is normal

---

## Files Location

All migration files are in:

```
c:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\migrations\
```

- ✨ `05_add_columns.sql` (60+ lines)
- ✨ `05_add_constraints.sql` (170 lines)
- ✨ `05_update_rls.sql` (50+ lines)
- ✨ `06_add_indexes.sql` (150+ lines)  
- ✨ `07_large_seed_data.sql` (300+ lines)
- ✨ `08_reset_rls_core.sql` (180+ lines)
- ✨ `09_update_app_role.sql` (20+ lines)
- ✨ `10_inventory_lifecycle.sql` (160+ lines)
- ✨ `11_activity_logs_reason.sql` (30+ lines)
- ✨ `12_inventory_lots_trash_cascade.sql` (30+ lines)
- ✨ `13_lifecycle_indexes.sql` (40+ lines)
- ✨ `14_receiving_labels.sql` (80+ lines)
- ✨ `15_consumption_logs_low_stock.sql` (120+ lines)
- ✨ `16_waste_workflow.sql` (170+ lines)
