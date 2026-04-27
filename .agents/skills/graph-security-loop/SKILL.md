---
name: graph-security-loop
description: Use this for graph-aware security, DB/RLS, domain-boundary, or high-risk refactor tasks that need scout -> plan -> implement -> test -> review inside Codex.
---

# Graph Security Loop

Use this skill for bounded graph-aware security, DB/RLS, domain-boundary, and high-risk refactor work in this repository. It keeps Codex acting as the internal coordinator, with local graph MCP, project subagents, and focused tests as the truth layer.

## Required Inputs

Before starting, extract or ask for:

- **Target**: feature, file, symbol, RPC, migration, workflow, or risk.
- **Goal**: the behavior or risk to change.
- **Allowed files/areas**: explicit paths or directories.
- **Forbidden files/areas**: paths that must not be edited.
- **Implementation allowed**: yes/no.
- **Maximum repair attempts**: default `2`.

If implementation is not explicitly allowed, stop after the plan and review-ready findings.

## Mandatory Phase Order

### A. Preflight

1. Read `AGENTS.md`, `.codex/config.toml`, relevant `.codex/agents/*.toml`, and this skill.
2. Run safe status checks only: `git status --short`, graph status tools, and file discovery.
3. Classify the working tree. If unrelated high-risk changes touch DB/RLS/security, stop unless the user confirms scope.
4. Confirm forbidden areas are not needed. If they are needed, stop and ask for a revised scope.

### B. Graph Freshness

1. Always run `graph_status()` or the available graph-context status command first.
2. Report graph source, indexed commit/time, current commit, and freshness.
3. If graph is stale and a safe allowlisted refresh exists, refresh only after confirming it is local and non-destructive.
4. If graph is stale and cannot be refreshed safely, continue only with uncertainty labels.
5. Do not make confident architecture claims from stale graph data.

### C. Graph Scout

Use graph MCP before broad file reading:

1. `export_context_packet(target)` when available.
2. `get_feature_subgraph(target)` for workflows/features.
3. `trace_symbol(target)` or `trace_file(target)` for symbols/files.
4. `get_blast_radius(target)`.
5. `suggest_test_targets(target)`.

Validate the highest-signal graph results with direct file reads.

### D. Specialist Subagent Audit

Use these project agents if available:

- `graph-scout` for graph context, blast radius, and test suggestions.
- `architecture-planner` for implementation options.
- `code-mapper` for inputs, outputs, call sites, ownership, and side effects.
- `domain-guardian` for domain/safety/business logic boundaries.
- `db-rls-auditor` for migrations, RPCs, grants, RLS, SECURITY DEFINER, and repository contracts.
- `reviewer` for post-implementation diff review.
- `ui-flow-tester` when visible UI behavior or browser flows are affected.

Subagents used for scout/review/audit must be read-only. Do not expose write/destructive tools to them.

For DB/RLS/security tasks, the audit must explicitly cover:

1. SECURITY DEFINER functions, `auth.uid()`, explicit `search_path`, grants, and owner-context behavior.
2. Caller-supplied identity fields such as `p_actor_user_id`, `user_id`, `staff_id`, `admin_id`, email, or display name.
3. RLS policy composition on every touched table, including stale broad policies that may OR with stricter policies.
4. `anon` and `authenticated` grants and RPC exposure.
5. Migration replay risks: bundled PL/pgSQL, missing prerequisites, non-idempotent backfills, and uniqueness collisions.
6. Focused tests or SQL assertions proving spoofing and unauthorized access are blocked.

### E. Risk Classification

Classify the task before planning:

- **Critical**: auth, RLS, SECURITY DEFINER, production data safety, destructive mutation, secrets.
- **High**: domain safety, inventory/receiving/waste workflow correctness, migrations, shared repositories, cross-feature cache invalidation.
- **Medium**: isolated domain behavior, focused repository behavior, component state/control changes.
- **Low**: docs, tests, local tooling, non-behavioral refactors.

For DB/RLS/security work, stop before editing when the exploit path, desired authorization identity, migration shape, or test strategy is unclear.

### F. Plan

Return a short implementation plan before editing. Include:

1. old path and confirmed risk;
2. new path and authority boundary;
3. files to edit;
4. files not to edit;
5. test strategy;
6. rollback or repair criteria.

### G. Implementation

Implement only if allowed. Keep edits focused.

Rules:

