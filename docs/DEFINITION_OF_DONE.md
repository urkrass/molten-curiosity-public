# Definition of Done (DoD)

For a task or PR to be considered "Done", it must meet the following criteria.

## 1. Code Quality

- [ ] **Linting**: `npm run lint` passes with 0 errors.
- [ ] **Formatting**: Code follows project style (Prettier/ESLint).
- [ ] **No Dead Code**: Unused variables/functions removed.

## 2. Testing

- [ ] **Unit Tests**: `npm test` passes.
- [ ] **Coverage**: Implementation has associated unit tests.
- [ ] **Verification**: The `npm run verify` command (which includes build/test/lint) passes.

## 3. System Integrity

- [ ] **Migrations**: If schema changed, migration file exists and is idempotent.
- [ ] **RLS**: If data access changed, RLS policies are verified via `tests/rls_verification.test.js`.
- [ ] **Safety**: Chemical compatibility logic is intact.

## 4. Documentation

- [ ] **Walkthrough**: A `walkthrough.md` artifact (or section) explains the changes.
- [ ] **Comments**: Complex logic is commented with "Why", not just "What".

## 5. Agent Specifics

- [ ] **Artifacts**: All relevant Agent Artifacts (`task.md`, `implementation_plan.md`) are updated.
