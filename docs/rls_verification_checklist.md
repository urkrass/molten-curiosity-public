# RLS Verification Checklist

This document provides a manual verification checklist for Row Level Security policies as a backup to the automated test suite.

## Overview

The application uses 4 user roles with different permission levels:

- **student**: Read-only access for learning
- **teacher**: Read access + limited write (activity logs)  
- **lab_tech**: Full CRUD on inventory, lots, locations, waste
- **admin**: Full access to everything including user management

## Verification Method

To manually test RLS policies:

1. Create test users in Supabase Auth dashboard with different roles
2. Set their role in the `profiles` table
3. Use SQL Editor with `SET request.jwt.claims = '{"sub": "<user-id>"}'` to impersonate users
4. Attempt various operations and verify expected behavior

-- Impersonate student
SET request.jwt.claims = '{"sub": "<student-user-id>"}';

-- Should succeed
SELECT *FROM inventory LIMIT 5;
SELECT* FROM lots LIMIT 5;
SELECT * FROM locations;

-- Should fail
INSERT INTO inventory (name, category) VALUES ('Unauthorized', 'reagent');
UPDATE inventory SET quantity = 999 WHERE id = '<any-id>';
DELETE FROM lots WHERE id = '<any-id>';

```

### Test Lab Tech Full Access

```sql
-- Impersonate lab_tech
SET request.jwt.claims = '{"sub": "<labtech-user-id>"}';

-- Should all succeed
INSERT INTO inventory (name, category, unit, min_stock) 
VALUES ('Test Chemical', 'reagent', 'L', 10) RETURNING id;

UPDATE inventory SET min_stock = 15 WHERE name = 'Test Chemical';

INSERT INTO lots (item_id, quantity, unit, status) 
VALUES ('<item-id>', 25, 'L', 'active');

DELETE FROM inventory WHERE name = 'Test Chemical';
```

### Test RLS Policy Enforcement

```sql
-- Without setting JWT (anonymous)
SET request.jwt.claims = '';

-- Should all fail
SELECT * FROM inventory;
SELECT * FROM lots;
```

## Notes

- The automated test suite in `tests/rls_verification.test.js` covers these scenarios programmatically
- Run `npm test tests/rls_verification.test.js` for automated verification
- Manual testing is useful for debugging specific policy issues
- Remember to reset JWT claims: `RESET request.jwt.claims;`
