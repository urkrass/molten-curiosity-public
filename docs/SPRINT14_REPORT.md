# Sprint 14 Report

## Summary
- Realtime cache updates now patch inventory data instead of invalidating all queries.
- Inventory list is virtualized and SDS status is fetched in a single batch per page.
- Waste logs are capped and virtualized to keep Safety dashboards responsive.
- Sentry error reporting is wired into app startup and error boundaries.
- Playwright smoke test covers receive -> move -> consume -> waste, with stable test IDs.
- Added CI workflow with Playwright browser install and an opt-in e2e job.
- Added a smoke unit test script that skips RLS.

## Validation
- `npm run test:e2e` passed (receive -> move -> consume -> waste).
- `node scripts/benchmark_queries.js` passed (19/19 queries < 500ms, avg 238ms).
- `npm test` passed (72 tests).

## Files Touched (Highlights)
- src/context/InventoryContext.jsx
- src/components/InventoryList.jsx
- src/components/SafetyDashboard.jsx
- src/components/Receiving.jsx
- src/components/ItemDetailView.jsx
- tests/e2e/critical-flows.spec.js
- playwright.config.js
