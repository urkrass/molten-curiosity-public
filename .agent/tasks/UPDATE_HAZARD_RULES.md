---
description: Update chemical compatibility or hazard rules
---
# Task: Update Hazard Rules

**Objective**: Modify the safety logic that determines if chemicals adhere to safety protocols.

## Context

- `src/domain/safety/compatibility.js` (Core Logic)
- `src/domain/safety/conflictDetails.js` (Explanations)
- `tests/domain/safety.test.js` (Verification)

## Procedure

1. **Modify Matrix/Logic**:
    - Update `COMPATIBILITY_MATRIX` or helper functions in `compatibility.js`.
2. **Update Explanations**:
    - If a new rule is added, update `CONFLICT_DETAILS` in `conflictDetails.js` to provide user-friendly warnings.
3. **Verify**:
    - Run `npm test tests/domain/safety.test.js`.
    - Add a new test case for the specific chemical pair/condition changed.

## Constraints

- Safety First: Default to `compatible: false` if unsure.
- Do NOT remove existing `ghs` codes unless deprecated.
- Ensure explanations are educational, not just "Error".
