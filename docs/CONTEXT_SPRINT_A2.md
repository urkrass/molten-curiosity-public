# Context: Sprint A2 Health Probes

## Goal
Implement health checks (auth/db/storage/realtime), persist snapshots, and show current status + last 24h timeline in Admin Console.

## Current Status
- Health probes UI is live in `/admin` (Auth/DB/Realtime OK).
- Storage probe still failing with status **400** and empty `{}` error body.
- Storage policies were created via Supabase Storage UI, but access still fails.
- Admin audit log records `health_probe_manual` with status `fail` (expected while storage fails).

## Recent Storage Error Snapshot
- `status`: fail
- `details`: `{ bucket: 'health-probes', path: 'health/heartbeat.txt', status: 400, error: '{}' }`
- UI shows: `Status 400` for Storage card.

## What’s Implemented (Files)
- `supabase/migrations/28_health_snapshots.sql`
  - `health_snapshots` table + indexes
  - RLS: admin-only read/insert
  - Creates `health-probes` bucket + storage policies (may not apply due to storage ownership)
- `src/lib/health/healthChecks.js`
  - Auth/DB/Storage/Realtime checks
  - Storage check:
    - download first
    - if empty error => list + upload (no upsert)
    - if missing => upload (no upsert), treat 409 as OK
    - direct fetch probe to collect status/body
  - Storage fallback to `incident-attachments` (warn) if primary fails
- `src/lib/repositories/healthSnapshotsRepo.js`
- `src/hooks/queries/useHealthSnapshots.js`
- `src/components/admin/AdminConsole.jsx`
  - Health Probes panel: status cards + last 24h timeline + manual run
  - Shows bucket/path, status, error detail
- `tests/rls_verification.test.js`
  - Added `health_snapshots` RLS tests for student/lab_tech/admin
- `docs/DB_MODEL.md`
- `docs/SPRINT_A2_REPORT.md`

## Commits (main branch)
- `af00a713` feat: add health probes with snapshots
- `bf3393d8` fix: harden storage probe errors
- `3168397b` fix: add storage fetch probe
- `4c19252f` fix: treat empty storage errors as missing
- `0a0e67d2` fix: add storage probe fallback
- `e8139bc7` fix: avoid storage upsert permission

## What’s Blocking Storage
- Supabase Storage policies for `health-probes` appear to exist in the UI.
- Even with policies, storage probe gets **HTTP 400** (empty error body).
- Supabase SQL editor cannot alter `storage.objects` (owned by `supabase_storage_admin`).
- Policies were added via Storage UI, but the API still denies access.

## Next Steps (Recommended)
1) **Check Storage policies are correct (UI):**
   - Ensure only 4 policies for `health-probes` remain (SELECT/INSERT/UPDATE/DELETE).
   - Each policy definition should be:
     ```sql
     bucket_id = 'health-probes'
     and auth.uid() is not null
     and exists (
       select 1
       from public.profiles p
       where p.id = auth.uid()
         and p.role = 'admin'
     )
     ```

2) **Confirm bucket has no conflicting policies:**
   - Remove any duplicate policies with suffixes like `_0`, `_1`.

3) **Use fallback bucket if needed:**
   - Temporarily set in `.env`:
     ```
     VITE_HEALTH_STORAGE_BUCKET=incident-attachments
     ```
   - Restart `npm run dev` and run probe twice.

4) **Probe results query:**
   ```sql
   select status, error_message, details, created_at
   from health_snapshots
   where check_name = 'storage'
   order by created_at desc
   limit 1;
   ```

## Notes
- The storage probe is now tolerant of missing object (warn + create) and avoids `upsert` to reduce UPDATE permission requirements.
- The `incident-attachments` bucket already works; using it as a fallback keeps the health probe useful even if `health-probes` policies are blocked.
