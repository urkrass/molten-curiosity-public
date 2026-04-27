# utils-obb

## Overview

Directory-based community: src/utils

- **Size**: 26 nodes
- **Cohesion**: 0.1532
- **Dominant Language**: javascript

## Members

| Name | Kind | File | Lines |
|------|------|------|-------|
| getObb | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 16-32 |
| projectionRadius | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 34-38 |
| rectanglesOverlap | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 40-55 |
| getTileObb | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 57-66 |
| getOccupiedCells | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 71-90 |
| checkCollision | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 95-106 |
| wouldCollide | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 111-118 |
| item | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 112-117 |
| isOnFloorTiles | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 123-134 |
| cell | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js | 133-133 |
| sanitizeValue | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js | 3-6 |
| downloadCsv | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js | 8-22 |
| drawTable | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js | 24-75 |
| drawHeader | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js | 34-44 |
| downloadPdf | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js | 77-106 |
| normalizeUnit | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\formatQuantity.js | 13-16 |
| roundTo | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\formatQuantity.js | 18-21 |
| formatQuantity | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\formatQuantity.js | 23-36 |
| toBase64Svg | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 4-7 |
| buildBarcodeDataUrl | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 9-20 |
| buildQrDataUrl | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 22-29 |
| escapeHtml | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 31-39 |
| buildLabelHtml | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 41-126 |
| openLabelPrintWindow | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js | 128-269 |
| convertUnit | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\unitConversion.js | 34-56 |
| areUnitsCompatible | Function | C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\unitConversion.js | 61-66 |

## Execution Flows

- **App** (criticality: 0.77, depth: 8)
- **lot** (criticality: 0.59, depth: 2)
- **handleCommitShipment** (criticality: 0.59, depth: 5)
- **downloadEvidencePack** (criticality: 0.58, depth: 3)
- **handleExpiringCsv** (criticality: 0.56, depth: 2)
- **handleLowStockCsv** (criticality: 0.56, depth: 2)
- **handleHighHazardCsv** (criticality: 0.56, depth: 2)
- **handleExpiringPdf** (criticality: 0.56, depth: 3)
- **handleLowStockPdf** (criticality: 0.56, depth: 3)
- **handleConflictsCsv** (criticality: 0.53, depth: 2)
- *... and 18 more flows.*

## Dependencies

### Outgoing

- `map` (9 edge(s))
- `String` (6 edge(s))
- `join` (5 edge(s))
- `forEach` (5 edge(s))
- `toLowerCase` (5 edge(s))
- `trim` (5 edge(s))
- `setFont` (4 edge(s))
- `text` (4 edge(s))
- `setFontSize` (3 edge(s))
- `has` (2 edge(s))
- `floor` (2 edge(s))
- `ceil` (2 edge(s))
- `abs` (2 edge(s))
- `replace` (2 edge(s))
- `reduce` (2 edge(s))

### Incoming

- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\collisionDetection.js` (10 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\labelPrinting.js` (6 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\exporters.js` (5 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\ModuleDetailView.jsx::ModuleDetailView` (5 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\Analytics.jsx::Analytics` (4 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\lab-editor\LabEditorScene.jsx::handleKeyPress` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\lab-editor\LabEditorScene.jsx::handleHover` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\lab-editor\LabEditorScene.jsx::handleDragMove` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\Analytics.jsx::handleLowStockCsv` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\Analytics.jsx::handleLowStockPdf` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\ExperimentBuilder.jsx::ExperimentBuilder` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\utils\formatQuantity.js` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\LotLabelModal.jsx::handlePrint` (3 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\lab-editor\LabEditorScene.jsx::handlePlace` (2 edge(s))
- `C:\Users\Legion\Documents\GitHub\molten-curiosity\src\components\Analytics.jsx::handleExpiringCsv` (2 edge(s))
