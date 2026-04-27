# Sprint A2 Report: Health Probes v1

**Status:** ⚠️ In Progress (Completion imminent)
**Date:** 2026-02-01

## Goal

Implement a "Heartbeat" system to instantly diagnose which dependency (Auth, DB, Storage, Realtime) is failing.

## Delivered Items

### 1. Server-Side Health Probes

- **Architecture:** The `admin-action` Edge Function runs probes close to the data, ensuring results reflect the *server's* perspective, not just the client's internet connection.
- **Checks Implemented:**
  - **Auth:** Verifies JWT validation and User ID retrieval.
  - **DB:** Performs a lightweight `select` on the `profiles` table (latency tracked).
  - **Storage:** Writes a `heartbeat` file to `health-probes` bucket, then reads it back. Includes "Self-Healing" (auto-creates bucket if missing).
  - **Release:** Reports current system version.

### 2. Health Snapshots

- **Storage:** Results are persisted to `health_snapshots` table.
- **Retention:** Useful for debugging intermittent failures vs. outages.

### 3. Admin UI Visualization

- **Health Panel:** Displays "Traffic Light" status (OK/FAIL) and latency for each service.
- **Optimistic UI:** "Run Probe" button gives instant feedback while background sync ensures persistence.

## Remaining Work (In Progress)

1. **Realtime Check:** Adding a connectivity test to the Edge Function to verify Supabase Realtime reachability.
2. **Timeline View:** Visualizing the last ~24h of snapshots to show stability trends.

## Known Issues (Resolved)

- **"Ghost Failure":** UI initially showed stale "FAIL" records due to a table name mismatch (`health_check_snapshots` vs `health_snapshots`) and race conditions. Fixed via table rename and Optimistic UI.
