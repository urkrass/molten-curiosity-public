# Project-Local Agentic Coding Stack

This repository uses a project-local Codex stack so the main Codex session can act as coordinator while narrow subagents inspect, audit, test, and review with controlled MCP access.

The stack is intentionally small:

- `.codex/config.toml` defines conservative project defaults and local MCP servers.
- `.codex/agents/*.toml` defines read-only specialist agents.
- `.agents/skills/graph-security-loop/SKILL.md` defines the repo-local reusable Codex skill.
- `mcp/graph-context-mcp` exposes read-only graph context from existing GitNexus, code-review-graph, and CodeGraph artifacts.
- `mcp/ambar-map-mcp` exposes read-only project intelligence tools.
- `mcp/db-guard-mcp` exposes read-only schema, RLS, RPC, and repository scanners.
- `mcp/workflow-test-mcp` wraps allowlisted local test scripts only.
- `docs/prompts/agentic-task-orchestration.md` contains copy-paste orchestration prompts.

No production credentials, staging credentials, global Codex config, or application behavior are changed by this stack.

`.codex` is the active project-local Codex stack for normal work in this repository. The older `.agent` folder is legacy; do not use it for routine Codex workflows unless its prompts, MCP access, and credential handling have been explicitly audited for the task.

## Repository Layout

- `.codex/`: active project-local Codex configuration, subagent definitions, hooks if introduced later, and MCP server configuration references.
- `.codex/agents/`: custom project subagent role contracts. Do not place reusable skills here.
- `.agents/skills/`: repo-local reusable Codex skills. Invoke the security/refactor loop with `$graph-security-loop`.
- `AGENTS.md` and `codex.md`: standing project rules and architecture guidance for Codex and humans.
- `mcp/`: local MCP servers and shared MCP support code.
- `docs/`: human-readable documentation.
- `docs/prompts/`: copy-paste prompt examples only; these are not active skills.

Legacy note: `.agent` remains in the repository for now, but `.codex` is the active Codex project-local setup. Legacy `.agent` MCP entries must not contain hard-coded secrets, and mutation-capable legacy tooling must not bypass the safer `.codex` posture.

## How To Invoke Skills

Run the graph-aware security/refactor loop by starting a request with:

```text
$graph-security-loop
```

## Current Repo Context

Package manager: npm, using `package-lock.json`.

Application stack: Vite, React, JavaScript/JSX, some TypeScript-ready tooling, Tailwind, NextUI, Three.js/React Three Fiber, Supabase.

Testing stack: Vitest, Testing Library, jsdom, Playwright.

Important domain surfaces:

- UI: `src/components`
- State and hooks: `src/context`, `src/hooks`
- Domain logic: `src/domain`
- Repository layer: `src/lib/repositories`
- Supabase schema, RLS, RPCs, and grants: `supabase/migrations`
- Tests: `tests`, `src/domain/**/__tests__`

## How To Check MCP Servers

Self-test each server without starting a long-running MCP session:

```bash
node mcp/ambar-map-mcp/server.mjs --self-test
node mcp/graph-context-mcp/server.mjs --self-test
node mcp/workflow-test-mcp/server.mjs --self-test
node mcp/db-guard-mcp/server.mjs --self-test
```

