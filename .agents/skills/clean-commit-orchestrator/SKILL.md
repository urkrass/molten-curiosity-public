---
name: clean-commit-orchestrator
description: Use this to automatically stage, validate, and commit one clean commit group from the current working tree.
---

# Clean Commit Orchestrator

Use this skill to stage, validate, and commit exactly one clean commit group from a messy working tree.

Important distinction:

- `clean-commit-prep` plans commit groups only.
- `clean-commit-orchestrator` may stage, validate, and commit one group.

Do not push. Do not chain multiple commits unless the user explicitly says `commit all groups`.

## Required First Commands

Start with:

```bash
git status --short
git diff --stat
git diff --check
git diff --name-only
git diff --cached --name-only
```

If `git diff --check` fails, stop before staging.

## Existing Staged Files

If anything is already staged:

1. Inspect staged files with `git diff --cached --name-only` and `git diff --cached --stat`.
2. If staged files are clean and match exactly one group, validate and commit that group.
3. If staged files are mixed, unsafe, generated, secret-bearing, or ambiguous, stop and tell the user to unstage or approve cleanup.
4. Do not silently commit pre-staged mixed files.

## Grouping When Nothing Is Staged

If nothing is staged, group unstaged files using the same rules as `clean-commit-prep`.

Expected groups:

- db migration replay normalization
- DB/RLS/security hardening
- client/domain safety fix
- RLS test fixture repair
- Codex/MCP/tooling
- docs
- UI feature work
- generated/local artifacts

Select exactly one group to commit.

Default priority:

1. security hardening
2. RLS cleanup
3. migration replay normalization
4. client/domain safety fix
5. permanent gate/tooling
6. docs
7. UI/features

If the user provides a target group, use that group.

## Staging Rules

- Stage only exact files for the selected group.
- Never use `git add .` in a dirty repo.
- Prefer exact `git add -- path ...` commands.
- Use `git add -p` only when a file contains multiple unrelated changes and the group cannot otherwise be isolated.
- If exact staging is ambiguous, stop.
- Do not make `rg` / ripgrep a hard dependency for discovery or validation.
- Prefer `git grep`, PowerShell `Select-String`, or node-based file scanning before relying on `rg`.
- If using `rg` on Windows, first check `Get-Command rg -ErrorAction SilentlyContinue`.
- If `rg` is missing, print `ripgrep is optional but not installed. Install with: winget install BurntSushi.ripgrep.MSVC`, then fall back to `git grep` or `Select-String`.

Block immediately if the selected group includes:

- `node_modules/`
- `dist/`
- `test-results/`
- `playwright-report/`
- `.playwright-cli/`
- `.playwright-mcp/`
- `output/`
- `.gitnexus/`
- `.code-review-graph/`
- `supabase/.temp/`
- `receiving-audit.html`
- `obsidian-vault/`
- `.claude/`
- secrets or literal API keys

## Validation Rules

- DB/RLS/RPC/SECURITY DEFINER changes require:
  - `npm run gate:db-rls:stamp`
- Inventory move security changes require:
  - `npm run gate:db-rls:stamp`
  - `npm run test:rls:inventory`
- Docs-only changes require:
  - `git diff --check`
- Codex/MCP/tooling changes require:
  - `npm run commit:check`
  - syntax or dry-run checks when available
- UI changes require focused tests relevant to the changed files.

Do not claim validation from tests that were not run.

## Required Pre-Commit Checks

Before committing, run:

```bash
git diff --cached --name-only
git diff --cached --stat
npm run commit:check
```

Commit only if:

- staged files belong to exactly one group;
- validation passed;
- commit guard passed;
- no generated artifacts are staged;
- no secrets are staged;
- DB/RLS gate stamp matches the staged tree when required.

## Commit Messages

Use Conventional Commit style. Examples:

- `db: normalize local supabase migration replay`
- `fix(inventory): derive move RPC actor from auth context`
- `fix(inventory): recompute move safety at command boundary`
- `db: tighten remaining rls verification failures`
- `chore: add permanent db rls security gate`
- `docs: document server-authoritative security boundaries`

## After Commit

After a successful commit:

1. Show the commit hash.
2. Show remaining working tree summary.
3. Suggest the next group.
4. Stop.

Do not make another commit unless the user explicitly said `commit all groups`.

## Stop Conditions

Stop and report when:

- staged files are mixed;
- generated artifacts are staged;
- secrets are detected;
- DB/RLS group lacks a passing gate stamp;
- package files are mixed with security changes without a clear reason;
- validation fails;
- group ownership is unclear;
- `git status` changes unexpectedly after validation;
- exact staging would require guessing.

## Final Output

Return:

1. selected commit group;
2. files staged;
3. validation commands run;
4. commit message;
5. commit hash if successful;
6. remaining groups;
7. warnings.
