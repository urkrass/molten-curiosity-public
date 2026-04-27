# domain-it:validates

## Overview

Directory-based community: tests/domain

- **Size**: 22 nodes
- **Cohesion**: 0.1204
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| runFor | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 6-17 |
| describe:Flammability educational physics engine@L19 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 19-100 |
| it:raises concentration faster in smaller rooms@L20 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 20-48 |
| it:ventilation decreases detector concentration@L50 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 50-78 |
| it:classifies rich mixtures above UEL@L80 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 80-83 |
| it:applies detector lag so measured value trails raw concentration@L85 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js | 85-99 |
| describe:Blessed Operations API@L11 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 11-131 |
| it:validates ReceiveSchema correctly@L13 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 13-26 |
| it:validates ConsumeSchema correctly@L28 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 28-41 |
| it:validates custody actor fields for move, disposal, and waste logging@L43 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 43-70 |
| it:validates ReceiveShipmentSchema correctly@L72 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 72-79 |
| it:can call atomic_receive_inventory RPC@L83 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 83-94 |
| it:can call atomic_receive_shipment RPC@L96 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 96-104 |
| it:can call atomic_dispose_inventory RPC@L106 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 106-116 |
| it:can call atomic_log_waste RPC@L118 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js | 118-129 |
| describe:Read Models (Data Contracts)@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 4-89 |
| it:Validates ItemReadSchema correctly@L6 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 6-16 |
| it:Validates LotReadSchema correctly@L18 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 18-41 |
| it:LotReadSchema handles null quantities gracefully@L43 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 43-51 |
| it:validates ContainerReadSchema correctly@L53 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 53-66 |
| it:validates ItemInventorySummarySchema correctly@L68 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 68-79 |
| it:Throws on invalid data shape@L81 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js | 81-87 |

## Execution Flows

No execution flows pass through this community.

## Dependencies

### Outgoing

- `expect` (33 edge(s))
- `parse` (16 edge(s))
- `toBe` (10 edge(s))
- `toBeTruthy` (10 edge(s))
- `toThrow` (5 edge(s))
- `rpc` (4 edge(s))
- `toContain` (4 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::createInitialSimulationState` (3 edge(s))
- `toBeGreaterThan` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::stepSimulation` (2 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::classifyHazardZone` (1 edge(s))
- `floor` (1 edge(s))
- `toISOString` (1 edge(s))
- `toEqual` (1 edge(s))

### Incoming

- `expect` (33 edge(s))
- `parse` (16 edge(s))
- `toBe` (10 edge(s))
- `toBeTruthy` (10 edge(s))
- `toThrow` (5 edge(s))
- `rpc` (4 edge(s))
- `toContain` (4 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::createInitialSimulationState` (3 edge(s))
- `toBeGreaterThan` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\flammabilityPhysics.test.js` (2 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::stepSimulation` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\simulation\flammabilityPhysics.js::classifyHazardZone` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\operations.test.js` (1 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\domain\readModels.test.js` (1 edge(s))
- `toISOString` (1 edge(s))