Send a minimal MCP-style request over stdio:

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}\n' | node mcp/ambar-map-mcp/server.mjs
```

On PowerShell:

```powershell
'{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | node mcp/ambar-map-mcp/server.mjs
```

## MCP Servers And Tools

### `graph-context-mcp`

Purpose: read-only adapter over existing graph artifacts. This is the first-stop MCP for scouts, planners, reviewers, and auditors.

Existing graph sources:

- GitNexus: `.gitnexus/meta.json`, `.gitnexus/lbug`
- code-review-graph: `.code-review-graph/graph.db`, `.code-review-graph/graph.graphml`, `.code-review-graph/graph.html`, `.code-review-graph/wiki`
- CodeGraph: `docs/architecture/graphs/codegraph-src.csv`
- Curated docs: `codex.md`, `docs/ARCHITECTURE_MAP.md`, `docs/architecture/APP_ARCHITECTURE_GRAPH.md`

Allowed tools:

- `graph_status()`
- `list_graph_sources()`
- `get_feature_subgraph(featureName)`
- `trace_symbol(symbolName)`
- `trace_file(filePath)`
- `get_blast_radius(target)`
- `suggest_test_targets(target)`
- `find_architecture_hotspots()`
- `find_policy_leaks()`
- `export_context_packet(target)`

Safety rules:

- It reads existing graph artifacts only.
- It opens `.code-review-graph/graph.db` in SQLite read-only mode.
- It does not rebuild graphs, install dependencies, run arbitrary shell, or connect to databases.
- If graph schema or coverage is unclear, treat output as partial context and verify with targeted file reads.

### `ambar-map-mcp`

Purpose: read-only fallback project intelligence when graph data is stale, missing, or ambiguous.

Allowed tools:

- `get_feature_map(featureName)`
- `trace_workflow(workflowName)`
- `list_domain_boundaries()`
- `find_policy_leaks()`
- `list_test_commands()`
- `list_repo_scripts()`

Resources:

- `ambar://domain-boundaries`
- `ambar://test-commands`

### `workflow-test-mcp`

Purpose: controlled wrapper around existing test scripts.

Allowed tools:

- `list_available_test_commands()`
- `run_smoke_tests()`
- `run_ui_tests_if_available()`
- `run_domain_tests_if_available()`

Safety rules:

- It only runs hardcoded npm scripts that already exist.
- It never accepts arbitrary shell commands.
- It does not run install commands.
- Test-running tools return `skipped` unless `MCP_ALLOW_TEST_RUNS=1` and `MCP_TEST_TARGET=local` are set after confirming `.env` and scripts point only at local test resources.
- UI tests may start the local Vite dev server through the existing Playwright config.

### `db-guard-mcp`

Purpose: read-only database/schema guard.

Allowed tools:

- `list_migrations()`
- `inspect_migration_files(pattern?, limit?)`
- `find_rls_policies()`
- `find_rpc_usage()`
- `find_repository_db_calls()`

Safety rules:

- It reads local files only.
- It never opens a live database connection.
- It never runs migrations, seeds, bootstrap scripts, or SQL writes.

## Agents

All project agents are read-only. They are designed to support the coordinator, not replace it. Scouts and reviewers should query `graph-context-mcp` before broad file reading.

- `graph-scout`: queries graph status, feature subgraphs, symbol/file traces, blast radius, tests, and hotspots.
- `architecture-planner`: proposes implementation plans from local code and docs.
- `code-mapper`: traces execution paths, imports, responsibilities, and ownership.
- `domain-guardian`: checks for business, safety, and policy logic leaking into UI or infrastructure.
- `db-rls-auditor`: reviews schema, migrations, repository contracts, RPCs, grants, and RLS risk.
- `ui-flow-tester`: runs or describes UI/browser flows and reports failures.
- `docs-researcher`: verifies assumptions against local docs and configured docs MCP servers.
- `reviewer`: reviews diffs after implementation for correctness, regressions, missing tests, security, and maintainability.

If a Codex build does not auto-discover `.codex/agents`, paste the relevant agent file into a spawned subagent prompt or use it as a role contract.

## Recommended Workflow

1. Scout with `code-mapper` and `architecture-planner`.
2. Start the scout pass with `graph-scout` or `graph-context-mcp export_context_packet(target)`.
3. Audit the planned change with `domain-guardian` and `db-rls-auditor`.
4. Implement with one worker only.
5. Review the diff with `reviewer`.
6. Verify with `workflow-test-mcp` and, when useful, `ui-flow-tester`.

Use multiple read-only scouts in parallel only when they have distinct questions. Use a single implementation worker to reduce conflicts and keep ownership clear.

## Graph Security Loop Skill

Use `$graph-security-loop` when a task needs the full bounded loop inside Codex:

