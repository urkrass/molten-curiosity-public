---
name: clean-commit-prep
description: Use this to split a messy working tree into safe, reviewable commit groups with exact git add commands and validation gates.
---

# Clean Commit Prep

Use this skill when the working tree is messy and the user wants reviewable commit groups before staging or committing.

This skill has one job: inspect the current working tree, group changes by purpose, and return exact staging and validation commands. Do not stage, commit, push, or edit files unless the user explicitly asks after reviewing the plan.

## Required First Commands

Run these before proposing groups:

```bash
git status --short
git diff --stat
git diff --check
```

If `git diff --check` fails, report the whitespace or conflict-marker issue in the warnings section and keep grouping read-only.

## Grouping Categories

Group files by purpose:

- DB migration replay normalization
- DB/RLS/security hardening
- client/domain safety fix
- RLS test fixture repair
- Codex/MCP/tooling
- docs
- UI feature work
- generated/local artifacts

Use additional groups only when a distinct reason to exist is clear.

## Hard Rules

- One commit = one reason to exist.
- Do not mix DB/RLS migrations with UI changes.
- Do not mix package/tooling changes with security fixes.
- Do not include generated/local artifacts.
- Do not include `node_modules`, `dist`, `test-results`, Playwright output, graph caches, Supabase temp files, local debug artifacts, or temporary logs.
- Do not use `git add .` in a dirty repo.
- Prefer exact `git add -- path ...` commands.
- Use `git add -p` when a file contains changes for multiple commit groups.
- Treat `package.json` and `package-lock.json` as high-risk for grouping; include them only with a clear tooling/dependency reason.
- Search staged and unstaged diffs for literal secrets before recommending a commit.
- Before telling the user to commit DB/RLS changes, instruct them to run `npm run gate:db-rls:stamp`.
- Remind that the pre-commit hook blocks DB/RLS commits without a matching gate stamp for the current staged tree.
- Do not make `rg` / ripgrep a hard dependency.
- Prefer `git grep`, PowerShell `Select-String`, or node-based file scanning before relying on `rg`.
- If using `rg` on Windows, first check `Get-Command rg -ErrorAction SilentlyContinue`.
- If `rg` is missing, print `ripgrep is optional but not installed. Install with: winget install BurntSushi.ripgrep.MSVC`, then fall back to `git grep` or `Select-String`.

## Output For Each Commit Group

For each group, include:

- proposed commit message;
- files included;
- exact `git add` command;
- validation command required before commit;
- files that must stay unstaged;
- risk notes.

## Validation Rules

- DB/RLS/RPC/SECURITY DEFINER changes require `npm run gate:db-rls`.
- DB/RLS/RPC/SECURITY DEFINER commits require `npm run gate:db-rls:stamp` after staging and before commit.
- Inventory move security requires `npm run gate:db-rls` and `npm run test:rls:inventory`.
- Docs-only changes require `git diff --check`.
- Codex/MCP tooling changes require syntax or dry-run checks when available.
- UI changes require focused unit, component, or e2e tests relevant to the changed files.
- Package/tooling changes require the narrowest relevant script, usually `npm run build`, `npm run test:smoke`, or the specific tool dry run.

Do not claim validation from tests that were not run.

## Stop Conditions

Stop and warn when:

- generated artifacts are staged;
- unrelated files are mixed into a security commit;
- target migration has not been validated but the commit claims DB/RLS validation;
- `package-lock.json` or `package.json` changed without a clear tooling reason;
- secrets or literal API keys appear in staged or unstaged diffs;
- a proposed group would require `git add .`;
- a commit cannot be separated without patch staging.

## Final Output Format

Use this exact structure:

## A. Working Tree Summary

Summarize modified, deleted, untracked, generated/local, and high-risk files.

## B. Proposed Commit Groups

Use a table. Each row should include commit message, purpose, files, validation, and risk notes.

## C. Exact Commands

List the exact `git add` command for each group. Use `git add -p` where required.

## D. Validation Required

List validation commands by group and explain which must run before commit.

## E. Files To Leave Unstaged

List generated/local artifacts and unrelated files that should not be included.

## F. Warnings

Call out mixed files, package changes, secrets, generated artifacts, and validation gaps.

## G. Recommended First Commit

Name the first safest commit to create and why.
