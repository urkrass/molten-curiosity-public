# Sprint A6 Report

## Summary
- Added integrity probe storage (`integrity_runs`, `integrity_violations`) with admin-only RLS.
- Implemented integrity checks for negative quantities, orphaned references, trash mismatches, disposed lot state, and missing SDS revision metadata.
- Added Admin Console integrity panel with manual run, severity counts, and recent violations.
- Added CI integrity runner with scheduled workflow and CLI script.

## Validation
- `node scripts/runIntegrityChecks.js` (requires env vars + admin integrity account)

## Notes
- Apply `supabase/migrations/30_integrity_probes.sql` to enable integrity probe tables.
- Configure CI secrets: `INTEGRITY_USER_EMAIL`, `INTEGRITY_USER_PASSWORD` (or fallback to synthetic), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
