# data-it:should

## Overview

Directory-based community: src/data

- **Size**: 14 nodes
- **Cohesion**: 0.1940
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| describe:Compatibility Rules@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js | 4-34 |
| it:should identify incompatible items correctly@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js | 5-13 |
| it:should not flag compatible items@L15 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js | 15-20 |
| it:should handle empty inputs@L22 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js | 22-25 |
| it:should verify matrix integrity@L27 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js | 27-33 |
| getIncompatibleTypes | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\compatibilityRules.js | 11-13 |
| checkCompatibility | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\compatibilityRules.js | 15-33 |
| itemId | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\compatibilityRules.js | 19-30 |
| locId | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\compatibilityRules.js | 22-29 |
| tag | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js | 210-210 |
| setStock | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js | 247-253 |
| i | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js | 293-293 |
| l | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js | 250-250 |
| findId | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js | 292-295 |

## Execution Flows

- **App** (criticality: 0.77, depth: 8)
- **buildLocationState** (criticality: 0.56, depth: 1)

## Dependencies

### Outgoing

- `expect` (8 edge(s))
- `toEqual` (3 edge(s))
- `toContain` (3 edge(s))
- `find` (3 edge(s))
- `toHaveLength` (2 edge(s))
- `forEach` (2 edge(s))
- `includes` (2 edge(s))
- `push` (1 edge(s))

### Incoming

- `expect` (8 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\initialData.js` (6 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\compatibilityRules.js` (4 edge(s))
- `toEqual` (3 edge(s))
- `toContain` (3 edge(s))
- `toHaveLength` (2 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\data\__tests__\compatibilityRules.test.js` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\hooks\queries\useLocationStateQuery.js::buildLocationState` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\LearningCentre.jsx::l` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\LearningCentre.jsx::LearningCentre` (1 edge(s))
