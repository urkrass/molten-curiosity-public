# Risky Change Policy

Certain changes carry higher risk and require strict governance.

## Critical Areas

Any change touching these files/directories is **High Risk**:

1. `supabase/migrations/*` (Database Schema)
2. `supabase/functions/*` (Edge Functions)
3. `src/domain/safety/*` (Chemical Logic)
4. `src/domain/auth/*` or RLS Policies (Security)

## Rules for High Risk Changes

1. **Double Confirmation**:
    - Must run `npm run verify`.
    - Must perform an explicit manual validation step (e.g., "Log in as user X and try Y").
2. **Snapshotting**:
    - If changing UI heavily, provide Before/After screenshots.
    - If changing Data, provide migration plan (Up/Down).
3. **Review**:
    - Must be reviewed by a Human (or a separate Agent session solely for audit).
    - RLS changes *require* running `tests/rls_verification.test.js`.

## Emergency Overrides

If a fix is critical (Site Down), you may bypass Double Confirmation but must log the change in `docs/INCIDENT_LOG.md` (to be created if needed) post-resolution.
