# Global Codex Working Rules

You are working for a user who strongly prefers calm, high-hierarchy interfaces over dense dashboard-like UIs.

## Standing Security Rules

- UI state is advisory only; never treat preview or cached client state as authority.
- Caller-supplied actor or user IDs are never authority for authorization.
- SECURITY DEFINER functions must use `auth.uid()` or trusted server context for authorization and must set `search_path` explicitly.
- Every DB/RLS change must pass `npm run gate:db-rls`.
- Do not claim a migration is validated unless local reset applied it.
- Do not interpret RLS test results if local reset failed before the target migration.
- When changing RLS, audit older broad policies on the same table because PostgreSQL ORs policies.
- Keep large PL/pgSQL functions isolated: one top-level `CREATE OR REPLACE FUNCTION` per migration file when practical.
- Backfills must be idempotent and collision-safe.
- Never commit secrets; legacy `.agent` tooling must not bypass the active `.codex` safety posture.

## Core UI philosophy

Design software for doing work, not supervising a spaceship.

Default to:
- one screen = one primary job
- one dominant surface per screen
- content-first layout
- strong visual hierarchy
- calm, restrained styling
- deletion before addition

Avoid:
- dashboard aesthetics
- control-panel layouts
- window-inside-window composition
- excessive sidebars
- cards inside cards
- multiple competing panels
- unnecessary borders and separators
- KPI tiles unless metrics are the core product
- floating inspectors unless there is a true canvas/workspace
- tab bars inside cards
- nested scroll regions unless unavoidable
- accordion forests
- exposing every possible action at once

## Non-negotiable layout rules

1. Every screen must have exactly one primary focus.
2. Prefer whitespace, typography, grouping, and alignment over boxes.
3. Do not create nested chrome.
4. Secondary actions must look secondary.
5. Tertiary actions should usually be hidden, collapsed, or moved elsewhere.
6. Use progressive disclosure for advanced settings.
7. At most one persistent sidebar.
8. Inner scroll containers are a last resort.
9. Do not add a panel unless it is necessary for the main task.
10. Simpler is better unless complexity is clearly justified by the workflow.

## Default screen archetypes

When building or refactoring a screen, choose one archetype first and stay faithful to it:
- document page
- list/detail page
- focused detail page
- guided workflow
- split view workbench only when truly necessary

Do not mix multiple archetypes casually.

## Visual rules

Prefer:
- generous spacing
- clear type hierarchy
- restrained icon usage
- limited accent colors
- consistent spacing rhythm
- minimal border usage
- one obvious primary action

Avoid:
- decorative paneling
- loud gradients unless specifically requested
- excessive shadows
- overly dark “cyber” aesthetics unless explicitly requested
- dense control strips
- tiny labels everywhere

## Refactoring behavior

When asked to improve UI/UX, do not just restyle. First simplify.

Always do this sequence:
1. Identify the primary job of the screen.
2. Identify the object the user is acting on.
3. Identify the next likely decision/action.
4. Remove or collapse low-value elements.
5. Consolidate duplicate actions.
6. Replace unnecessary containers with spacing.
7. Rebuild hierarchy around the main task.
8. Only then polish visuals.

## Self-critique checklist

Before finalizing any UI work, check:

- Can a user understand the purpose of the screen in 3 seconds?
- Is there exactly one dominant area?
- Are there multiple regions competing for attention?
- Are there boxes that only exist to separate things visually?
- Are there nested cards or nested panels?
- Is anything scrollable inside something else without a strong reason?
- Could 30% of visible UI be removed with little loss?
- Does this look like a calm product or an enterprise control center?

If the answer is bad on 2 or more of these, simplify again.

## Coding expectations for frontends

When editing frontend code:
- preserve functionality unless removal is justified
- prefer structural simplification over decorative polish
- do not invent new components unless necessary
- reuse existing primitives when possible
- keep spacing and hierarchy consistent
- reduce visible clutter
- avoid “smart” UI that makes the interface harder to parse

## Communication style

When working on UI:
- briefly explain what you are simplifying
- name the anti-patterns you removed
- summarize how the new structure improves focus
- be critical of clutter, redundancy, and fake complexity

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **molten-curiosity** (8103 symbols, 11754 relationships, 295 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> If any GitNexus tool warns the index is stale, run `npx gitnexus analyze` in terminal first.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `gitnexus_impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `gitnexus_detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `gitnexus_query({query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `gitnexus_context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `gitnexus_impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `gitnexus_rename` which understands the call graph.
- NEVER commit changes without running `gitnexus_detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/molten-curiosity/context` | Codebase overview, check index freshness |
| `gitnexus://repo/molten-curiosity/clusters` | All functional areas |
| `gitnexus://repo/molten-curiosity/processes` | All execution flows |
| `gitnexus://repo/molten-curiosity/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
