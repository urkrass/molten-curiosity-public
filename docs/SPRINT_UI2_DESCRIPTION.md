# UI Sprint 2 Description - Inventory Workbench + Saved Views

Date: Wed Jan 28 2026

## Goal
Turn inventory into an operator workbench, not a page.

## Guiding Principle
Operators can receive, move, or consume without losing list context.

## Work Items
- Implement Workbench mode (toggle)
  - Left: Filters + Saved Views
  - Center: Virtualized list/table
  - Right: Detail drawer (item/lot)
- Add Saved Views (user-scoped)
  - Low stock
  - Expiring soon
  - Missing SDS
  - Hazard group
  - Recently moved
  - Conflicts present
- Standardize row chips
  - Location
  - Qty/unit
  - Expiry
  - SDS status
  - Conflict indicator

## Definitions (Defaults)
- Expiring soon: expiry_date <= today + 30 days
- Recently moved: activity logs (Moved) in last 7 days, lot -> item resolution
- Missing SDS: no sds_docs rows for item
- Conflicts present: locations with compatibility conflicts from location_state_summary

## DoD
- User can process receiving/moving/consuming without losing context.
- Saved views are reusable and shareable (URL-based; DB sharing optional later).

## Non-Goals (This Sprint)
- Server-side saved views or sharing across users
- Custom view builder UI
