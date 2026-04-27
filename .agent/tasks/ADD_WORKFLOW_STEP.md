---
description: Add a step to an existing step-by-step workflow (e.g., Synthetic Checks)
---
# Task: Add Workflow Step

**Objective**: Insert a new step into `scripts/runSyntheticChecks.js` or similar workflow scripts.

## Context

- `scripts/runSyntheticChecks.js`
- `supabase/functions/admin-action/index.ts` (Mirror logic for Edge Function)

## Procedure

1. **Local Script**:
    - Define `const run[NewStep]Step = async (client) => { ... }`.
    - Use `buildStepResult` helper.
    - Add to `runners` array in `runFlow` function.
2. **Edge Function (Parity)**:
    - Open `supabase/functions/admin-action/index.ts`.
    - Locate `handleSyntheticProbe`.
    - Add logic block for new step.
    - Push to `steps` array.
3. **Verify**:
    - Run `node scripts/runSyntheticChecks.js`.
    - Ensure new step appears in output and DB `synthetic_steps`.

## Constraints

- Step names must be `snake_case`.
- Must handle errors gracefully (try/catch) and return `fail` status, not crash.
- Timeouts must be enforced for network calls.
