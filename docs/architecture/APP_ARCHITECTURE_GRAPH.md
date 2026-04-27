# App Architecture Graph

Generated and curated on 2026-04-25 from GitNexus, code-review-graph, and CodeGraph.

## How To Read This

Use this file as the stable architecture overview. Use the generated graph artifacts when you need detail:

- Interactive graph: [graphs/code-review-graph/graph.html](graphs/code-review-graph/graph.html)
- GraphML: [graphs/code-review-graph/graph.graphml](graphs/code-review-graph/graph.graphml)
- Generated wiki: [code-review-wiki/index.md](code-review-wiki/index.md)
- Obsidian vault: [../../obsidian-vault/Home.md](../../obsidian-vault/Home.md)

## Layer Map

```mermaid
flowchart TB
    subgraph Shell["Application shell"]
        App["src/App.jsx"]
        Sidebar["src/components/Sidebar.jsx"]
        Providers["AuthProvider, InventoryProvider, WasteProvider, SafetyProvider, TrainingProvider"]
    end

    subgraph Screens["Primary screens"]
        Home["BentoHome"]
        Inventory["InventoryShell / MaterialsChainBoard"]
        Receiving["Receiving / ReceivingPanel"]
        Waste["WasteDashboard / WasteAreasView / ScanStation"]
        Safety["SafetyDashboard / EmergencyHub"]
        Learning["Curriculum, Training, LearningCentre"]
        Admin["AdminConsole / health / integrity"]
    end

    subgraph State["State coordination"]
        Context["src/context"]
        Query["src/hooks/queries"]
    end

    subgraph Rules["Rules and workflow models"]
        SafetyDomain["src/domain/safety"]
        OperationsDomain["src/domain/operations"]
        ReceivingModel["src/lib/receiving"]
        WasteModel["src/lib/waste"]
    end

    subgraph Data["Data boundary"]
        Repos["src/lib/repositories"]
        SupabaseClient["src/lib/supabase.js"]
        Migrations["supabase/migrations"]
    end

    App --> Providers
    App --> Sidebar
    App --> Screens
    Screens --> Context
    Screens --> Query
    Screens --> Rules
    Context --> Query
    Query --> Repos
    Rules --> Repos
    Repos --> SupabaseClient
    SupabaseClient --> Migrations
```

## Feature Ownership

| Area | Entry points | Supporting model | Data boundary |
| --- | --- | --- | --- |
| Inventory catalog | `src/components/InventoryShell.jsx`, `src/components/InventoryList.jsx`, `src/components/ItemDetailView.jsx` | `src/context/InventoryContext.jsx`, `src/context/InventoryViewContext.jsx` | `itemsRepo`, `locationsRepo`, `lotsRepo`, `containersRepo` |
| Materials custody | `src/components/materials/MaterialsChainBoard.jsx` | Custody status normalization in the component today | `materialsRepo` |
| Receiving | `src/components/Receiving.jsx`, `src/components/receiving/ReceivingPanel.jsx` | `src/lib/receiving/receivingWorkflowMachine.js`, `receivingWorkspaceModel.js`, `shipmentWorkbook.js` | `receivingRepo`, `materialsRepo` |
| Waste | `src/components/WasteDashboard.jsx`, `src/components/waste/WasteAreasView.jsx`, `src/components/ScanStation.jsx` | `src/context/WasteContext.jsx`, `src/lib/waste/*` | waste-related calls through context and repositories |
| Safety | `src/components/SafetyDashboard.jsx`, `src/components/EmergencyHub.jsx` | `src/domain/safety/*` | SDS, incidents, emergency, and inventory repositories |
| Learning and training | `src/components/CurriculumDashboard.jsx`, `TrainingCenter.jsx`, `LearningCentre.jsx` | `CurriculumContext`, `TrainingContext` | practical science and training data hooks |
| Admin and integrity | `src/components/admin/AdminConsole.jsx`, health and integrity screens | `src/lib/health`, `src/lib/integrity` | admin audit, synthetic, integrity repositories |

## Graph Findings

### code-review-graph communities

The generated wiki reports 19 communities. The dominant communities are:

| Community | Size | Meaning |
| --- | ---: | --- |
| `components-handle` | 744 | The UI component layer is the largest and carries many event handlers. |
| `repositories-normalize` | 337 | Repository normalization and Supabase boundary code. |
| `context-normalize` | 160 | Context providers and session/state normalization. |
| `tests-as` | 97 | Test harness and behavior assertions. |
| `scripts-step` | 81 | Local setup, verification, and automation scripts. |
| `queries-use` | 77 | React Query hooks for server state. |

### GitNexus process signals

| Flow | Review implication |
| --- | --- |
| `ReceivingPanel -> NormalizeRole` | Receiving changes often cross the auth boundary. Test role behavior. |
| `WasteAreasView -> NormalizeRole` | Waste area management has role-sensitive UI and actions. |
| `MaterialsChainBoard -> NormalizeRole` | Custody views depend on role-specific access. |
| `HandleAddEntry -> IsCompletionValid` | Waste entry actions can affect training workflow state. |
| `HandleDispose -> IsCompletionValid` | Disposal workflow can cross into training validation. |

### CodeGraph result

CodeGraph installed and runs, but `codegraph src --csv docs/architecture/graphs/codegraph-src.csv` produced only a header row. Treat CodeGraph as available but not currently useful for the React/JSX dependency map. Use code-review-graph GraphML/Obsidian export for actual graph navigation.

## Architectural Guidance

1. Put data access in `src/lib/repositories`.
2. Put server-state orchestration in `src/hooks/queries`.
3. Put reusable business rules in `src/domain`, `src/lib/receiving`, or `src/lib/waste`.
4. Keep `src/components` focused on user workflows and rendering.
5. Treat `src/App.jsx` as routing/provider composition, not feature logic.
6. Before changing receiving, waste, materials custody, or auth-sensitive screens, check GitNexus context for the target symbol and the matching code-review-graph community page.

## Maintenance Commands

Run these after meaningful code changes:

```powershell
npx gitnexus analyze --skip-agents-md
.\.venv\Scripts\code-review-graph.exe update --repo .
.\.venv\Scripts\code-review-graph.exe wiki --repo . --force
.\.venv\Scripts\code-review-graph.exe visualize --repo . --mode community --format html
.\.venv\Scripts\code-review-graph.exe visualize --repo . --mode community --format graphml
.\.venv\Scripts\code-review-graph.exe visualize --repo . --mode community --format obsidian
```

Then copy refreshed artifacts:

```powershell
Copy-Item -Path .code-review-graph\wiki\* -Destination docs\architecture\code-review-wiki -Force
Copy-Item -LiteralPath .code-review-graph\graph.html -Destination docs\architecture\graphs\code-review-graph\graph.html -Force
Copy-Item -LiteralPath .code-review-graph\graph.graphml -Destination docs\architecture\graphs\code-review-graph\graph.graphml -Force
Copy-Item -Path .code-review-graph\obsidian\* -Destination obsidian-vault\code-review-graph -Recurse -Force
```

