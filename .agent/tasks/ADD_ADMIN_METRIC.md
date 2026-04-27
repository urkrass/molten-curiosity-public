---
description: Add a new metric card to the Admin Console
---
# Task: Add Admin Metric

**Objective**: Display a new system metric (count, status, ratio) in the Admin Console.

## Context

- `src/components/admin/AdminConsole.jsx`
- `src/components/admin/components/HealthPanel.jsx` (or similar panel)
- `src/hooks/queries/useAdminMetrics.js` (if exists) or create one.

## Procedure

1. **Fetch Data**:
    - If data exists in `synthetic_runs` or `system_errors`, use existing hooks.
    - If new data needed, creating `use[Metric]Query`.
2. **UI Component**:
    - Create a "Card" or "Row" in the appropriate Admin Panel.
    - Use `StatCard` or similar existing UI primitives.
3. **Verify**:
    - Open Admin Console.
    - Check if metric updates/loads.

## Constraints

- Use efficient queries (count(*), not select*).
- Cache queries with `staleTime: 5 mins` unless realtime is crucial.