- Do not edit forbidden files.
- Do not refactor unrelated code.
- Do not change UI behavior unless the task explicitly requires it.
- Do not add credentials, fake credentials, or external endpoints.
- Do not run migrations against production or staging.
- Use existing repo patterns and helpers.
- For DB/RLS/security changes, add focused tests or explicit verification steps.
- Keep large PL/pgSQL functions replay-safe: one top-level `CREATE OR REPLACE FUNCTION` per migration file when practical.
- Keep `GRANT`, `DO`, `NOTIFY`, backfill, and policy statements separate when local Supabase replay has shown parser sensitivity.
- Make backfills idempotent and collision-safe; do not hide duplicates by weakening constraints.
- When tightening RLS, drop or replace older broad policies on the same table instead of assuming a stricter new policy wins.

### H. Validation

Prefer focused tests first:

1. unit/domain tests for pure logic;
2. repository tests for data access contracts;
3. RLS/SQL/integration tests for DB/RPC authorization;
4. UI/component tests only when UI behavior is affected;
5. lint/typecheck only when safe and scoped.

Never run destructive commands. Never run arbitrary shell through MCP. Never hide failing tests.

For DB/RLS/security changes:

1. Run `npm run gate:db-rls` before claiming validation.
2. If local reset fails before the target migration, stop and report the replay blocker.
3. Do not interpret RLS test results until the target migration has actually applied.
4. Never validate against production or staging databases.
5. Report whether the gate proved replay from zero and the focused security assertions.

### I. Review

Use `reviewer` if available. Review:

- correctness;
- regression risk;
- missing tests;
- security/RLS/safety gaps;
- maintainability;
- blast radius against graph context.

Findings come before summaries.

### J. Repair Loop

Bounded repair loop:

1. Default maximum repair attempts: `2`.
2. Each attempt must address concrete failed validation or reviewer findings.
3. Re-run only the focused validation relevant to the repair.
4. Stop after max attempts and report remaining failures.

Do not keep iterating indefinitely.

### K. Final Report

Use this format:

- **Target**
- **Graph Freshness**
- **Risk Classification**
- **What Changed**
- **Tests Run**
- **Review Findings**
- **Remaining Risks**
- **Suggested Commit Message**
- **Suggested Next Task**

## Stop Conditions

Stop and report when:

- graph is missing and the task requires architecture claims;
- dirty tree contains unrelated high-risk changes;
- DB/RLS/security issue is unclear;
- tests fail after maximum repair attempts;
- migration is required but no test strategy exists;
- local reset cannot replay to the target migration;
- the required fix would depend on production/staging data or credentials;
- a SECURITY DEFINER authorization path cannot be proven to derive identity from `auth.uid()` or trusted server context;
- production/staging credentials or services are needed;
- requested scope becomes broad or ambiguous;
- a read-only agent would need destructive tool access to continue.

## Security Policy

- Caller-supplied identity must never be trusted for authorization.
- UI preview data must never be treated as authority.
- SECURITY DEFINER functions must be reviewed for `auth.uid()`, `search_path`, RLS bypass, grants, and spoofed actor risks.
- SECURITY DEFINER functions must set `search_path` explicitly.
- `p_actor_user_id`, `user_name`, email, profile display names, UI state, and local cache data are metadata unless explicitly proven authoritative.
- Authorization identity should come from `auth.uid()` or a server-verified context.
- RLS policies are ORed by PostgreSQL. When tightening RLS, search for older broad policies on the same table and drop or replace them.
- UI safety previews, `safetyResult`, client-side role checks, and cached compatibility state are display/input hints only.
- Domain and safety checks must be enforced at the command, repository, RPC, or database boundary.
- Migrations must include focused tests or verification steps.
- Secrets must never be committed. Legacy `.agent` tooling must not bypass `.codex` MCP restrictions or credential posture.
- Never auto-access production or staging databases.

## Validation Policy

- Confirm `.env` points to local services before DB tests.
- Do not run migrations unless the user explicitly allows a local migration step.
- If a task changes `supabase/migrations`, SECURITY DEFINER functions, RPC authorization, or RLS policies, run `npm run gate:db-rls` before claiming validation.
- If `db:reset:local` fails before the target migration, stop and report the replay blocker.
- Do not interpret RLS tests until the target migration has applied.
- Never use production or staging databases for DB/RLS validation.
- Large DB/RLS tasks must follow the bounded loop: graph freshness -> scout -> specialist audits -> plan -> focused implementation -> gate -> review -> stop/report.
- Do not run install commands.
- Do not use arbitrary shell through MCP.
- Report exact commands run and exact failures.
