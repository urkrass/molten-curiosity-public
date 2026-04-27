# Database Model

This document describes the PostgreSQL database schema for the Molten Curiosity Lab Inventory application, hosted on Supabase.

## Table of Contents

1. [Overview](#overview)
2. [Schema Diagram](#schema-diagram)
3. [Tables](#tables)
4. [Row Level Security (RLS)](#row-level-security-rls)
5. [Migrations](#migrations)

---

## Overview

The database consists of core tables including:

- `profiles` - User metadata and roles
- `locations` - Storage locations (cabinets, fridges, etc.)
- `inventory` - Chemical inventory items
- `lots` - Lot/batch tracking for inventory items
- `sds_docs` - Safety Data Sheets
- `activity_logs` - Audit trail of actions
- `admin_audit_logs` - Admin console audit trail
- `health_snapshots` - Health probe history
- `synthetic_runs` - Synthetic transaction run history
- `synthetic_steps` - Step-level telemetry for synthetic runs
- `integrity_runs` - Integrity probe runs
- `integrity_violations` - Integrity probe violations
- `label_prints` - Printed label metadata
- `consumption_logs` - Usage/consumption audit trail
- `waste_containers` - Waste container lifecycle
- `waste_entries` - Waste container contents
- `waste_manifests` - Waste pickup manifests
- `waste_logs` - Chemical waste disposal records

All tables use UUID primary keys and have Row Level Security (RLS) enabled.

---

## Schema Diagram

```
┌──────────────┐
│   profiles   │
│ (auth users) │
└──────────────┘
       │
       │ (user_id)
       ↓
┌──────────────┐      ┌──────────────┐
│ activity_logs│      │ waste_logs   │
└──────────────┘      └──────────────┘

┌──────────────┐
│  locations   │
└──────┬───────┘
       │
       │ (location_id)
       ↓
┌──────────────┐      ┌──────────────┐
│  inventory   │←────→│   sds_docs   │
└──────┬───────┘      └──────────────┘
       │                (item_id)
       │ (item_id)
       ↓
┌──────────────┐
│     lots     │
└──────────────┘
```

---

## Tables

### `profiles`

User profile data and roles. Linked to Supabase Auth via `id`.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key (matches `auth.users.id`)    |
| `email`       | `text`    | User email address (optional, unique)    |
| `role`        | `text`    | Role: `admin`, `lab_tech`, `lab_technician`, `teacher`, `student` |
| `display_name`| `text`    | Display name                             |
| `full_name`   | `text`    | Full name                                |
| `avatar`      | `text`    | Avatar URL or data URI                   |
| `created_at`  | `timestamptz` | Account creation timestamp           |
| `updated_at`  | `timestamptz` | Last profile update                    |

**Indexes**: `id` (pk)

**RLS**: Users can read/update their own profile; admins can read/update all.

---

### `locations`

Storage locations in the lab (e.g., cabinets, fridges, benches).

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `name`        | `text`    | Location name (e.g., "Flammables Cabinet") |
| `type`        | `text`    | UI-facing type (cabinet, shelf, fridge, bin, bench, room, cupboard, etc.) |
| `storage_type`| `text`    | Legacy type field (kept for backward compatibility) |
| `room`        | `text`    | Optional room label                      |
| `cabinet`     | `text`    | Optional cabinet label                   |
| `shelf`       | `text`    | Optional shelf label                     |
| `constraints` | `jsonb`   | Storage constraints (e.g. allowed hazards) |
| `parent_id`   | `uuid`    | Self-reference for hierarchy             |
| `label`       | `text`    | UI label override                        |
| `shelves`     | `integer` | Optional shelf count for 3D view         |
| `layout`      | `jsonb`   | Layout data for 3D editor                |
| `created_at`  | `timestamptz` | Creation timestamp                   |

**Indexes**: `id` (pk)

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

### `inventory`

Chemical inventory items.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `name`        | `text`    | Item name                                |
| `category`    | `text`    | Category (Reagent, Glassware, Equipment, Disposable) |
| `hazard_groups` | `text[]` | Hazard groups (e.g., `{flammable, corrosive}`) |
| `ghs`         | `text[]`  | GHS pictogram codes                      |
| `unit`        | `text`    | Unit (e.g., L, g, pcs)                   |
| `min_stock`   | `numeric` | Minimum stock threshold                  |
| `low_stock`   | `boolean` | Deterministic low-stock state            |
| `low_stock_at` | `timestamptz` | Timestamp when item entered low stock |
| `low_stock_cleared_at` | `timestamptz` | Timestamp when low stock cleared |
| `notes`       | `text`    | Optional notes                           |
| `location_id` | `uuid`    | Preferred storage location (FK → `locations.id`) |
| `location`    | `text`    | Legacy location string                   |
| `quantity`    | `numeric` | Denormalized total quantity              |
| `expiry_date` | `date`    | Earliest expiry across active lots       |
| `status`      | `text`    | `active`, `archived`, `disposed`         |
| `archived_at` | `timestamptz` | Archive timestamp                    |
| `disposed_at` | `timestamptz` | Disposal timestamp                   |
| `sds_url`     | `text`    | SDS link (UI convenience)                |
| `deleted_at`  | `timestamptz` | Soft delete timestamp                |
| `created_at`  | `timestamptz` | Creation timestamp                   |

**Indexes**: `id` (pk), `location_id` (fk), `name` (search), `category`, `expiry_date`, `deleted_at`

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

**Example `ghs` value**:

```json
["GHS02", "GHS05", "GHS07"]
```

**Example `hazard_groups` value**:

```json
["flammable", "corrosive"]
```

---

### `lots`

Lot/batch tracking for inventory items. Supports multiple lots per item.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `item_id`     | `uuid`    | Foreign key → `inventory.id`             |
| `location_id` | `uuid`    | Storage location for this lot            |
| `lot_number`  | `text`    | Lot/batch identifier                     |
| `internal_id` | `text`    | Internal ID for labels                   |
| `concentration` | `text`  | Concentration (e.g., 1M, 10%, 5 mg/mL)  |
| `quantity`    | `numeric` | Quantity in this lot                     |
| `low_stock_threshold` | `numeric` | Optional lot-level low stock threshold |
| `unit`        | `text`    | Unit (should match parent item)          |
| `lifecycle_status` | `text` | `active`, `archived`, `disposed`      |
| `disposition` | `text`    | `consumed`, `expired`, `disposed`        |
| `deleted_at`  | `timestamptz` | Trash timestamp                       |
| `archived_at` | `timestamptz` | Archive timestamp                    |
| `disposed_at` | `timestamptz` | Disposal timestamp                   |
| `received_at` | `timestamptz` | Date received                        |
| `expiry_at`   | `date`    | Expiration date (optional)               |
| `created_at`  | `timestamptz` | Creation timestamp                   |

**Indexes**: `id` (pk), `item_id` (fk), `location_id` (fk)

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

**Notes**:

- Lots enable realtime subscriptions scoped to a specific `location_id`.
- The `locations` → `lots` → `inventory` relationship allows for fine-grained updates.

---

### `sds_docs`

Safety Data Sheets (SDS) for chemicals.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `item_id`     | `uuid`    | Foreign key → `inventory.id`             |
| `url`         | `text`    | Remote URL                               |
| `file_path`   | `text`    | Supabase Storage path                    |
| `revision_date` | `date`  | SDS revision date                        |
| `created_at`  | `timestamptz` | Upload timestamp                     |

**Indexes**: `id` (pk)

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

### `activity_logs`

Audit trail of user actions (add, update, delete inventory items).

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `actor_user_id` | `uuid`  | Foreign key → `auth.users.id`            |
| `user_name`   | `text`    | Actor display name (denormalized)        |
| `action`      | `text`    | Action type (e.g., create, update, moved to trash) |
| `entity_type` | `text`    | Entity type (item, lot, location, waste, sds, profile) |
| `entity_id`   | `uuid`    | Entity ID (optional)                     |
| `item_name`   | `text`    | Item name snapshot                        |
| `details`     | `text`    | Additional details                        |
| `reason`      | `text`    | Reason for the action                    |
| `timestamp`   | `timestamptz` | When the action occurred               |

**Indexes**: `id` (pk), `timestamp`, `action`, `entity_type` + `entity_id`, `actor_user_id`

**RLS**:

- Read: Any authenticated user
- Insert: Any authenticated user
- Update/Delete: Disabled (append-only)

**Example `details` value**:

```
Adjusted Acetone quantity from 500 to 450.
```

---

### `admin_audit_logs`

Admin-only audit trail for control plane actions.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `actor_user_id` | `uuid`  | Foreign key → `auth.users.id`            |
| `actor_email` | `text`    | Actor email (denormalized)               |
| `actor_role`  | `text`    | Actor role (denormalized)                |
| `action`      | `text`    | Action name (seed_database, policy_acknowledged, etc.) |
| `target_type` | `text`    | Optional target entity type              |
| `target_id`   | `uuid`    | Optional target entity id                |
| `details`     | `jsonb`   | Structured details payload               |
| `created_at`  | `timestamptz` | When the action occurred             |

**Indexes**: `id` (pk), `created_at`, `actor_user_id`, `action`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `health_snapshots`

Health probe history for auth/db/storage/realtime checks.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `run_id`      | `uuid`    | Groups checks in a single probe run      |
| `check_name`  | `text`    | Check name (auth, db, storage, realtime) |
| `status`      | `text`    | `ok`, `warn`, `fail`                     |
| `latency_ms`  | `integer` | Check latency in milliseconds            |
| `error_message` | `text`  | Failure reason (if any)                  |
| `details`     | `jsonb`   | Structured metadata                      |
| `actor_user_id` | `uuid`  | Actor user (admin)                       |
| `created_at`  | `timestamptz` | When the probe ran                   |

**Indexes**: `id` (pk), `created_at`, `(check_name, created_at)`, `run_id`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `synthetic_runs`

Synthetic transaction run history (robot user checks).

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `flow_name`   | `text`    | Flow identifier                          |
| `status`      | `text`    | `ok`, `warn`, `fail`                     |
| `duration_ms` | `integer` | Total run duration                       |
| `error_message` | `text`  | Failure reason (if any)                  |
| `source`      | `text`    | `manual`, `auto`, `ci`                   |
| `environment` | `text`    | Environment key                          |
| `details`     | `jsonb`   | Summary metadata                         |
| `actor_user_id` | `uuid`  | Actor user (admin)                       |
| `created_at`  | `timestamptz` | When the run occurred               |

**Indexes**: `id` (pk), `created_at`, `(flow_name, created_at)`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `synthetic_steps`

Step-level telemetry for synthetic runs.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `run_id`      | `uuid`    | Foreign key → `synthetic_runs.id`        |
| `step_name`   | `text`    | Step identifier                          |
| `status`      | `text`    | `ok`, `warn`, `fail`                     |
| `latency_ms`  | `integer` | Step latency in milliseconds             |
| `error_message` | `text`  | Failure reason (if any)                  |
| `details`     | `jsonb`   | Step metadata                            |
| `step_order`  | `integer` | Step ordering index                      |
| `created_at`  | `timestamptz` | When the step occurred              |

**Indexes**: `id` (pk), `run_id`, `created_at`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `integrity_runs`

Integrity probe run history.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `status`      | `text`    | `ok`, `warn`, `fail`                     |
| `violation_count` | `integer` | Total violations found               |
| `duration_ms` | `integer` | Total run duration                       |
| `error_message` | `text`  | Failure reason (if any)                  |
| `source`      | `text`    | `manual`, `auto`, `ci`                   |
| `environment` | `text`    | Environment key                          |
| `details`     | `jsonb`   | Summary metadata                         |
| `actor_user_id` | `uuid`  | Actor user (admin)                       |
| `created_at`  | `timestamptz` | When the run occurred               |

**Indexes**: `id` (pk), `created_at`, `status`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `integrity_violations`

Integrity violations recorded per run.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `run_id`      | `uuid`    | Foreign key → `integrity_runs.id`        |
| `rule_key`    | `text`    | Rule identifier                          |
| `severity`    | `text`    | `low`, `medium`, `high`                  |
| `entity_type` | `text`    | Entity type (inventory, lot, sds_doc)    |
| `entity_id`   | `uuid`    | Entity id (if available)                 |
| `message`     | `text`    | Human-readable message                   |
| `details`     | `jsonb`   | Violation metadata                       |
| `created_at`  | `timestamptz` | When the violation was recorded     |

**Indexes**: `id` (pk), `run_id`, `rule_key`, `created_at`

**RLS**:

- Read: `admin` only
- Insert: `admin` only
- Update/Delete: Disabled (append-only)

---

### `label_prints`

Printed label metadata for receiving and waste workflows.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `item_id`     | `uuid`    | Foreign key → `inventory.id`             |
| `lot_id`      | `uuid`    | Foreign key → `lots.id`                  |
| `label_type`  | `text`    | Label type (e.g., receiving, waste)      |
| `label_payload` | `jsonb` | Printed payload (label snapshot)         |
| `template_version` | `text` | Template version identifier           |
| `printer_name` | `text`   | Printer name (optional)                  |
| `printed_by`  | `uuid`    | Foreign key → `auth.users.id`            |
| `user_name`   | `text`    | Actor display name (denormalized)        |
| `printed_at`  | `timestamptz` | When the label was printed          |

**Indexes**: `id` (pk), `lot_id`, `item_id`, `printed_at`

**RLS**:

- Read: Any authenticated user
- Insert: `admin` or `lab_tech` only

---

### `consumption_logs`

Tracks usage/consumption events with reasons and optional session labels.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `item_id`     | `uuid`    | Foreign key → `inventory.id`             |
| `lot_id`      | `uuid`    | Foreign key → `lots.id`                  |
| `quantity`    | `numeric` | Quantity consumed                        |
| `unit`        | `text`    | Unit of measure                          |
| `reason_code` | `text`    | Reason code (prep/class/experiment/waste/other) |
| `session_label` | `text`  | Optional session grouping                |
| `notes`       | `text`    | Optional notes                           |
| `actor_user_id` | `uuid`  | Actor user id                            |
| `user_name`   | `text`    | Actor display name                       |
| `created_at`  | `timestamptz` | Event timestamp                      |

**Indexes**: `id` (pk), `item_id`, `lot_id`, `created_at`, `session_label`

**RLS**:

- Read: Any authenticated user
- Insert: `admin` or `lab_tech` only

---

### `waste_logs`

Records of chemical waste disposal.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `lot_id`      | `uuid`    | Foreign key → `lots.id` (optional)       |
| `item_name`   | `text`    | Name snapshot (legacy)                   |
| `waste_stream`| `text`    | Waste stream label (UI)                  |
| `description` | `text`    | Optional description                     |
| `hazard_groups` | `text[]` | Hazard groups                            |
| `quantity`    | `numeric` | Quantity disposed (legacy)               |
| `amount`      | `numeric` | Quantity disposed (UI)                   |
| `unit`        | `text`    | Unit (e.g., "mL", "g")                   |
| `disposal_method` | `text` | Disposal method                          |
| `container_id` | `uuid`   | Waste container (FK → `locations.id`)    |
| `handler_user_id` | `uuid` | Handler user (FK → `auth.users.id`)      |
| `date`        | `timestamptz` | Legacy timestamp                      |
| `log_date`    | `timestamptz` | UI timestamp                           |
| `notes`       | `text`    | Optional notes                           |
| `created_at`  | `timestamptz` | Creation timestamp                     |

**Indexes**: `id` (pk), `lot_id` (fk), `container_id` (fk), `date`, `log_date`

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

### `waste_containers`

Waste containers with lifecycle and location metadata.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `label`       | `text`    | Container label                          |
| `container_type` | `text` | Container type (drum, bottle, etc.)     |
| `waste_stream` | `text`   | Waste type/stream                        |
| `hazard_groups` | `text[]` | Hazard groups                           |
| `status`      | `text`    | `open`, `ready`, `picked_up`, `closed`   |
| `accumulation_start` | `timestamptz` | Accumulation start time     |
| `location_id` | `uuid`    | Storage location                         |
| `responsible_user_id` | `uuid` | Responsible user                    |
| `responsible_name` | `text` | Responsible person name                |
| `capacity`    | `numeric` | Capacity (mL or unit-specific)           |
| `notes`       | `text`    | Notes                                    |
| `created_at`  | `timestamptz` | Creation timestamp                   |
| `updated_at`  | `timestamptz` | Updated timestamp                    |

**Indexes**: `id` (pk), `status`, `location_id`, `accumulation_start`

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

### `waste_entries`

Waste container contents entries.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `container_id` | `uuid`   | Foreign key → `waste_containers.id`      |
| `lot_id`      | `uuid`    | Foreign key → `lots.id` (optional)       |
| `item_name`   | `text`    | Item name snapshot                        |
| `hazard_groups` | `text[]` | Hazard groups                           |
| `quantity`    | `numeric` | Quantity added                           |
| `unit`        | `text`    | Unit                                     |
| `entry_source` | `text`   | `lot` or `standalone`                    |
| `added_by`    | `uuid`    | Actor user id                            |
| `user_name`   | `text`    | Actor display name                       |
| `notes`       | `text`    | Optional notes                           |
| `created_at`  | `timestamptz` | Event timestamp                      |

**Indexes**: `id` (pk), `container_id`, `lot_id`, `created_at`

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

### `waste_manifests`

Waste pickup manifests.

| Column        | Type      | Description                              |
|---------------|-----------|------------------------------------------|
| `id`          | `uuid`    | Primary key                              |
| `manifest_number` | `text` | Manifest number                          |
| `status`      | `text`    | `open`, `picked_up`, `closed`            |
| `transporter` | `text`    | Transporter name                         |
| `container_ids` | `jsonb` | Array of container ids                   |
| `pickup_date` | `timestamptz` | Pickup date                           |
| `scheduled_return_date` | `date` | Scheduled return date         |
| `closed_at`   | `timestamptz` | Close timestamp                     |
| `created_at`  | `timestamptz` | Creation timestamp                   |

**Indexes**: `id` (pk), `status`

**RLS**:

- Read: Any authenticated user
- Write: `admin` or `lab_tech` only

---

## Row Level Security (RLS)

All tables have RLS enabled to enforce authorization at the database level.

### Helper Function

```sql
CREATE OR REPLACE FUNCTION is_admin_or_tech()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role IN ('admin', 'lab_tech', 'lab_technician')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Policy Patterns

#### Read (SELECT)

Most tables allow any authenticated user to read:

```sql
CREATE POLICY "table_select" ON table_name
  FOR SELECT USING (auth.uid() IS NOT NULL);
```

#### Write (INSERT/UPDATE/DELETE)

Only `admin` or `lab_tech` can write:

```sql
CREATE POLICY "table_insert" ON table_name
  FOR INSERT WITH CHECK (is_admin_or_tech());

CREATE POLICY "table_update" ON table_name
  FOR UPDATE USING (is_admin_or_tech());

CREATE POLICY "table_delete" ON table_name
  FOR DELETE USING (is_admin_or_tech());
```

#### User-Specific (e.g., profiles)

Users can read their own profile:

```sql
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (id = auth.uid() OR is_admin_or_tech());
```

### Why RLS?

- **Security**: Authorization is enforced at the database level, not just in application code
- **Defense in Depth**: Even if application logic is bypassed, RLS prevents unauthorized access
- **Audit**: All queries are subject to RLS, providing a consistent security model

---

## Migrations

**Location**: `supabase/migrations/`

### Files

1. **`01_schema.sql`**: Creates core tables
2. **`02_rls_policies.sql`**: Enables RLS and creates policies
3. **`03_seed.sql`**: Seeds initial data for development
4. **`04_add_item_name_to_logs.sql`**: Adds `item_name` to activity logs
5. **`05_add_columns.sql`**: Adds UI-aligned columns (profiles, locations, inventory, waste)
6. **`05_add_constraints.sql`**: Adds constraints and FK rules
7. **`05_update_rls.sql`**: Updates RLS helper + adds profile update policies
8. **`06_add_indexes.sql`**: Adds performance indexes
9. **`07_large_seed_data.sql`**: Large demo dataset
10. **`08_reset_rls_core.sql`**: Resets core RLS policies to strict rules
11. **`09_update_app_role.sql`**: Extends `app_role` enum for lab tech roles
12. **`10_inventory_lifecycle.sql`**: Adds lifecycle fields + inventory sync trigger
13. **`11_activity_logs_reason.sql`**: Adds reason field and expands actions

### Running Migrations

#### Option 1: Supabase CLI

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Link to your project
supabase link --project-ref <your-project-ref>

# Apply migrations
supabase db push
```

#### Option 2: Supabase Studio SQL Editor

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Copy and paste the contents of each migration file in order
4. Execute each script

### Verification

After running migrations, verify with:

```sql
-- List all tables
\dt

-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';

-- View policies
SELECT * FROM pg_policies WHERE schemaname = 'public';
```

---

## Summary

- **7 tables**: profiles, locations, inventory, lots, sds_docs, activity_logs, waste_logs
- **RLS enabled**: All tables have Row Level Security policies
- **UUID primary keys**: All tables use UUIDs for portability and security
- **Foreign keys**: Relationships enforce data integrity
- **Array + JSONB columns**: GHS/hazard groups stored as arrays; location constraints/layout stored as JSONB
- **Timestamps**: All tables track `created_at` (and `updated_at` where relevant)

This schema provides:

- **Traceability**: Activity logs track all changes
- **Safety**: Hazard groups and GHS codes support compatibility checks
- **Scalability**: Lot tracking enables fine-grained inventory management
- **Security**: RLS enforces authorization at the database level
