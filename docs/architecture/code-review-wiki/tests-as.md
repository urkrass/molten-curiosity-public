# tests-as

## Overview

Directory-based community: tests

- **Size**: 97 nodes
- **Cohesion**: 0.1125
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| describe:classifyAdminActionFailure@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\adminActionClient.test.js | 4-55 |
| it:maps a 503 edge response to runtime_unavailable@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\adminActionClient.test.js | 5-19 |
| it:maps a 403 edge response to forbidden@L21 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\adminActionClient.test.js | 21-38 |
| it:maps a 401 edge response to session_invalid@L40 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\adminActionClient.test.js | 40-54 |
| describe:deriveMaterialsBoards@L4 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\materialsChain.test.js | 4-109 |
| it:groups lots, stock containers, and waste containers into operational custody boards@L5 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\materialsChain.test.js | 5-108 |
| createLineModel | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 7-24 |
| createBaseProps | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 26-207 |
| describe:receiving wizard UI@L209 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 209-929 |
| it:renders the vendor screen as one focused question@L210 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 210-224 |
| it:keeps the optional vendor note off the main setup path and exposes it from review@L226 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 226-259 |
| it:renders one item question at a time without the old item workspace chrome@L261 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 261-292 |
| it:keeps next disabled until the current item question is answered@L294 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 294-316 |
| it:keeps temporary item category hidden until the operator chooses that path@L318 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 318-349 |
| it:shows category only inside the temporary item path@L351 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 351-382 |
| it:infers beaker as glassware when creating a temporary item@L384 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 384-428 |
| it:does not show SDS as the needed step for equipment@L430 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 430-467 |
| it:does not auto-jump away from the SDS prompt after the SDS value becomes valid@L469 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 469-503 |
| it:does not auto-jump away from the storage prompt after a location is selected@L505 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 505-540 |
| it:does not use Enter inside the SDS field as a hidden Next action@L542 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 542-578 |
| it:does not use Enter inside a number field as a hidden Next action@L580 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 580-616 |
| it:does not use Enter inside received count as a hidden Next action when package contents are complete@L618 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 618-657 |
| it:still lets Enter advance when focus is not inside a text-entry field@L659 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 659-692 |
| it:shows common unit chips before the free-text fallback@L694 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 694-707 |
| it:shows suggested locations and location search instead of a large dropdown@L709 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 709-745 |
| it:shows label review only on the dedicated labels prompt@L747 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 747-785 |
| it:offers a dedicated item-added checkpoint after a successful save@L787 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 787-826 |
| it:renders review and finalize as separate screens@L828 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 828-902 |
| it:keeps the active bay shell generic and centered on the current shipment@L904 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingComponents.test.jsx | 904-928 |
| describe:receivingPresentation helpers@L14 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 14-250 |
| it:builds shipment cards with support lines and progress metadata@L15 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 15-33 |
| it:filters inbox shipments by workflow lane@L35 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 35-40 |
| it:builds operator phases with active status@L42 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 42-61 |
| it:builds risk markers from line and shipment validation issues@L63 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 63-91 |
| it:maps unit issues to row indices for inline highlighting@L93 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 93-107 |
| it:builds a review step scene state from shipment summary@L109 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 109-153 |
| it:builds units step actions with step-specific enable rules@L155 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 155-195 |
| it:formats shipment support lines without mojibake separators@L197 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 197-200 |
| it:builds shipment roster cards with operator-facing status summaries@L202 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingPresentation.test.js | 202-249 |
| makeQuery | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 3-28 |
| delete | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 4-7 |
| insert | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 8-11 |
| update | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 12-15 |
| select | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 16-19 |
| eq | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 20-23 |
| result | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 24-24 |
| then | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 25-27 |
| loadReceivingRepo | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 30-44 |
| describe:receivingRepo@L46 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 46-188 |
| beforeEach@L47 | Test | C:\Users\Legion\Documents\GitHub\molten-curiosity\tests\receivingRepo.test.js | 47-50 |

*... and 47 more members.*

## Execution Flows

No execution flows pass through this community.

## Dependencies

### Outgoing

- `expect` (311 edge(s))
- `from` (112 edge(s))
- `toBe` (85 edge(s))
- `eq` (68 edge(s))
- `select` (66 edge(s))
- `toBeInTheDocument` (51 edge(s))
- `toBeNull` (51 edge(s))
- `fn` (47 edge(s))
- `toEqual` (37 edge(s))
- `delete` (35 edge(s))
- `insert` (33 edge(s))
- `single` (29 edge(s))
- `getByTestId` (23 edge(s))
- `toHaveLength` (23 edge(s))
- `render` (20 edge(s))

### Incoming

- `expect` (311 edge(s))
- `from` (108 edge(s))
- `toBe` (85 edge(s))
- `eq` (67 edge(s))
- `select` (66 edge(s))
- `toBeInTheDocument` (51 edge(s))
- `toBeNull` (51 edge(s))
- `toEqual` (37 edge(s))
- `delete` (34 edge(s))
- `insert` (32 edge(s))
- `single` (29 edge(s))
- `getByTestId` (23 edge(s))
- `toHaveLength` (23 edge(s))
- `render` (20 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\receiving\ReceivingStepPanels.jsx::ReceivingStepPanels` (20 edge(s))
