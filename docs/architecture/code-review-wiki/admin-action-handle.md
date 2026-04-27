# admin-action-handle

## Overview

Directory-based community: supabase/functions

- **Size**: 32 nodes
- **Cohesion**: 0.1772
- **Dominant Language**: typescript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| jsonResponse | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 10-15 |
| errorResponse | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 17-21 |
| safeSerializeError | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 23-32 |
| normalizeRole | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 38-43 |
| normalizeRoles | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 45-53 |
| legacyProfileRole | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 55-61 |
| generateTemporaryPassword | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 63-67 |
| isLocalSupabaseUrl | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 69-71 |
| buildProbeFailure | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 73-82 |
| resolveActorContext | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 84-121 |
| handleRunHealthCheck | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 292-453 |
| r | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 441-441 |
| handleLogAuditEvent | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 455-466 |
| logAudit | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 470-485 |
| getAuthUsersById | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 487-504 |
| getExistingUserByEmail | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 506-510 |
| syncUserAuthorizationState | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 512-593 |
| handleListUsers | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 595-637 |
| handleCreateUser | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 639-712 |
| handleUpdateUserProfile | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 714-763 |
| handleSetUserRoles | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 765-835 |
| handleSetUserStatus | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 837-895 |
| handleResetUserPassword | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 897-958 |
| logError | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 960-976 |
| handleSyntheticProbe | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 978-1146 |
| s | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 1118-1118 |
| handleGetSystemErrors | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 1148-1169 |
| handleRunIntegrityCheck | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts | 1172-1244 |
| safeSerializeError | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\health-storage-probe\index.ts | 9-22 |
| jsonResponse | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\health-storage-probe\index.ts | 24-29 |
| nowMs | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\health-storage-probe\index.ts | 31-31 |
| normalizeRole | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\health-storage-probe\index.ts | 33-35 |

## Execution Flows

- **resolveActorContext** (criticality: 0.62, depth: 2)
- **handleCreateUser** (criticality: 0.62, depth: 2)
- **handleUpdateUserProfile** (criticality: 0.62, depth: 2)
- **handleSetUserRoles** (criticality: 0.62, depth: 2)
- **handleSetUserStatus** (criticality: 0.62, depth: 2)
- **handleResetUserPassword** (criticality: 0.62, depth: 2)
- **handleRunHealthCheck** (criticality: 0.61, depth: 1)
- **handleListUsers** (criticality: 0.61, depth: 1)
- **handleSyntheticProbe** (criticality: 0.61, depth: 1)
- **handleGetSystemErrors** (criticality: 0.61, depth: 1)
- *... and 4 more flows.*

## Dependencies

### Outgoing

- `from` (36 edge(s))
- `String` (22 edge(s))
- `select` (18 edge(s))
- `eq` (17 edge(s))
- `includes` (17 edge(s))
- `now` (17 edge(s))
- `trim` (14 edge(s))
- `get` (10 edge(s))
- `push` (10 edge(s))
- `map` (10 edge(s))
- `round` (8 edge(s))
- `toLowerCase` (7 edge(s))
- `Boolean` (7 edge(s))
- `insert` (7 edge(s))
- `single` (6 edge(s))

### Incoming

- `C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\admin-action\index.ts` (29 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\supabase\functions\health-storage-probe\index.ts` (4 edge(s))
