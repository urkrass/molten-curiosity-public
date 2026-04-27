# Graph Security Loop Prompts

Copy these into Codex when you want the repo-local `$graph-security-loop` skill to coordinate graph scouting, specialist audits, focused implementation, validation, and review.

## Client/Context Safety Hardening

```text
Use $graph-security-loop.

Target:
InventoryContext.moveLot and MoveLotDrawer move safety.

Goal:
Ensure UI preview safety data is display-only and cannot authorize a move. Recompute authoritative safety at the context/domain command boundary.

Allowed files/areas:
src/context/InventoryContext.jsx
src/lib/inventory/
src/domain/safety/
src/components/MoveLotDrawer.jsx only if preview wiring must share helpers
tests/*inventory* or focused safety tests

Forbidden files/areas:
supabase/migrations/
src/lib/repositories except narrow read shape changes required for authoritative data
unrelated receiving/waste UI

Implementation allowed:
Yes.

Maximum repair attempts:
2.
```

## DB/RPC Actor Spoofing Hardening

```text
Use $graph-security-loop.

Target:
atomic_move_inventory actor authorization.

Goal:
Ensure inventory move authorization derives from auth.uid(), not caller-supplied p_actor_user_id.

Allowed files/areas:
supabase/migrations/
tests/rls_verification.test.js
docs only if documenting assumptions

Forbidden files/areas:
src/components/
src/context/
unrelated receiving or waste migrations

Implementation allowed:
Yes, only after the SQL evidence and test strategy are clear.

Maximum repair attempts:
2.

Security notes:
Do not access production/staging DB. Do not run migrations unless explicitly approved for local Supabase. SECURITY DEFINER functions must pin search_path and reject null auth.uid().
```

## Domain Logic Leakage Audit

```text
Use $graph-security-loop.

Target:
[UI component or workflow]

Goal:
Find domain, safety, or business policy logic leaking into UI or infrastructure and propose the smallest boundary correction.

Allowed files/areas:
Read-only unless I approve implementation after the audit.

Forbidden files/areas:
DB migrations, repository contracts, and unrelated UI.

Implementation allowed:
No. Return scout, risks, and implementation plan only.

Maximum repair attempts:
0.
```

## Receiving Workflow Focused Refactor

```text
Use $graph-security-loop.

Target:
ReceivingPanel.jsx::handleCommitShipment.

Goal:
Reduce blast radius by extracting receiving commit orchestration without changing workflow behavior, validation rules, or database contracts.

Allowed files/areas:
src/components/receiving/ReceivingPanel.jsx
src/lib/receiving/
tests/receiving*

Forbidden files/areas:
supabase/migrations/
src/lib/repositories/receivingRepo.js unless the scout proves a wiring-only change is required
unrelated inventory/waste UI

Implementation allowed:
Yes.

Maximum repair attempts:
2.
```

## Graph-Only Read-Only Scout

```text
Use $graph-security-loop.

Target:
[feature/file/symbol]

Goal:
Return graph-backed architecture, risk, blast radius, related tests, and safest implementation boundary. Do not edit files.

Allowed files/areas:
Read-only graph MCP and targeted file reads.

Forbidden files/areas:
All file edits, migrations, dependency installs, graph regeneration unless already allowlisted and explicitly requested.

Implementation allowed:
No.

Maximum repair attempts:
0.
```
