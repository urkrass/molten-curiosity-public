# tests-it:returns

## Overview

Directory-based community: src/domain

- **Size**: 77 nodes
- **Cohesion**: 0.2471
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| callRpc | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 12-17 |
| receiveLot | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 23-47 |
| receiveShipment | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 49-57 |
| moveLot | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 62-71 |
| consumeLot | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 76-88 |
| disposeLot | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 93-104 |
| logWaste | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js | 109-121 |
| describe:cabinetSummary@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 4-118 |
| describe:getCabinetSummary@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 5-64 |
| it:returns empty array for empty cabinet@L6 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 6-9 |
| it:returns empty array for null/undefined input@L11 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 11-14 |
| it:extracts hazards from single item@L16 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 16-23 |
| it:extracts unique hazards from multiple items@L25 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 25-33 |
| it:handles items with multiple hazard groups@L35 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 35-43 |
| it:deduplicates hazards across multiple items@L45 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 45-55 |
| it:returns sorted hazard array@L57 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 57-63 |
| describe:getCabinetProfile@L66 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 66-98 |
| it:returns correct profile for empty cabinet@L67 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 67-74 |
| it:returns correct profile for populated cabinet@L76 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 76-85 |
| it:returns correct profile for mixed hazards@L87 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 87-97 |
| describe:HAZARD_DISPLAY@L100 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 100-117 |
| it:has display config for all common hazards@L101 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 101-108 |
| it:each hazard has required properties@L110 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 110-116 |
| config | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js | 111-115 |
| describe:Safety Domain Logic@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 5-76 |
| describe:normalizeHazards@L7 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 7-25 |
| it:maps GHS02 to Flammable@L8 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 8-12 |
| it:maps GHS03 to Oxidizer@L14 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 14-18 |
| it:supports legacy hazardTags@L20 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 20-24 |
| describe:evaluateLocation@L27 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 27-62 |
| it:detects Flammable and Oxidizer conflict@L28 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 28-39 |
| it:detects Acid and Base conflict@L41 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 41-51 |
| it:returns valid for safe combinations@L53 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 53-61 |
| describe:isCompatibleSet@L64 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 64-75 |
| it:returns false for mismatched sets@L65 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 65-67 |
| it:returns true for safe sets@L69 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\compatibility.test.js | 69-74 |
| describe:conflictDetails@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 4-146 |
| describe:getConflictDetails@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 5-94 |
| it:returns detailed info for acid+base conflict@L6 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 6-22 |
| it:returns detailed info for flammable+oxidizer conflict@L24 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 24-36 |
| it:returns detailed info for toxic+acid conflict (cyanide)@L38 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 38-50 |
| item | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 49-49 |
| it:handles reversed hazard order (base+acid)@L52 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 52-63 |
| it:returns generic fallback for unmapped conflicts@L65 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 65-78 |
| it:uses translation function when provided@L80 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 80-93 |
| mockT | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 140-140 |
| describe:getConflictRuleId@L96 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 96-115 |
| it:returns consistent ID regardless of order@L97 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 97-102 |
| it:returns alphabetically sorted pair@L104 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 104-108 |
| it:handles same hazard twice@L110 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js | 110-114 |

*... and 27 more members.*

## Execution Flows

- **App** (criticality: 0.77, depth: 8)
- **item** (criticality: 0.43, depth: 1)

## Dependencies

### Outgoing

- `expect` (70 edge(s))
- `toBe` (24 edge(s))
- `toContain` (18 edge(s))
- `forEach` (9 edge(s))
- `t` (9 edge(s))
- `toEqual` (8 edge(s))
- `parse` (6 edge(s))
- `toBeDefined` (6 edge(s))
- `toLowerCase` (5 edge(s))
- `toBeTruthy` (4 edge(s))
- `includes` (4 edge(s))
- `add` (4 edge(s))
- `isArray` (4 edge(s))
- `Number` (4 edge(s))
- `toHaveProperty` (3 edge(s))

### Incoming

- `expect` (67 edge(s))
- `toBe` (24 edge(s))
- `toContain` (18 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\evaluateLocation.js` (9 edge(s))
- `toEqual` (8 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\operations\index.js` (7 edge(s))
- `toBeDefined` (6 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\schemas\readModels.js` (6 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\conflictDetails.test.js` (4 edge(s))
- `toBeTruthy` (4 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\cabinetSummary.js` (4 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\conflictDetails.js` (4 edge(s))
- `toBeInstanceOf` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\learning\StorageGame.jsx::buildPairConflicts` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\domain\safety\__tests__\cabinetSummary.test.js` (2 edge(s))
