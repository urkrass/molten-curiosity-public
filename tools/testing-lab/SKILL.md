---
name: testing-lab
description: Run named feature and process checks for this app through a small repo-native testing lab, then review the linked manual checklist for workflow comfort and regressions.
---

# Purpose

Use this when you need to test a real feature or process in this app without deciding from scratch which commands to run.

This testing lab is meant to answer:

- what should I run for receiving?
- what is the smallest useful smoke recipe for inventory or waste?
- what manual checks still matter after the automated suite passes?

It is not a generic testing essay. It is a concrete runner plus a checklist.

# Entry points

Use these commands from the repo root:

```bash
npm run test:lab:list
npm run test:lab -- receiving
npm run test:lab -- critical
npm run test:lab -- smoke-e2e
npm run test:lab -- receiving --dry-run
```

# Recipes

Recipes live in:

- `tools/testing-lab/recipes.json`

The runner lives in:

- `tools/testing-lab/run.ps1`
- `tools/testing-lab/run.mjs` (reference implementation)

Each recipe contains:

- a title
- a short purpose
- one or more automated commands
- manual checks for user-comfort and workflow trust

# Workflow

## Step 1 - Choose the job

Pick the smallest recipe that matches the thing you changed.

Examples:

- receiving changes -> `receiving`
- several core flows touched -> `critical`
- end-to-end browser path -> `smoke-e2e`

## Step 2 - Run the recipe

Run the recipe and let it stop on the first failed command.

If you only want to inspect what would run, use `--dry-run`.

## Step 3 - Read the manual checks

Do not stop at green automation if the user-facing flow might still be awkward.

Always read the manual checklist and confirm:

- the main task is obvious
- the main button is obvious
- the screen does not feel denser than necessary
- the flow lands on the next sensible action

## Step 4 - Extend the lab when needed

If a new feature or workflow needs repeatable verification:

1. add a new recipe in `tools/testing-lab/recipes.json`
2. keep the automated commands narrow
3. add 2-4 manual checks that reflect real operator behavior
4. prefer existing test files and scripts before inventing new ones

# Rules

- Prefer named recipes over ad hoc command piles.
- Keep one recipe focused on one feature or process.
- Manual checks must be written in operator language, not implementation language.
- If a change is mostly UX, include at least one manual comfort check.
- If a flow can corrupt trust when it fails, include a checkpoint/save-path check.

# Output contract

When using this skill:

1. say which recipe you are running and why
2. run the named recipe
3. summarize pass/fail by recipe, not by raw command noise
4. call out manual checks still recommended after automation
