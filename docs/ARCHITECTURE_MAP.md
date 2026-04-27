# Architecture Map - Ambar

Graph-backed architecture docs are maintained in [architecture/APP_ARCHITECTURE_GRAPH.md](architecture/APP_ARCHITECTURE_GRAPH.md) and [../codex.md](../codex.md). Use those for the current GitNexus/code-review-graph/CodeGraph map.

## High-Level Topology

```mermaid
graph TD
    User[User / Client] --> P[Vite / React SPA]
    
    subgraph Frontend [Presentation Layer]
        P --> Auth[Auth Context]
        P --> Data[React Query Hooks]
        P --> 3D[R3F / Three.js View]
    end

    subgraph Logic [Domain Layer]
        Data --> Repo[Repository Layer]
        Repo --> Safety[Safety Engine (JS)]
    end

    subgraph Backend [Supabase PaaS]
        Repo -- SDK --> API[PostgREST API]
        API --> RLS[Row Level Security]
        RLS --> Tables[(Postgres DB)]
        RLS --> RPC[Stored Procedures]
    end
```

## Key Modules & Responsibilities

| Module | Purpose | Tech Stack |
| :--- | :--- | :--- |
| **Web Client** | User Interface, 3D Visualization | React, Vite, Tailwind, NextUI |
| **Repositories** | Data Abstraction, API Calls | Supabase JS SDK |
| **Safety Engine** | Chemical Compatibility Logic | Pure JS (No ext dependencies) |
| **Data Layer** | Persistence, Auth, Realtime | PostgreSQL, Supabase |

## Top 10 Entry Points

*For an agent looking to understand where to start:*

1. **`src/App.jsx`**: Main route definitions and layout structure.
2. **`src/lib/supabase.js`**: The singleton Supabase client configuration.
3. **`src/lib/repositories/`**: The entire data access surface. Read these to understand what data is available.
4. **`src/domain/safety/compatibility.js`**: The core logic for chemical safety rules.
5. **`src/components/inventory/InventoryTable.jsx`**: The main data grid component (complex UI example).
6. **`src/context/AuthContext.jsx`**: User session and role management.
7. **`supabase/migrations/`**: The source of truth for DB Schema and RLS policies.
8. **`package.json`**: Dependencies and Scripts (bootstrap, verify).
9. **`src/hooks/queries/`**: Reusable data fetching hooks.
10. **`scripts/`**: Automation tools for setup and verification.
