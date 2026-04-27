# Agent Runbook: Molten Curiosity (Ambar)

> **Role:** You are acting as a Senior Engineer / Architect on the Ambar project.
> **Mission:** Enhance the Lab Inventory & Safety system without breaking its invariants.

---

## 1. System Identity

**What is this?**
Ambar is a **Chemical Inventory & Safety Management System** for educational labs.
It is NOT just a CRUD app. It enforces:

- **Chemical Compatibility:** You can't put Oxidizers with Flammables.
- **Role-Based Access (RLS):** Students read-only, Teachers consume, Lab Techs manage, Admins govern.
- **Audit Trails:** Every dangerous action is logged.

## 2. Domain Map

Where does the logic live?

| Domain | Responsibility | Key Location |
| :--- | :--- | :--- |
| **Inventory** | Items, Lots, Quantities, Units | `src/lib/repositories/inventoryRepo.js` |
| **Safety** | SDS, Compatibility Rules, Hazards | `src/domain/safety/` |
| **Location** | Storage hierarchy (Room > Cabinet > Shelf) | `src/lib/repositories/locationsRepo.js` |
| **Consumption** | Usage/Waste tracking | `src/lib/repositories/consumptionRepo.js` |
| **Curriculum** | Lab modules, Experiments | `src/context/CurriculumContext.jsx` |

### 🚨 Critical Invariants

1. **Safety First:** Compatibility checks happen in **UI** (instant feedback) AND **Data Layer** (hard block).
2. **RLS is King:** Security is enforced by Postgres RLS Policies (`supabase/migrations/*`). Frontend hides buttons, DB blocks requests.
    - *Never* rely solely on frontend checks for security.
3. **Atomic Mutations:** distinct actions (Consume, Move, Dispose) should ideally use RPC calls for audit consistency.

## 3. Data Flow Pattern

Follow this pattern for all new features:

1. **UI Component** (`src/components/...`)
    - Collects user intent.
    - Calls a **Hook** (`src/hooks/queries/...`).
2. **React Query Hook**
    - Manages client-side state/caching.
    - Calls a **Repository** function.
3. **Repository Layer** (`src/lib/repositories/...`)
    - Translates intent to Supabase SDK calls.
    - *Example:* `supabase.rpc('consume_item', { ... })`
4. **Database (Supabase)**
    - **Tables:** Store state.
    - **RLS:** Checks permissions (`auth.uid()`).
    - **Triggers/RPC:** Enforce consistency & logging.

## 4. Danger Zones ⚠️

- **`node_modules`**: Never attempt to edit.
- **Direct `fetch` calls**: Use the `supabase` client from `src/lib/supabase.js`.
- **Bypassing Repos**: Do not write raw Supabase queries in UI components. Keep them in `src/lib/repositories`.
- **Mock Data**: We are removing mock data. Avoid introducing new `mockData.js` files. Use Supabase seeding.

## 5. Development Workflow

- **Add Feature:** `Planned` -> `Repo Method` -> `Hook` -> `UI`.
- **Verify:** Run `npm run verify` before finishing.
- **Bootstrap:** If stuck/broken, run `npm run bootstrap` to reset enviroment.
