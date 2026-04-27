# Policy Review & Migration Checklist

> [!IMPORTANT]
> Use this checklist whenever modifying the Database Schema or RLS Policies.

## 1. Schema Changes

- [ ] **Backwards Compatibility**: Does this change break existing queries or code?
  - If YES: Have you updated the application code *before* or *simultaneously*?
- [ ] **Down Migrations**: Is this change destructive? (Dropping columns/tables)
  - [ ] If dropping, have you verified no data loss for critical user data?
- [ ] **Performance**: Have you added indexes for new foreign keys or frequently filtered columns?
- [ ] **Versioning**: Is the migration file named correctly (`YYYYMMDDHHMMSS_name.sql`)?

## 2. Row Level Security (RLS)

### New Tables

- [ ] **Enable RLS**: Did you run `ALTER TABLE x ENABLE ROW LEVEL SECURITY;`?
- [ ] **Default Deny**: Have you verified that *no one* can access the table until you add a policy?

### Policies

- [ ] **Select (Read)**:
  - Who needs to read this? (Student, Teacher, Lab Tech, Admin)
  - Is it scoped to `auth.uid()` (private) or valid for all authenticated users (shared)?
- [ ] **Insert (Write)**:
  - Who can create records?
  - Are you accidentally allowing users to insert records owned by *others*? (Check `with check`)
- [ ] **Update/Delete**:
  - Are these restricted to the owner or Admin/Lab Tech only?

### Roles Matrix

| Role | Can Read? | Can Write? | Notes |
| :--- | :--- | :--- | :--- |
| **Student** | [ ] | [ ] | Should be Read-only for most things. |
| **Teacher** | [ ] | [ ] | Can manage classes/assignments? |
| **Lab Tech** | [ ] | [ ] | Inventory manager. |
| **Admin** | [x] | [x] | Full access (Service Role/Admin Profile). |

## 3. Verification

- [ ] **Run RLS Suite**: `npm run test tests/rls_verification.test.js`
- [ ] **Drift Check**: `node scripts/check_migrations.js`
- [ ] **Application Check**: Does the UI handle "Permission Denied" errors gracefully?