```text
Use $graph-security-loop.

Target:
[feature/file/symbol/RPC]

Goal:
[security, DB/RLS, domain-boundary, or high-risk refactor goal]

Allowed files/areas:
[explicit paths]

Forbidden files/areas:
[explicit paths]

Implementation allowed:
[Yes/No]

Maximum repair attempts:
2
```

The skill lives at `.agents/skills/graph-security-loop/SKILL.md`. It replaces the ChatGPT-to-Codex handoff by making Codex run the internal sequence itself: graph freshness, graph scout, specialist subagent audits, risk classification, plan, focused implementation, validation, review, and at most two repair attempts.

Use it for:

- DB/RLS/RPC authorization hardening.
- SECURITY DEFINER review.
- domain or safety boundary hardening.
- high-risk refactors where graph blast radius matters.
- read-only weekly architecture/security scouts.

Do not use it for:

- simple one-file edits;
- visual-only tweaks with no security or architecture risk;
- tasks needing production/staging database access;
- broad rewrites without explicit allowed and forbidden areas;
- migration work without a focused test or verification strategy.

Why it is bounded:

- It has a fixed phase order.
- Default repair attempts are capped at `2`.
- It stops when DB/RLS/security evidence is unclear.
- It stops when graph data is missing but confident architecture claims are required.
- It reports failed tests instead of continuing indefinitely.

DB/RLS safety rules:

- Never trust caller-supplied identity for authorization.
- Treat UI preview data as display-only.
- Review SECURITY DEFINER functions for `auth.uid()`, pinned `search_path`, grants, RLS bypass, and spoofed actor risks.
- Confirm `.env` points to local services before DB tests.
- Never run production/staging migrations.
- Never use arbitrary shell through MCP.

Security lessons learned:

- Actor spoofing risk appeared when SECURITY DEFINER RPCs treated caller-supplied actor IDs as authority. Fixes must derive authorization identity from `auth.uid()` or trusted server context; caller-supplied IDs are metadata only.
- Client safety previews are advisory. UI-provided objects such as `safetyResult` must not authorize inventory, receiving, waste, or safety-critical commands.
- RLS policies are permissive ORs. Adding a stricter policy does not override an older broad policy; tighten access by searching for and dropping/replacing stale broad policies on the same table.
- Local migration replay is part of security validation. Do not interpret RLS test results unless `db:reset:local` reached and applied the target migration.
- Large PL/pgSQL functions should be isolated as one top-level `CREATE OR REPLACE FUNCTION` per migration file when practical. Keep grants, `DO`, `NOTIFY`, policies, and backfills separate when replay safety is at risk.
- Backfills must be idempotent and collision-safe. Preserve identity constraints instead of masking conflicts.
- Secrets must not be committed. Legacy `.agent` tooling is not the active safety posture and must not bypass `.codex` MCP restrictions.

Permanent DB/RLS gate:

- Run `npm run gate:db-rls` after any `supabase/migrations` change.
- Run `npm run gate:db-rls` after any SECURITY DEFINER RPC, RPC authorization, or RLS policy change.
- Run `npm run gate:db-rls` before merging DB/security branches.
- Use `npm run gate:inventory-move` only for focused inventory move iterations; it does not replace the full DB/RLS gate.
- Do not interpret RLS test results unless `db:reset:local` reached and applied the target migration.
- Never use production or staging databases for this gate.
- `db:reset:local` is destructive to local Supabase data.

Prompt examples are in `docs/prompts/graph-security-loop.md`.

## Clean Commit Prep Skill

Use `$clean-commit-prep` when the working tree is messy and before committing large Codex-generated changes. It inspects `git status --short`, `git diff --stat`, and `git diff --check`, then returns reviewable commit groups with exact `git add` commands and validation gates. It does not stage or commit unless explicitly asked after the plan is reviewed.

## Clean Commit Automation

