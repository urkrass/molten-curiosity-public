# Security Boundaries

These rules capture the DB/RLS and authorization lessons from the actor-spoofing and migration-replay hardening work.

## Authority

- UI state is advisory only.
- Caller-supplied actor or user IDs are metadata only; they must never grant authority.
- SECURITY DEFINER functions must derive authorization from `auth.uid()` or trusted server context.
- SECURITY DEFINER functions must set `search_path` explicitly.

## RLS

- PostgreSQL combines permissive RLS policies with OR.
- When tightening access, search for older broad policies on the same table and drop or replace them.
- Review grants and exposure for `anon`, `authenticated`, service roles, and application roles.

## Migration Replay

- DB/RLS/RPC/security migrations are not validated until `npm run gate:db-rls` passes.
- Do not interpret RLS test results if local reset failed before the target migration.
- Never validate against production or staging databases.
- Prefer one top-level `CREATE OR REPLACE FUNCTION` per migration file for large PL/pgSQL functions.
- Keep backfills idempotent and collision-safe.

## Tooling

- `.codex` is the active project-local Codex safety posture.
- Legacy `.agent` tooling must not contain hard-coded secrets or bypass `.codex` MCP restrictions.
- Secrets must never be committed.
