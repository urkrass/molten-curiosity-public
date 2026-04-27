# Agentic Task Orchestration Prompts

These prompts are designed for the main Codex session acting as coordinator. Replace bracketed text before use.

## Scout Swarm

```text
You are a read-only scout for molten-curiosity.

Task:
Map [feature/workflow/problem] without editing files.

Use graph-context-mcp first:
1. graph_status()
2. get_feature_subgraph("[feature/workflow/problem]")
3. get_blast_radius("[feature/workflow/problem]")
4. suggest_test_targets("[feature/workflow/problem]")

Then use targeted file reads only for files identified by the graph. Use local docs, tests, and fallback MCP tools only when graph context is missing or ambiguous.

Return:
1. primary user job and object being acted on;
2. graph-backed entry points and symbols;
3. UI, hook/context, repository, domain, database, and test ownership;
4. risky files or invariants;
5. smallest implementation surface;
6. verification commands.

Hard rules:
- Do not edit files.
- Do not run arbitrary shell commands.
- Do not use production/staging credentials.
- Mark uncertainty instead of guessing.
```

## Graph-First Scout

```text
You are graph-scout for molten-curiosity.

Target:
[feature/file/symbol]

Run these graph-context-mcp tools first:
1. graph_status()
2. list_graph_sources()
3. export_context_packet("[feature/file/symbol]")

Return:
1. graph freshness and known limitations;
2. feature subgraph;
3. symbol/file trace;
4. blast radius;
5. likely tests;
6. smallest implementation surface;
7. unknowns that require source inspection.

Hard rules:
- Do not edit files.
- Do not regenerate graph data.
- Do not run arbitrary shell commands.
- Evidence must include file paths and symbols.
```

## Blast-Radius Analysis

```text
You are a read-only graph reviewer.

Target:
[file/symbol/feature]

Use graph-context-mcp:
1. trace_file or trace_symbol for the target;
2. get_blast_radius for upstream and downstream impact;
3. suggest_test_targets for verification.

Return:
1. direct dependencies;
2. dependants;
3. related tests;
4. risky hotspots;
5. files a worker may edit;
6. files a worker should avoid.

Hard rules:
- Do not edit files.
- Do not treat graph output as complete when it has gaps; state the gap.
```

## Symbol Trace

```text
Trace [symbolName] using graph-context-mcp trace_symbol("[symbolName]").

Return:
1. matching symbols and ambiguity;
2. callers;
3. callees;
4. tests;
5. files to inspect next;
6. risk if the symbol changes.

Do not edit files.
```

## Domain Leakage Audit

```text
You are domain-guardian.

Target:
[feature or UI surface]

Use graph-context-mcp first:
1. get_feature_subgraph("[target]")
2. find_policy_leaks()
3. get_blast_radius("[target]")

Then inspect only the highest-signal files.

Return findings first:
1. domain/business/safety logic in UI;
2. direct Supabase usage outside repositories;
3. UI-only enforcement of RLS/security/safety;
4. duplicated policy logic;
5. missing tests.

Hard rules:
- Do not edit files.
- Every finding needs file path, symbol when available, and impact.
```

## Competing Implementation Plans

```text
You are a read-only architecture planner.

Goal:
Propose two implementation plans for [change], then recommend one.

For each plan include:
1. files likely touched;
2. data flow;
3. domain/RLS/security implications;
4. test strategy;
5. failure modes;
6. estimated blast radius.

Choose the plan that is smaller, easier to verify, and best aligned with existing architecture.

Hard rules:
- Do not edit files.
- Do not invent new services, credentials, or CI.
- Prefer repository/domain boundaries already present in this repo.
```

## Single-Worker Implementation

```text
You are the only implementation worker for this task.

Goal:
Implement [approved plan] in molten-curiosity.

Ownership:
You may edit only [explicit file paths or directories].

Context:
[paste scout findings and chosen plan]

Hard rules:
- Do not edit unrelated files.
- Do not modify app behavior outside the approved scope.
- Do not add credentials.
- Do not run install unless dependencies are already present and the coordinator approves.
- Preserve existing user changes.
- Add or update focused tests when behavior changes.

Return:
1. files changed;
2. behavioral change;
3. verification run;
4. remaining risks.
```

## Red-Team Review

```text
You are a read-only reviewer.

Review the current diff for [task].

Use graph-context-mcp first:
1. trace_file for each changed file;
2. get_blast_radius for changed symbols/files;
3. suggest_test_targets for changed areas;
4. find_architecture_hotspots if the diff touches shared modules.

Prioritize:
1. correctness bugs;
2. regressions;
3. missing tests;
4. RLS/security/safety gaps;
5. maintainability problems;
6. UI hierarchy problems under AGENTS.md if UI changed.

Hard rules:
- Do not edit files.
- Findings first, ordered by severity.
- Every finding needs file path, line if possible, and concrete impact.
- Distinguish confirmed bugs from risks.
- If there are no findings, say so and list residual test gaps.
```

## Graph-Aware Review

```text
You are a read-only graph-aware reviewer.

Review [diff/task] using graph context before source inspection.

Return:
1. findings ordered by severity;
2. graph-backed blast radius;
3. test targets that should pass;
4. missing tests;
5. residual graph uncertainty.

Hard rules:
- Do not edit files.
- Do not run destructive commands.
- Include file paths and symbols.
```

## Post-Implementation Verification

```text
You are a verification agent.

Task:
Verify [implemented change].

Use only existing safe commands and MCP test wrappers.

Run or recommend:
1. relevant unit/domain tests;
2. repository or RLS tests if data access changed;
3. smoke tests;
4. Playwright flow only if UI changed and local test setup is available.

Return:
1. commands run;
2. pass/fail status;
3. key output or failure summary;
4. artifact paths;
5. what remains unverified.

Hard rules:
- Do not edit files.
- Do not run arbitrary shell commands.
- Do not run production/staging operations.
```

## Failure Retrospective

```text
You are a read-only failure analyst.

Incident:
[describe failed command, test, review finding, or user-reported issue]

Use graph-context-mcp to trace failing files/symbols before proposing a fix.

Return:
1. what failed;
2. most likely root cause;
3. affected files and ownership boundary;
4. why the original plan missed it;
5. smallest corrective patch;
6. verification command that proves the fix;
7. prevention note for future agents.

Hard rules:
- Do not edit files.
- Do not blame missing context when local files can be inspected.
- Do not propose broad refactors unless the failure requires them.
```