- `$clean-commit-prep` plans reviewable commit groups before staging.
- `$clean-commit-orchestrator` stages, validates, and commits one clean group, then stops.
- Use `.\scripts\codex-clean-commit.ps1` to ask Codex to run the orchestrator from PowerShell.
- Use `.\scripts\codex-clean-commit.ps1 -TargetGroup "db rls security hardening"` to target one group.
- Use `.\scripts\codex-clean-commit.ps1 -DryRun` to inspect the selected group without staging or committing.
- `.githooks/pre-commit` runs `npm run commit:check` and blocks generated artifacts, likely secrets, broad mixed commits, and unvalidated DB/RLS staged trees.
- `npm run gate:db-rls:stamp` runs the full local DB/RLS gate and writes `.gate/db-rls.tree` for the current staged tree.
- DB/RLS staged changes cannot be committed until the stamp matches `git write-tree`.
- `.githooks/pre-push` runs `npm run gate:db-rls`; this is intentionally slower because it proves local replay and RLS verification before code leaves the repo.
- GitHub Actions and branch protection are still required for merge enforcement.
- The Codex Commit button is safe only when the staged diff is safe. The pre-commit hook checks the Git index; it cannot judge unstaged files that Codex does not stage.

Manual planning:

```text
$clean-commit-prep
```

Automatic one-group commit:

```text
$clean-commit-orchestrator
```

PowerShell wrapper:

```powershell
.\scripts\codex-clean-commit.ps1
.\scripts\codex-clean-commit.ps1 -TargetGroup "db rls security hardening"
.\scripts\codex-clean-commit.ps1 -DryRun
```

Codex Commit button behavior: it commits whatever is staged. Use the orchestrator when you want Codex to choose one group, stage exact files, validate, run `npm run commit:check`, commit, and stop. Pre-commit and pre-push hooks remain enforcement, while CI and branch protection remain final merge enforcement.

Ripgrep is optional for clean-commit workflows. Prefer `git grep`, PowerShell `Select-String`, or node-based scanning when `rg` is unavailable. To install ripgrep on Windows:

```powershell
winget install BurntSushi.ripgrep.MSVC
```

## Adding A New MCP Server Safely

1. Prefer read-only tools first.
2. Put the server under `mcp/<server-name>/server.mjs`.
3. Use dependency-free Node unless a small dependency is clearly justified.
4. Do not read `.env` or other secret files.
5. Do not connect to production or staging services.
6. Do not expose arbitrary shell, SQL, GitHub, or filesystem write tools.
7. If mutation is necessary, expose one narrow allowlisted action, document the exact command, and require coordinator approval.
8. Add a `--self-test` mode.
9. Add the server to `.codex/config.toml` with comments listing allowed tools.
10. Update this document and the relevant agent MCP access.

## Security Rules

- Keep Codex config project-local under `.codex/`.
- Do not edit `~/.codex` for this repo.
- Do not add credentials, fake credentials, or fake external endpoints.
- Do not expose production/staging database mutation.
- Do not expose destructive shell, database, or GitHub actions to read-only agents.
- Treat `supabase/migrations`, `supabase/functions`, `src/domain/safety`, auth, permissions, and RLS as high-risk.
- Tests and CI are the truth layer; plans are not complete until verified.
- Do not put API keys in project MCP config. Use environment placeholders like `${LINEAR_API_KEY}` when a non-Codex tool needs an external connector.

## Refreshing Graph Data

Status commands are read-only and safe:

```powershell
node_modules\.bin\gitnexus.cmd status
.venv\Scripts\code-review-graph.exe status
```

Refresh commands mutate local graph artifacts and should be run only when intentionally updating graph state:

```powershell
node_modules\.bin\gitnexus.cmd analyze .
.venv\Scripts\code-review-graph.exe update
.venv\Scripts\code-review-graph.exe postprocess
```

Do not run graph refresh commands from read-only agents.

## Known TODOs

- Agent auto-discovery depends on Codex build support. The agent TOML files are still useful as copy-pasteable role contracts.
- External documentation MCP servers are intentionally left as commented placeholders until configured without secrets.
- The local MCP implementation is a minimal stdio JSON-RPC server rather than the full MCP SDK. Add the SDK later only if the repo standardizes on it.
- Current CodeGraph CSV is low-signal for this React/JavaScript tree.
- Some built-in code-review-graph MCP tools errored in this session with a path handling issue; `graph-context-mcp` is the project-local read-only adapter until that is fixed upstream.
