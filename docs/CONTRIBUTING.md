# Contributing Guidelines

## Commit Hygiene

- **feat**: New feature (e.g., `feat: Add waste disposal report`)
- **fix**: Bug fix (e.g., `fix: Resolve null pointer in inventory`)
- **chore**: Maintenance/Refactor (e.g., `chore: Update deps`)
- **docs**: Documentation only

## Code Ownership

- **Core Platform**: `src/lib`, `supabase/*` (Strict Review)
- **Safety Domain**: `src/domain/safety` (Safety Officer Review)
- **UI/Feature**: `src/components/*` (Peer Review)

## Changelog

For user-facing changes, add a line to `CHANGELOG.md` (if exists) or include in the PR description under "Change Summary".

## Agent Protocol

1. Read `docs/AGENT_RUNBOOK.md`.
2. Create `task.md`.
3. Create `implementation_plan.md`.
4. Execute.
5. Verify.
6. Create `walkthrough.md`.
