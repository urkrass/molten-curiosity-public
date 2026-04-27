# Architecture Overview

This document describes the architecture of the Molten Curiosity Lab Inventory application, covering state ownership, folder boundaries, domain logic, and data flow patterns.

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [State Management](#state-management)
3. [Folder Structure & Boundaries](#folder-structure--boundaries)
4. [Domain Safety Module](#domain-safety-module)
5. [Data Flow](#data-flow)
6. [Realtime Updates](#realtime-updates)
7. [Authentication & Authorization](#authentication--authorization)

---

## Tech Stack

- **Frontend**: React 18 with Vite
- **UI**: NextUI (React) + Tailwind CSS + Framer Motion
- **Backend**: Supabase (PostgreSQL + Auth + Realtime)
- **State Management**:
  - **Server State**: React Query (@tanstack/react-query)
  - **UI State**: React Context API
- **3D Graphics**: Three.js + React Three Fiber (for StoreroomScene)
- **Testing**: Vitest + jsdom

---

## State Management

We follow a clear separation of concerns for state management:

### Server State (React Query)

**Owner**: `src/hooks/queries/`

All data from Supabase (inventory items, locations, logs) is managed by React Query hooks. This provides:

- Automatic caching
- Background refetching
- Optimistic updates
- Cache invalidation

**Key Hooks**:

- `useItemsQuery()` - Fetch all inventory items
- `useItemQuery(id)` - Fetch a single item
- `useInventoryMutations()` - Add/update/delete items
- `useLocationsQuery()` - Fetch all locations

**Usage Example**:

```javascript
import { useItemsQuery } from '../hooks/queries/useItemsQuery';

function MyComponent() {
  const { data: items, isLoading } = useItemsQuery();
  // ...
}
```

### UI State (React Context)

**Owner**: `src/context/`

UI-specific state (filters, selections, modal open/close, etc.) is managed by React Context providers:

- `InventoryContext` - Filters, selected items, UI helpers
- `AuthContext` - Current user session and roles
- `WasteContext` - Waste management UI state
- `SafetyContext` - Safety audits and compliance
- `CurriculumContext` - Learning resources

**Legacy Compatibility**: The `InventoryContext` wraps React Query hooks and re-exports them with a legacy API surface to avoid breaking existing UI components. New components should prefer direct React Query hooks.

---

## Folder Structure & Boundaries

```
src/
├── components/          # React UI components
│   ├── learning/        # Learning Centre components
│   └── ...
├── context/             # React Context providers (UI state only)
├── domain/              # Pure business logic (no React, no Supabase)
│   └── safety/
│       ├── hazardTaxonomy.js
│       ├── compatibilityRules.js
│       ├── evaluateLocation.js
│       ├── explainConflict.js
│       └── __tests__/
├── hooks/
│   └── queries/         # React Query hooks (server state)
├── lib/
│   ├── repositories/    # Supabase data access layer
│   ├── realtime/        # Realtime subscription helpers
│   └── supabase.js      # Supabase client initialization
├── pages/               # Top-level page components
└── data/                # Static reference data (GHS pictograms, etc.)
```

### Key Boundaries

1. **Domain Logic** (`src/domain/`):
   - **Pure JavaScript** - No React, no Supabase imports
   - **Testable** - All logic is unit-testable in isolation
   - **Reusable** - Can be used in UI, server, CLI, anywhere
   - Example: `evaluateLocation(items, proposedItem)`

2. **Repositories** (`src/lib/repositories/`):
   - **Data Access Layer** - All Supabase queries go here
   - **No React** - Pure async functions returning promises
   - **Single Responsibility** - One repo per table/entity
   - Example: `itemsRepo.getAll()`, `logsRepo.logActivity()`

3. **React Query Hooks** (`src/hooks/queries/`):
   - **Server State Owner** - Wraps repositories with React Query
   - **Cache Management** - Defines query keys and invalidation
   - **React-only** - Uses hooks, not importable by domain logic
   - Example: `useItemsQuery()`, `useInventoryMutations()`

4. **Context** (`src/context/`):
   - **UI State Only** - Filters, selections, modal state
   - **React-only** - Uses hooks, provides context
   - **Composition** - Can use React Query hooks internally
   - Example: `InventoryContext` uses `useItemsQuery()` + adds filters

---

## Domain Safety Module

**Location**: `src/domain/safety/`

This module contains all chemical compatibility and safety logic. It's designed to be **framework-agnostic** and **database-agnostic**.

### Core Files

#### `hazardTaxonomy.js`

Defines canonical hazard groups and maps GHS pictogram codes to these groups:

```javascript
export const HAZARD_GROUPS = {
  FLAMMABLE: 'flammable',
  OXIDIZER: 'oxidizer',
  ACID: 'acid',
  BASE: 'base',
  // ...
};

export const GHS_TO_HAZARD_MAP = {
  'GHS02': ['flammable'],
  'GHS03': ['oxidizer'],
  // ...
};
```

#### `compatibilityRules.js`

Defines which hazard groups are incompatible with each other:

```javascript
export const COMPATIBILITY_MATRIX = {
  flammable: ['oxidizer'],
  oxidizer: ['flammable', 'organic_peroxide'],
  acid: ['base', 'cyanide'],
  // ...
};
```

#### `evaluateLocation.js`

Core engine for checking conflicts:

```javascript
// Check if a set of items can coexist
const result = evaluateLocation(items, proposedItem);
// => { isValid: boolean, conflicts: [...] }

// Quick check for drag-and-drop
const isOk = isCompatibleSet(['flammable'], ['oxidizer']);
// => false
```

#### `explainConflict.js`

Generates human-readable messages for conflicts:

```javascript
const message = explainConflict(conflict);
// => "Flammables and Oxidizers must be separated..."
```

### Usage in UI

The `StorageGame` component imports and uses this module:

```javascript
import { evaluateLocation, explainConflict } from '../../domain/safety/evaluateLocation';

// On drag-and-drop
const result = evaluateLocation(existingItems, draggedItem);
if (!result.isValid) {
  const message = explainConflict(result.conflicts[0]);
  showToast(message);
}
```

### Testing

All domain logic has unit tests in `src/domain/safety/__tests__/compatibility.test.js`. Run with:

```bash
npm test src/domain/safety
```

---

## Data Flow

### Read Flow (Fetching Data)

```
User Action
  ↓
Component calls useItemsQuery()
  ↓
React Query checks cache
  ↓ (if stale)
itemsRepo.getAll()
  ↓
Supabase query
  ↓
Data returned & cached
  ↓
Component re-renders
```

### Write Flow (Mutations)

```
User Action (e.g., add item)
  ↓
Component calls addItem() from useInventoryMutations()
  ↓
itemsRepo.create(item)
  ↓
Supabase INSERT
  ↓
Success → Invalidate cache
  ↓
React Query refetches
  ↓
UI updates automatically
```

### Principles

1. **Single Source of Truth**: React Query cache is the source of truth for server state
2. **Optimistic Updates**: Mutations can update cache immediately for instant UI feedback
3. **Automatic Refetching**: Queries refetch on window focus, network reconnect, etc.
4. **No Direct Supabase in UI**: Components use hooks, not `supabase.from(...)` directly

---

## Realtime Updates

**Location**: `src/lib/realtime/subscribeToLocation.js`

We use **narrow realtime subscriptions** to avoid flooding the client with unnecessary updates.

### Pattern: Subscribe to Specific Locations

```javascript
import { subscribeToLocation } from '../lib/realtime/subscribeToLocation';

// In a component that displays items for a specific location
useEffect(() => {
  const subscription = subscribeToLocation(locationId, (payload) => {
    // Invalidate React Query cache for this location
    queryClient.invalidateQueries(['items']);
  });

  return () => subscription.unsubscribe();
}, [locationId]);
```

### Why Narrow Subscriptions?

- **Performance**: Only receive updates for relevant data
- **Scalability**: Server doesn't broadcast every change to every client
- **Security**: RLS policies still apply to realtime events

### Interaction with React Query

When a realtime event arrives, we **invalidate** the relevant React Query cache. This triggers a fresh fetch, ensuring:

- Data is always consistent with the server
- No manual merging of realtime payloads with cached data
- Simpler code

---

## Authentication & Authorization

**Location**: `src/context/AuthContext.jsx`

### Auth Flow

1. User signs in via Supabase Auth
2. `AuthContext` listens to `onAuthStateChange`
3. On sign-in, fetches user profile from `profiles` table
4. Profile includes `role` (`admin`, `lab_tech`, `viewer`)
5. Role is used for UI checks and enforced by RLS on server

### RLS Policies

**Location**: `supabase/migrations/02_rls_policies.sql`

Example policy for `inventory` table:

```sql
-- Read: Any authenticated user
CREATE POLICY "inventory_select" ON inventory
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Write: Only admin/lab_tech
CREATE POLICY "inventory_insert" ON inventory
  FOR INSERT WITH CHECK (is_admin_or_tech());
```

### Role Checks in UI

```javascript
const { user, userRole } = useAuth();

if (userRole === 'admin') {
  // Show admin-only features
}
```

**Important**: UI role checks are for UX only. Real authorization is enforced by RLS on Supabase.

---

## Summary

- **Server State**: Owned by React Query hooks in `src/hooks/queries/`
- **UI State**: Owned by React Context in `src/context/`
- **Business Logic**: Pure functions in `src/domain/`
- **Data Access**: Repositories in `src/lib/repositories/`
- **Realtime**: Narrow subscriptions via `src/lib/realtime/`
- **Auth**: Supabase Auth + RLS enforced on server

This architecture ensures:

- **Testability**: Domain logic is isolated and testable
- **Maintainability**: Clear boundaries and single responsibility
- **Scalability**: Efficient data fetching and caching
- **Security**: RLS enforced on server, not just UI
