# lib-container

## Overview

Directory-based community: tests/lib

- **Size**: 4 nodes
- **Cohesion**: 0.0366
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| describe:container read model@L39 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\lib\containerReadModel.test.js | 39-112 |
| it:normalizes container rows into lot-compatible records with both ids@L40 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\lib\containerReadModel.test.js | 40-50 |
| it:filters active view by quantity and container state@L52 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\lib\containerReadModel.test.js | 52-68 |
| it:builds item summaries from active containers only@L70 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\lib\containerReadModel.test.js | 70-111 |

## Execution Flows

No execution flows pass through this community.

## Dependencies

### Outgoing

- `expect` (15 edge(s))
- `toBe` (14 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::normalizeContainerReadModel` (7 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::buildItemInventorySummary` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::filterContainersForView` (1 edge(s))
- `toHaveLength` (1 edge(s))

### Incoming

- `expect` (15 edge(s))
- `toBe` (14 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::normalizeContainerReadModel` (7 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\lib\containerReadModel.test.js` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::buildItemInventorySummary` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\lib\inventory\containerReadModel.js::filterContainersForView` (1 edge(s))
- `toHaveLength` (1 edge(s))
