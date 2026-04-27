# Common Tasks Index

> **Use this guide to perform standard maintenance and feature work efficiently.**

## 1. Add a New Report / Chart

**Objective:** Add a new visualization to the Admin/Dashboard.

1. **Query:** Create a new method in `src/lib/repositories/analyticsRepo.js` (or similar) to fetch the aggregated data.
    - *Tip:* Use `rpc` if aggregation is complex to keep it server-side.
2. **Hook:** Create/Update `useAnalyticsQuery.js` to expose the data.
3. **UI:** create a new component in `src/components/analytics/`.
    - Use `recharts` for visualization.
    - Use `ResponsiveContainer` for layout safety.

## 2. Add a New Workflow Step

**Objective:** Add a step to the "Receive Inventory" or "Waste Disposal" flow.

1. **State:** Identify the context holder (e.g., `InventoryContext` or local state).
2. **Validation:** Add Zod schema validation for the new input.
3. **UI:** Add the step component. Ensure it has "Next" and "Back" controls.
4. **Persistence:** Ensure the final "Submit" calls a repository function that handles the entire payload transactionally.

## 3. Change RLS Policies

**Objective:** Allow a role (e.g., `teacher`) to do something new (e.g., `update` a table).

1. **Migration:** Create a new migration file: `supabase/migrations/<timestamp>_update_rls.sql`.
2. **SQL:**

    ```sql
    drop policy "Old Policy" on public.table;
    create policy "New Policy" on public.table
      for update
      using ( public.profile_role(auth.uid()) in ('admin', 'teacher') );
    ```

3. **Verify:**
    - Run `npm run bootstrap` (re-applies local DB state if needed, or just `supabase db reset` if heavy changes).
    - Run `npm run verify` to check regression tests.
    - **CRITICAL:** Add a specific test case in `tests/rls_verification.test.js` covering this new permission.

## 4. Add a New Repository

**Objective:** Interact with a new table.

1. **File:** Create `src/lib/repositories/<Feature>Repo.js`.
2. **Structure:**

    ```javascript
    import { supabase } from '../supabase';
    
    export const featureRepo = {
        async getAll() { ... },
        async getById(id) { ... },
        async create(data) { ... }
    };
    ```

3. **Export:** Add it to the codebase.
