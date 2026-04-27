# Molten Curiosity Architecture Map

This is the working architecture entry point for Codex and for humans reviewing the app. It is built from three local graph tools:

- GitNexus: symbol, process, and community graph.
- code-review-graph: persistent review graph, wiki, GraphML, HTML, and Obsidian export.
- CodeGraph: lightweight dependency graph CLI. In this repo it installs and runs, but its CSV export is effectively empty for the current React/JavaScript tree.

Project-local Codex graph access is exposed through `mcp/graph-context-mcp/server.mjs`. Agents should use that read-only MCP adapter before broad file reads; it reads `.code-review-graph/graph.db` in SQLite read-only mode and reports GitNexus/code-review-graph/CodeGraph artifact status without regenerating graph data.

## Current Graph State

| Tool | Status | Output |
| --- | --- | --- |
| GitNexus | Indexed at commit `e3b99c0`; status is up to date. | Local `.gitnexus/` knowledge graph. |
| code-review-graph | `2001` nodes, `20754` edges, `290` files. | `.code-review-graph/graph.db`, plus copied docs below. |
| CodeGraph | Installed and smoke-tested. | `docs/architecture/graphs/codegraph-src.csv` has only headers for this codebase. |

## Durable Artifacts

- Architecture graph summary: [docs/architecture/APP_ARCHITECTURE_GRAPH.md](docs/architecture/APP_ARCHITECTURE_GRAPH.md)
- Interactive code-review graph: [docs/architecture/graphs/code-review-graph/graph.html](docs/architecture/graphs/code-review-graph/graph.html)
- GraphML export: [docs/architecture/graphs/code-review-graph/graph.graphml](docs/architecture/graphs/code-review-graph/graph.graphml)
- code-review-graph wiki index: [docs/architecture/code-review-wiki/index.md](docs/architecture/code-review-wiki/index.md)
- Obsidian vault home: [obsidian-vault/Home.md](obsidian-vault/Home.md)
- Obsidian architecture map: [obsidian-vault/App Architecture.md](obsidian-vault/App%20Architecture.md)

Open `obsidian-vault/` as an Obsidian vault. The `code-review-graph/` folder inside it contains the generated symbol pages, so Obsidian graph view can show code relationships as linked notes.

## Architecture In One Screen

```mermaid
flowchart TD
    App[src/App.jsx] --> Providers[Auth, Inventory, Safety, Waste, Training, Curriculum providers]
    Providers --> Routes[React Router screens]

    Routes --> Inventory[Inventory and materials custody]
    Routes --> Receiving[Receiving workflow]
    Routes --> Waste[Waste station and waste areas]
    Routes --> Safety[Safety and SDS]
    Routes --> Learning[Training, curriculum, learning]
    Routes --> Admin[Admin, health, integrity]

    Inventory --> QueryHooks[src/hooks/queries]
    Receiving --> ReceivingLogic[src/lib/receiving]
    Waste --> WasteLogic[src/lib/waste]
    Safety --> SafetyDomain[src/domain/safety]
    Learning --> Contexts[src/context]
    Admin --> Repos[src/lib/repositories]

    QueryHooks --> Repos
    Contexts --> QueryHooks
    ReceivingLogic --> Repos
    WasteLogic --> Repos
    SafetyDomain --> QueryHooks
    Repos --> Supabase[src/lib/supabase.js]
    Supabase --> Database[(Supabase Postgres, Auth, Realtime, RPC)]
```

## Primary Boundaries

| Boundary | Main files | Rule |
| --- | --- | --- |
| App shell and routing | `src/App.jsx`, `src/components/Sidebar.jsx` | Defines screen access and provider composition. |
| UI surfaces | `src/components/**` | Owns interaction, layout, and screen state presentation. Keep business rules out when possible. |
| UI/session context | `src/context/**` | Coordinates auth, filters, training state, waste state, and legacy compatibility APIs. |
| Server state hooks | `src/hooks/queries/**` | Wrap repository calls in React Query and define cache behavior. |
| Repository layer | `src/lib/repositories/**` | All Supabase table/RPC access should pass through here. |
| Pure domain logic | `src/domain/**`, selected `src/lib/*` models | No React. Prefer deterministic functions with focused tests. |
| Backend schema | `supabase/migrations/**` | Source of truth for tables, RLS, RPC, and compatibility policy persistence. |

## High-Signal Flows From GitNexus

GitNexus surfaced these as cross-community flows:

| Flow | Meaning |
| --- | --- |
| `ReceivingPanel -> NormalizeRole` | Receiving UI reaches auth role normalization through protected workflow actions. |
| `WasteAreasView -> NormalizeRole` | Waste area management is role-gated and depends on auth context. |
| `MaterialsChainBoard -> NormalizeRole` | Materials custody board depends on role-gated data access. |
| `HandleAddEntry -> IsCompletionValid` | Waste entry actions can touch training completion validation. |
| `HandleDispose -> IsCompletionValid` | Waste station disposal also crosses into training completion validation. |

These flows are useful review anchors. When changing one of these screens, check the matching context and repository contracts before treating the edit as isolated.

## Working Mental Model

The app is a React/Supabase lab operations system. `src/App.jsx` composes global providers and route-level authorization. Screens in `src/components/` collect user intent. Context providers and React Query hooks coordinate UI/session state and server state. Repositories in `src/lib/repositories/` are the Supabase boundary. Domain modules under `src/domain/` and focused workflow models under `src/lib/receiving` and `src/lib/waste` are the safest places to put rules that need tests.

The most important architectural risk is feature logic accumulating inside large screen components. The graph confirms this around `ReceivingPanel.jsx`, `WasteAreasView.jsx`, `WasteDashboard.jsx`, `Analytics.jsx`, and inventory screens. When adding behavior, prefer moving reusable decisions into `src/domain`, `src/lib/receiving`, `src/lib/waste`, or repository/query hooks instead of adding more branching to screens.
