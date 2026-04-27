---
description: Add a new report to the Reports page
---
# Task: Add New Report

**Objective**: Create a new report view/component and register it in the Reports domain.

## Context

- `src/components/reports/Reports.jsx` (Registry)
- `src/components/reports/views/` (Report Components)
- `src/domain/reports/` (Domain Logic/Queries)

## Procedure

1. **Create Component**:
    - Create `src/components/reports/views/[ReportName]Report.jsx`.
    - Use `Recharts` for visualization if needed.
    - Use `supabase` client for data fetching (via `useQuery`).
2. **Register Report**:
    - Open `src/components/reports/Reports.jsx`.
    - Import the new component.
    - Add entry to `REPORT_TYPES` array:

        ```javascript
        { id: 'report_id', label: 'Report Name', component: <ReportNameReport /> }
        ```

3. **Verify**:
    - Start dev server.
    - Navigate to Reports page.
    - Select new report from dropdown.
    - Verify data loads.

## Constraints

- Do NOT modify global CSS.
- Use existing `useQuery` patterns.
- Keep queries inside the component or a dedicated hook in `src/hooks/queries/`.
