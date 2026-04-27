import {
    deriveLineKind,
    lineDisplayName,
    lineRequiresTrackedPieces,
    validateShipmentDraft
} from './shipmentWorkbook';
import {
    RECEIVING_OPERATOR_PHASE_META,
    RECEIVING_OPERATOR_PHASE_ORDER,
    getVisiblePhaseForStep
} from './receivingWorkflowMachine';

export const RECEIVING_STEP_ORDER = ['arrival', 'lines', 'verify', 'units', 'review'];
export const RECEIVING_OPERATOR_PHASES = RECEIVING_OPERATOR_PHASE_ORDER;

export const RECEIVING_STEP_META = {
    arrival: {
        title: 'Arrival',
        stationLabel: 'Dock manifest',
        description: 'Capture the shipment header before any stock is received.'
    },
    lines: {
        title: 'Add items',
        stationLabel: 'Cargo manifest',
        description: 'Add shipment items one at a time.'
    },
    verify: {
        title: 'Verify safety and receipt',
        stationLabel: 'Hazard scan',
        description: 'Resolve only the checks the current shipment item needs.'
    },
    units: {
        title: 'Assign units and IDs',
        stationLabel: 'Label forge',
        description: 'Generate tracked pieces only for items that require them.'
    },
    review: {
        title: 'Receive and print',
        stationLabel: 'Dispatch bay',
        description: 'Confirm readiness, review exceptions, and print committed labels.'
    }
};

export const RECEIVING_PHASE_META = RECEIVING_OPERATOR_PHASE_ORDER.reduce((acc, phaseId) => {
    acc[phaseId] = RECEIVING_OPERATOR_PHASE_META[phaseId];
    return acc;
}, {});

export const RECEIVING_BAY_STATION_ORDER = [
    'manifest-desk',
    'intake-pallet',
    'scan-gate',
    'label-forge',
    'dispatch-gate',
    'quarantine-tray'
];

export const RECEIVING_BAY_STATION_META = {
    'manifest-desk': {
        id: 'manifest-desk',
        step: 'arrival',
        title: 'Manifest desk',
        shortLabel: 'Arrival',
        accent: 'emerald'
    },
    'intake-pallet': {
        id: 'intake-pallet',
        step: 'lines',
        title: 'Intake pallet',
        shortLabel: 'Cargo',
        accent: 'sky'
    },
    'scan-gate': {
        id: 'scan-gate',
        step: 'verify',
        title: 'Scan gate',
        shortLabel: 'Safety',
        accent: 'cyan'
    },
    'label-forge': {
        id: 'label-forge',
        step: 'units',
        title: 'Label forge',
        shortLabel: 'Units',
        accent: 'violet'
    },
    'dispatch-gate': {
        id: 'dispatch-gate',
        step: 'review',
        title: 'Dispatch gate',
        shortLabel: 'Dispatch',
        accent: 'indigo'
    },
    'quarantine-tray': {
        id: 'quarantine-tray',
        step: 'review',
        title: 'Quarantine tray',
        shortLabel: 'Hold',
        accent: 'amber'
    }
};

export const RECEIVING_INBOX_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'drafts', label: 'Drafts' },
    { id: 'needs_review', label: 'Needs review' },
    { id: 'ready', label: 'Ready' },
    { id: 'completed', label: 'Completed today' }
];

export const RECEIVING_STATUS_TONES = {
    draft: 'neutral',
    in_progress: 'info',
    needs_review: 'warning',
    ready_to_receive: 'success',
    committed: 'complete',
    partially_quarantined: 'warning',
    cancelled: 'danger'
};

const ISSUE_PATTERNS = {
    sds: /SDS/i,
    quantity: /positive quantity/i,
    unit: /requires a unit/i,
    material: /material master/i,
    unitRows: /unit rows/i,
    internalId: /internal ID/i,
    storage: /storage assignment/i,
    unknownLocation: /unknown location/i,
    printableLabel: /printable label state/i,
    quarantine: /quarantine/i
};

const MATERIAL_IDENTITY_ISSUE_PATTERN = /material master or inline item draft/i;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const formatWorkflowLabel = (value) => String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());

export const isCompletedShipmentStatus = (status) => status === 'committed' || status === 'partially_quarantined';

export const matchesInboxFilter = (shipment, filter) => {
    switch (filter) {
        case 'drafts':
            return shipment.status === 'draft' || shipment.status === 'in_progress';
        case 'needs_review':
            return shipment.status === 'needs_review';
        case 'ready':
            return shipment.status === 'ready_to_receive';
        case 'completed':
            return isCompletedShipmentStatus(shipment.status);
        default:
            return true;
    }
};

export const formatShipmentSupportLine = (shipment) => {
    const blockers = Number(shipment?.blockerCount || 0);
    const quarantine = Number(shipment?.quarantineCount || 0);
    const lines = Number(shipment?.lineCount || 0);
    const units = Number(shipment?.unitCount || 0);

    if (blockers > 0 || quarantine > 0) {
        const parts = [];
        if (blockers > 0) parts.push(`${blockers} blocker${blockers === 1 ? '' : 's'}`);
        if (quarantine > 0) parts.push(`${quarantine} quarantined`);
        return parts.join(' | ');
    }

    if (lines > 0 || units > 0) {
        const parts = [];
        if (lines > 0) parts.push(`${lines} item${lines === 1 ? '' : 's'}`);
        if (units > 0) parts.push(`${units} unit${units === 1 ? '' : 's'}`);
        return parts.join(' | ');
    }

    return 'Not started yet';
};

export const buildReceivingShipmentCardModel = (shipment) => {
    const supplierName = shipment?.supplier?.name || 'No supplier';
    const title = shipment?.shipmentReference || supplierName;
    const status = shipment?.status || shipment?.currentStep || 'draft';
    const blockerCount = Number(shipment?.blockerCount || 0);
    const quarantineCount = Number(shipment?.quarantineCount || 0);
    const unitCount = Number(shipment?.unitCount || 0);
    const lineCount = Number(shipment?.lineCount || 0);
    const progressValue = clamp(((RECEIVING_OPERATOR_PHASE_ORDER.indexOf(getVisiblePhaseForStep(shipment?.currentStep || 'arrival')) + 1) / RECEIVING_OPERATOR_PHASE_ORDER.length) * 100, 25, 100);

    return {
        id: shipment?.id,
        title,
        supplierName,
        status,
        statusLabel: formatWorkflowLabel(status),
        statusTone: RECEIVING_STATUS_TONES[status] || RECEIVING_STATUS_TONES.draft,
        currentStep: shipment?.currentStep || 'arrival',
        currentStepLabel: formatWorkflowLabel(shipment?.currentStep || 'arrival'),
        supportLine: formatShipmentSupportLine(shipment),
        laneLabel: blockerCount > 0
            ? 'Needs attention'
            : shipment?.status === 'ready_to_receive'
                ? 'Ready'
                : isCompletedShipmentStatus(status)
                    ? 'Completed'
                    : 'In progress',
        lineCount,
        unitCount,
        blockerCount,
        quarantineCount,
        progressValue
    };
};

export const buildReceivingMissionSteps = ({ workflowState }) => (
    (workflowState?.phases || []).map((phase) => ({
        id: phase.id,
        stepNumber: phase.phaseNumber,
        title: RECEIVING_PHASE_META[phase.id]?.title || phase.title,
        status: phase.status,
        isCurrent: phase.isCurrent
    }))
);

export const mapReceivingStepToStationId = (step) => {
    switch (step) {
        case 'lines':
            return 'intake-pallet';
        case 'verify':
            return 'scan-gate';
        case 'units':
            return 'label-forge';
        case 'review':
            return 'dispatch-gate';
        case 'arrival':
        default:
            return 'manifest-desk';
    }
};

const toStationStatus = (status) => {
    switch (status) {
        case 'complete':
        case 'blocked':
        case 'ready':
        case 'active':
            return status;
        default:
            return 'idle';
    }
};

const formatCountLabel = (value, singular, plural = `${singular}s`) => {
    const count = Number(value || 0);
    return `${count} ${count === 1 ? singular : plural}`;
};

const getLabelStateSummary = (lineValidation) => {
    const labelBlock = (lineValidation?.hardBlocks || []).some((issue) => ISSUE_PATTERNS.printableLabel.test(issue));
    if (labelBlock) return 'Printable labels incomplete';
    return 'Printable labels ready';
};

const getItemStatusLabel = ({ entryReady, hardBlocks }) => {
    if (!entryReady) return 'Draft';
    if (!hardBlocks.length) return 'Ready for receive';
    const hasReceiptBlockers = hardBlocks.some((issue) => (
        ISSUE_PATTERNS.sds.test(issue)
        || ISSUE_PATTERNS.storage.test(issue)
        || ISSUE_PATTERNS.unknownLocation.test(issue)
        || ISSUE_PATTERNS.printableLabel.test(issue)
        || ISSUE_PATTERNS.unitRows.test(issue)
        || ISSUE_PATTERNS.internalId.test(issue)
    ));
    return hasReceiptBlockers ? 'Blocked' : 'Ready for checks';
};

export const buildReceivingShipmentItemRoster = ({
    shipment,
    lines = [],
    itemsById = {},
    locationsById = {},
    selectedLineId = null
}) => (
    lines.map((line, index) => {
        const item = line.itemId ? itemsById[line.itemId] : null;
        const itemName = lineDisplayName(line, item);
        const kind = deriveLineKind(line?.lineKind || line?.itemCategorySnapshot || item?.category);
        const receivedCount = Math.max(0, Number(line?.receivedCount || 0));
        const validation = validateShipmentDraft({
            shipment: shipment || { id: 'preview' },
            lines: [{ ...line, units: Array.isArray(line.units) ? line.units : [] }],
            itemsById,
            locationsById
        });
        const hardBlocks = validation.hardBlocks || [];
        const rosterHardBlocks = line?.itemNameSnapshot
            ? hardBlocks.filter((issue) => !MATERIAL_IDENTITY_ISSUE_PATTERN.test(issue))
            : hardBlocks;
        const entryReady = Boolean(
            (line.itemId || line?.itemNameSnapshot || line?.draftItemPayload?.name)
            && receivedCount > 0
            && Number(line?.quantityPerUnit || 0) > 0
            && String(line?.unit || '').trim()
        );
        const needsSafetyChecks = kind === 'chemical'
            || String(line?.acceptanceStatus || 'accepted') !== 'accepted'
            || !String(line?.targetLocationId || '').trim()
            || String(line?.labelState || 'verified') === 'missing';
        const needsTrackedPieces = lineRequiresTrackedPieces(line, item);
        const trackedPieceCount = Array.isArray(line.units) ? line.units.length : 0;
        const statusLabel = getItemStatusLabel({ entryReady, hardBlocks: rosterHardBlocks });

        return {
            id: line.id || `item-${index}`,
            itemId: line.id || `item-${index}`,
            itemName,
            kind: formatWorkflowLabel(kind),
            receivedCount,
            packageType: line?.packageType || 'bottle',
            packageTypeOther: line?.packageTypeOther || '',
            measurementUnit: line?.unit || 'unit',
            needsSafetyChecks,
            needsTrackedPieces,
            trackedPieceCount,
            statusLabel,
            statusTone: statusLabel === 'Blocked'
                ? 'warning'
                : statusLabel === 'Ready for receive'
                    ? 'success'
                    : statusLabel === 'Ready for checks'
                        ? 'info'
                        : 'neutral',
            isCurrent: line.id === selectedLineId
        };
    })
);

export const buildReceivingBayConsoleActions = ({
    currentStep,
    isCompletedShipment,
    isMutating,
    hasSelectedLine,
    canContinueFromReview
}) => {
    if (isCompletedShipment) {
        return [
            {
                id: 'reprint-labels',
                actionKey: 'reprint-labels',
                label: 'Reprint labels',
                description: 'Run the committed shipment labels through the printer again.',
                tone: 'primary',
                disabled: isMutating
            }
        ];
    }

    switch (currentStep) {
        case 'arrival':
            return [
                {
                    id: 'save-header',
                    actionKey: 'save-header',
                    label: 'Save header',
                    description: 'Lock the dock manifest and move the bay to line intake.',
                    tone: 'primary',
                    disabled: isMutating
                }
            ];
        case 'lines':
            return [
                {
                    id: 'add-line',
                    actionKey: 'add-line',
                    label: 'Add line',
                    description: 'Create another cargo line without leaving the stage.',
                    tone: 'secondary',
                    disabled: isMutating
                },
                {
                    id: 'save-line-verify',
                    actionKey: 'save-line-verify',
                    label: 'Lock line + scan',
                    description: 'Save the active cargo line and move it to hazard scan.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                }
            ];
        case 'verify':
            return [
                {
                    id: 'save-line-units',
                    actionKey: 'save-line-units',
                    label: 'Approve + units',
                    description: 'Save safety and receipt details, then open the label forge.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                }
            ];
        case 'units':
            return [
                {
                    id: 'generate-units',
                    actionKey: 'generate-units',
                    label: 'Generate IDs',
                    description: 'Fill the unit roster from the current prefix, count, and default location.',
                    tone: 'secondary',
                    disabled: isMutating || !hasSelectedLine
                },
                {
                    id: 'save-units-review',
                    actionKey: 'save-units-review',
                    label: 'Lock roster',
                    description: 'Save the unit roster and move the shipment to dispatch review.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                }
            ];
        case 'review':
        default:
            return [
                {
                    id: 'receive-print',
                    actionKey: 'receive-print',
                    label: 'Receive + print',
                    description: 'Commit the shipment and print one label per tracked physical unit.',
                    tone: 'primary',
                    disabled: isMutating || !canContinueFromReview
                }
            ];
    }
};

const pushMarker = (markers, marker) => {
    if (markers.some((entry) => entry.id === marker.id)) return;
    markers.push(marker);
};

export const buildReceivingRiskMarkers = ({
    currentStep,
    shipmentValidation,
    lineValidation,
    lineDraft,
    selectedLineName
}) => {
    const markers = [];
    const shipmentHardBlocks = shipmentValidation?.hardBlocks || [];
    const shipmentWarnings = shipmentValidation?.warnings || [];
    const lineHardBlocks = lineValidation?.hardBlocks || [];
    const effectiveLineName = selectedLineName || lineDisplayName(lineDraft || {});
    const quarantineCount = Number(shipmentValidation?.summary?.quarantineCount || 0);

    if (lineHardBlocks.some((issue) => ISSUE_PATTERNS.sds.test(issue))) {
        pushMarker(markers, {
            id: 'missing-sds',
            step: 'verify',
            tone: 'danger',
            title: 'SDS missing',
            detail: `${effectiveLineName} needs a current SDS before receipt can continue.`
        });
    }

    if (String(lineDraft?.acceptanceStatus || 'accepted') === 'accepted' && !String(lineDraft?.targetLocationId || '').trim()) {
        pushMarker(markers, {
            id: 'missing-location',
            step: currentStep === 'units' ? 'units' : 'verify',
            tone: 'warning',
            title: 'Storage destination missing',
            detail: 'Accepted material needs a known storage location before commit.'
        });
    }

    if (String(lineDraft?.acceptanceStatus || 'accepted') === 'accepted' && (
        String(lineDraft?.labelState || 'verified') === 'missing'
        || lineHardBlocks.some((issue) => ISSUE_PATTERNS.printableLabel.test(issue))
    )) {
        pushMarker(markers, {
            id: 'label-not-printable',
            step: currentStep === 'units' ? 'units' : 'verify',
            tone: 'warning',
            title: 'Printable label state missing',
            detail: 'At least one label still needs to be marked printable before receipt.'
        });
    }

    if (lineHardBlocks.some((issue) => ISSUE_PATTERNS.unitRows.test(issue))) {
        pushMarker(markers, {
            id: 'unit-roster-mismatch',
            step: 'units',
            tone: 'danger',
            title: 'Unit roster mismatch',
            detail: 'The number of drafted physical units does not match the shipment count.'
        });
    }

    if (lineHardBlocks.some((issue) => ISSUE_PATTERNS.internalId.test(issue))) {
        pushMarker(markers, {
            id: 'internal-id-missing',
            step: 'units',
            tone: 'danger',
            title: 'Unit ID incomplete',
            detail: 'Every physical unit needs a proposed internal ID before review.'
        });
    }

    if (lineHardBlocks.some((issue) => ISSUE_PATTERNS.storage.test(issue) || ISSUE_PATTERNS.unknownLocation.test(issue))) {
        pushMarker(markers, {
            id: 'unit-location-invalid',
            step: 'units',
            tone: 'warning',
            title: 'Unit location unresolved',
            detail: 'One or more accepted units still point to a missing or unknown location.'
        });
    }

    if (quarantineCount > 0) {
        pushMarker(markers, {
            id: 'quarantine-lines',
            step: 'review',
            tone: 'warning',
            title: 'Quarantine in shipment',
            detail: `${quarantineCount} line${quarantineCount === 1 ? '' : 's'} will be committed into quarantine.`
        });
    }

    if (shipmentHardBlocks.length > 0 && !markers.some((marker) => marker.step === 'review')) {
        pushMarker(markers, {
            id: 'review-blocked',
            step: 'review',
            tone: 'danger',
            title: 'Dispatch bay locked',
            detail: `${shipmentHardBlocks.length} blocking issue${shipmentHardBlocks.length === 1 ? '' : 's'} must be cleared before commit.`
        });
    }

    if (shipmentWarnings.length > 0) {
        pushMarker(markers, {
            id: 'review-warning',
            step: 'review',
            tone: 'warning',
            title: 'Review warnings',
            detail: `${shipmentWarnings.length} warning${shipmentWarnings.length === 1 ? '' : 's'} still need operator attention.`
        });
    }

    if (markers.length === 0) {
        pushMarker(markers, {
            id: 'bay-clear',
            step: currentStep,
            tone: 'success',
            title: 'Bay is clear',
            detail: 'The current mission station has no active blockers.'
        });
    }

    return markers;
};

export const buildReceivingUnitIssueMap = ({ lineValidation, lineName = 'Line' }) => {
    const map = {};

    (lineValidation?.hardBlocks || []).forEach((issue) => {
        const match = issue.match(/unit\s+(\d+)/i);
        if (!match) return;

        const index = Number(match[1]) - 1;
        const entry = map[index] || { tone: 'warning', issues: [] };
        const issueLabel = issue
            .replace(new RegExp(`^${escapeRegExp(lineName)}\\s+`, 'i'), '')
            .replace(/^\s*unit\s+\d+\s+/i, '')
            .replace(/\.$/, '');

        if (ISSUE_PATTERNS.internalId.test(issue)) {
            entry.tone = 'danger';
        }

        entry.issues.push(issueLabel);
        map[index] = entry;
    });

    return map;
};

export const buildReceivingBaySceneState = ({
    currentStep,
    shipment,
    selectedLine,
    shipmentValidation,
    lineValidation,
    stepStates = {},
    isCompletedShipment = false,
    isMutating = false,
    hasSelectedLine = false,
    canContinueFromReview = false
}) => {
    const summary = shipmentValidation?.summary || {};
    const unitCount = Number(summary.unitCount || shipment?.unitCount || 0);
    const lineCount = Number(summary.lineCount || shipment?.lineCount || 0);
    const blockerCount = Number((shipmentValidation?.hardBlocks || []).length);
    const warningCount = Number((shipmentValidation?.warnings || []).length);
    const quarantineCount = Number(summary.quarantineCount || shipment?.quarantineCount || 0);
    const chemicalCount = Number(summary.chemicalCount || 0);
    const activeStationId = mapReceivingStepToStationId(currentStep);
    const selectedLineName = selectedLine ? lineDisplayName(selectedLine, null) : null;
    const verifyHardBlocks = (lineValidation?.hardBlocks || []).filter((issue) => (
        ISSUE_PATTERNS.sds.test(issue)
        || ISSUE_PATTERNS.quantity.test(issue)
        || ISSUE_PATTERNS.unit.test(issue)
        || ISSUE_PATTERNS.material.test(issue)
    ));
    const unitHardBlocks = (lineValidation?.hardBlocks || []).filter((issue) => (
        ISSUE_PATTERNS.unitRows.test(issue)
        || ISSUE_PATTERNS.internalId.test(issue)
        || ISSUE_PATTERNS.storage.test(issue)
        || ISSUE_PATTERNS.unknownLocation.test(issue)
        || ISSUE_PATTERNS.printableLabel.test(issue)
    ));

    const stations = RECEIVING_BAY_STATION_ORDER.map((stationId) => {
        const meta = RECEIVING_BAY_STATION_META[stationId];

        if (stationId === 'quarantine-tray') {
            return {
                ...meta,
                status: quarantineCount > 0 ? 'warning' : 'ready',
                detail: quarantineCount > 0
                    ? `${formatCountLabel(quarantineCount, 'item')} routed to hold`
                    : 'No hold-area exceptions',
                metric: warningCount > 0 ? `${formatCountLabel(warningCount, 'warning')} still visible` : 'Hold tray idle',
                countValue: quarantineCount
            };
        }

        if (stationId === 'manifest-desk') {
            return {
                ...meta,
                status: activeStationId === stationId ? 'active' : toStationStatus(stepStates.arrival),
                detail: shipment?.supplier?.name || 'Supplier pending',
                metric: shipment?.shipmentReference || 'Reference not set',
                countValue: 1
            };
        }

        if (stationId === 'intake-pallet') {
            return {
                ...meta,
                status: activeStationId === stationId ? 'active' : toStationStatus(stepStates.lines),
                detail: formatCountLabel(lineCount, 'item'),
                metric: selectedLineName || 'Select a cargo line',
                countValue: lineCount
            };
        }

        if (stationId === 'scan-gate') {
            return {
                ...meta,
                status: activeStationId === stationId
                    ? 'active'
                    : verifyHardBlocks.length > 0
                        ? 'blocked'
                        : toStationStatus(stepStates.verify),
                detail: verifyHardBlocks.length > 0
                    ? `${formatCountLabel(verifyHardBlocks.length, 'blocker')} at hazard scan`
                    : 'Safety scan lane is clear',
                metric: selectedLineName || 'Focus a line to verify SDS and receipt state',
                countValue: verifyHardBlocks.length
            };
        }

        if (stationId === 'label-forge') {
            return {
                ...meta,
                status: activeStationId === stationId
                    ? 'active'
                    : unitHardBlocks.length > 0
                        ? 'blocked'
                        : toStationStatus(stepStates.units),
                detail: formatCountLabel(unitCount, 'unit'),
                metric: getLabelStateSummary(lineValidation),
                countValue: unitCount
            };
        }

        return {
            ...meta,
            status: activeStationId === stationId
                ? 'active'
                : blockerCount > 0
                    ? 'blocked'
                    : toStationStatus(stepStates.review),
            detail: blockerCount > 0
                ? `${formatCountLabel(blockerCount, 'blocker')} holding dispatch`
                : 'Dispatch lane ready',
            metric: isCompletedShipment ? 'Shipment already committed' : 'Printer staged for final receive',
            countValue: blockerCount
        };
    });

    const cameraPresetByStation = {
        'manifest-desk': { distance: 11.8, height: 4.8, targetY: 1.1, fov: 34 },
        'intake-pallet': { distance: 12.4, height: 4.5, targetY: 1.0, fov: 36 },
        'scan-gate': { distance: 11.9, height: 4.6, targetY: 1.1, fov: 35 },
        'label-forge': { distance: 12.1, height: 4.6, targetY: 1.0, fov: 35 },
        'dispatch-gate': { distance: 11.6, height: 4.7, targetY: 1.0, fov: 34 },
        'quarantine-tray': { distance: 11.4, height: 4.4, targetY: 0.9, fov: 35 }
    };

    return {
        shipmentTitle: shipment?.shipmentReference || 'Untitled shipment',
        currentStep,
        stationLabel: RECEIVING_STEP_META[currentStep]?.stationLabel || 'Receiving bay',
        statusLabel: formatWorkflowLabel(shipment?.status || 'draft'),
        activeStationId,
        lineCount,
        unitCount,
        blockerCount,
        warningCount,
        quarantineCount,
        chemicalCount,
        palletCount: clamp(Math.ceil(Math.max(unitCount, 1) / 3), 1, 4),
        containerCount: clamp(unitCount || lineCount || 1, 1, 6),
        scannerActive: currentStep === 'verify' || currentStep === 'units',
        printerActive: currentStep === 'review',
        printerReady: currentStep === 'review' && blockerCount === 0,
        selectedLineName,
        selectedLineKind: deriveLineKind(selectedLine?.lineKind || selectedLine?.itemCategorySnapshot || 'chemical'),
        selectedPayload: selectedLineName
            ? {
                title: selectedLineName,
                subtitle: `${formatCountLabel(selectedLine?.receivedCount || selectedLine?.units?.length || 0, 'unit')} in focus`,
                tone: deriveLineKind(selectedLine?.lineKind || selectedLine?.itemCategorySnapshot || 'chemical')
            }
            : {
                title: shipment?.shipmentReference || 'Untitled shipment',
                subtitle: `${formatCountLabel(lineCount, 'line')} | ${formatCountLabel(unitCount, 'unit')}`,
                tone: 'chemical'
            },
        stations,
        cameraPreset: cameraPresetByStation[activeStationId] || cameraPresetByStation['manifest-desk'],
        consoleActions: buildReceivingBayConsoleActions({
            currentStep,
            isCompletedShipment,
            isMutating,
            hasSelectedLine,
            canContinueFromReview
        })
    };
};

export const buildReceivingWorkbenchSceneState = (args) => buildReceivingBaySceneState(args);

const buildSceneAction = ({
    id,
    actionKey,
    label,
    description,
    tone = 'secondary',
    disabled = false
}) => ({
    id,
    actionKey,
    label,
    description,
    tone,
    disabled
});

const buildSceneStat = (id, label, value) => ({ id, label, value });
const buildSceneSignal = (id, label, value, tone = 'neutral') => ({ id, label, value, tone });

const getSceneStatusLabel = (status) => {
    switch (status) {
        case 'ready':
            return 'Ready';
        case 'blocked':
            return 'Blocked';
        case 'warning':
            return 'Needs attention';
        case 'complete':
            return 'Complete';
        default:
            return 'Active';
    }
};

const getKindTone = (kind) => {
    switch (deriveLineKind(kind)) {
        case 'equipment':
            return '#6366f1';
        case 'glassware':
            return '#22c55e';
        case 'disposable':
            return '#f97316';
        default:
            return '#14b8a6';
    }
};

export const buildReceivingStepSceneState = ({
    currentStep,
    shipment,
    shipmentDraft = {},
    selectedLine,
    lineDraft = {},
    unitDrafts = [],
    shipmentValidation,
    lineValidation,
    reviewChecklist = [],
    isCompletedShipment = false,
    isMutating = false,
    hasSelectedLine = false,
    canContinueFromReview = false
}) => {
    const shipmentReference = shipment?.shipmentReference || shipmentDraft?.shipmentReference || 'Untitled shipment';
    const supplierName = shipment?.supplier?.name || 'Supplier pending';
    const summary = shipmentValidation?.summary || {};
    const lineCount = Number(summary.lineCount || shipment?.lineCount || 0);
    const unitCount = Number(summary.unitCount || shipment?.unitCount || 0);
    const blockerCount = Number((shipmentValidation?.hardBlocks || []).length);
    const warningCount = Number((shipmentValidation?.warnings || []).length);
    const quarantineCount = Number(summary.quarantineCount || shipment?.quarantineCount || 0);
    const selectedLineName = lineDisplayName(selectedLine || lineDraft || {}, null);
    const selectedLineKind = deriveLineKind(selectedLine?.lineKind || lineDraft?.lineKind || lineDraft?.itemCategorySnapshot || 'chemical');
    const kindTone = getKindTone(selectedLineKind);
    const verifyHardBlocks = (lineValidation?.hardBlocks || []).filter((issue) => (
        ISSUE_PATTERNS.sds.test(issue)
        || ISSUE_PATTERNS.quantity.test(issue)
        || ISSUE_PATTERNS.unit.test(issue)
        || ISSUE_PATTERNS.material.test(issue)
    ));
    const unitHardBlocks = (lineValidation?.hardBlocks || []).filter((issue) => (
        ISSUE_PATTERNS.unitRows.test(issue)
        || ISSUE_PATTERNS.internalId.test(issue)
        || ISSUE_PATTERNS.storage.test(issue)
        || ISSUE_PATTERNS.unknownLocation.test(issue)
        || ISSUE_PATTERNS.printableLabel.test(issue)
    ));

    if (currentStep === 'arrival') {
        const supplierReady = Boolean(shipmentDraft?.supplierId);
        const referenceReady = Boolean(String(shipmentDraft?.shipmentReference || '').trim());
        const receivedAtReady = Boolean(String(shipmentDraft?.receivedAt || '').trim());
        const departmentReady = Boolean(String(shipmentDraft?.responsibleDepartment || '').trim());
        const status = supplierReady && referenceReady && receivedAtReady && departmentReady ? 'ready' : 'active';

        return {
            step: 'arrival',
            eyebrow: 'Arrival desk',
            title: 'Manifest desk',
            subtitle: 'Use the desk to lock the shipment header, then push the receipt into cargo intake.',
            status,
            statusLabel: getSceneStatusLabel(status),
            stats: [
                buildSceneStat('supplier', 'Supplier', supplierReady ? 'Linked' : 'Pending'),
                buildSceneStat('reference', 'Reference', referenceReady ? 'Set' : 'Missing'),
                buildSceneStat('notes', 'Notes', String(shipmentDraft?.notes || '').trim() ? 'Logged' : 'Optional')
            ],
            payload: {
                label: 'Manifest in focus',
                title: shipmentReference,
                detail: `${supplierName} | ${shipmentDraft?.responsibleDepartment || 'Department pending'}`
            },
            signals: [
                buildSceneSignal('arrival-supplier', 'Supplier', supplierReady ? 'Linked' : 'Pending', supplierReady ? 'success' : 'muted'),
                buildSceneSignal('arrival-reference', 'Reference', referenceReady ? 'Set' : 'Missing', referenceReady ? 'info' : 'warning'),
                buildSceneSignal('arrival-department', 'Dept', departmentReady ? 'Ready' : 'Missing', departmentReady ? 'success' : 'warning')
            ],
            actions: [
                buildSceneAction({
                    id: 'arrival-supplier',
                    actionKey: 'focus-supplier',
                    label: 'Focus supplier',
                    description: 'Jump straight to the supplier control.'
                }),
                buildSceneAction({
                    id: 'arrival-reference',
                    actionKey: 'focus-reference',
                    label: 'Focus reference',
                    description: 'Edit the delivery note or shipment reference.'
                }),
                buildSceneAction({
                    id: 'arrival-save',
                    actionKey: 'save-header',
                    label: 'Save header',
                    description: 'Lock the manifest and move to cargo intake.',
                    tone: 'primary',
                    disabled: isMutating || !supplierReady || !referenceReady || !receivedAtReady || !departmentReady
                })
            ],
            hotspots: [
                { id: 'arrival-hotspot-supplier', label: 'Supplier', actionKey: 'focus-supplier', position: [1.06, 0.9, -0.12], color: supplierReady ? '#34d399' : '#cbd5e1' },
                { id: 'arrival-hotspot-reference', label: 'Reference', actionKey: 'focus-reference', position: [0.24, 0.96, 0.76], color: referenceReady ? '#0ea5e9' : '#cbd5e1' }
            ],
            scene: {
                kind: 'arrival',
                camera: { position: [0, 2.5, 7.3], target: [0, 0.6, 0] },
                supplierReady,
                referenceReady,
                receivedAtReady,
                departmentReady
            }
        };
    }

    if (currentStep === 'lines') {
        const status = hasSelectedLine ? 'ready' : (lineCount > 0 ? 'warning' : 'active');
        const receivedCount = Math.max(1, Number(lineDraft?.receivedCount || selectedLine?.receivedCount || 1));
        const quantityPerUnit = Number(lineDraft?.quantityPerUnit || selectedLine?.quantityPerUnit || 0);

        return {
            step: 'lines',
            eyebrow: 'Cargo pallet',
            title: 'Intake pallet',
            subtitle: 'Build the load visually: material selection on one side, physical counts on the other, then lock the line for hazard scan.',
            status,
            statusLabel: getSceneStatusLabel(status),
            stats: [
                buildSceneStat('line-count', 'Lines', lineCount),
                buildSceneStat('selected-kind', 'Type', hasSelectedLine ? formatWorkflowLabel(selectedLineKind) : 'Pick line'),
                buildSceneStat('unit-count', 'Units', receivedCount)
            ],
            payload: {
                label: 'Cargo in focus',
                title: hasSelectedLine ? selectedLineName : 'Select or create a line',
                detail: hasSelectedLine
                    ? `${receivedCount} units at ${quantityPerUnit || 0} ${lineDraft?.unit || selectedLine?.unit || 'unit'} each`
                    : 'Use the pallet to add the first material line or focus the search field.'
            },
            signals: [
                buildSceneSignal('lines-manifest', 'Manifest', lineCount > 0 ? `${lineCount} lines` : 'Empty', lineCount > 0 ? 'info' : 'muted'),
                buildSceneSignal('lines-selected', 'Selection', hasSelectedLine ? formatWorkflowLabel(selectedLineKind) : 'No line', hasSelectedLine ? 'success' : 'warning'),
                buildSceneSignal('lines-load', 'Load', `${receivedCount} units`, receivedCount > 0 ? 'info' : 'muted')
            ],
            actions: [
                buildSceneAction({
                    id: 'lines-focus-search',
                    actionKey: 'focus-material-search',
                    label: 'Focus search',
                    description: 'Jump to the material search field.'
                }),
                buildSceneAction({
                    id: 'lines-add-line',
                    actionKey: 'add-line',
                    label: 'Add line',
                    description: 'Create a new cargo line without leaving this panel.',
                    disabled: isMutating
                }),
                buildSceneAction({
                    id: 'lines-save',
                    actionKey: 'save-line-verify',
                    label: 'Lock line',
                    description: 'Save the current line and open hazard scan.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                })
            ],
            hotspots: [
                { id: 'lines-hotspot-search', label: 'Search', actionKey: 'focus-material-search', position: [1.62, 1.02, 0.34], color: '#0ea5e9' },
                { id: 'lines-hotspot-add', label: 'Add line', actionKey: 'add-line', position: [-1.36, 1.02, -0.28], color: '#34d399', disabled: isMutating }
            ],
            scene: {
                kind: 'lines',
                camera: { position: [0, 2.4, 7.8], target: [0, 0.55, 0] },
                stackCount: clamp(Math.max(lineCount, 1), 1, 4),
                containerCount: clamp(receivedCount, 1, 6),
                kindTone
            }
        };
    }

    if (currentStep === 'verify') {
        const isChemical = selectedLineKind === 'chemical';
        const sdsReady = !isChemical || Boolean(String(lineDraft?.sdsUrl || selectedLine?.sdsUrl || '').trim());
        const locationReady = Boolean(String(lineDraft?.targetLocationId || selectedLine?.targetLocationId || '').trim()) || String(lineDraft?.acceptanceStatus || 'accepted') === 'quarantined';
        const labelReady = String(lineDraft?.labelState || selectedLine?.labelState || 'verified') !== 'missing';
        const status = verifyHardBlocks.length > 0 ? 'blocked' : (!locationReady || !labelReady ? 'warning' : 'ready');

        return {
            step: 'verify',
            eyebrow: 'Hazard scanner',
            title: 'Safety bench',
            subtitle: 'Check SDS, location intent, and acceptance state here. The scan bench should explain why a line can or cannot move into tracked units.',
            status,
            statusLabel: getSceneStatusLabel(status),
            stats: [
                buildSceneStat('verify-sds', 'SDS', sdsReady ? 'Ready' : 'Missing'),
                buildSceneStat('verify-location', 'Location', locationReady ? 'Set' : 'Missing'),
                buildSceneStat('verify-label', 'Label', labelReady ? 'Printable' : 'Fix state')
            ],
            payload: {
                label: 'Scanned line',
                title: selectedLineName || 'Select a cargo line',
                detail: selectedLineName
                    ? `${formatWorkflowLabel(selectedLineKind)} line with ${verifyHardBlocks.length} blocker${verifyHardBlocks.length === 1 ? '' : 's'} at scan`
                    : 'Choose a line to surface its documentation and storage blockers.'
            },
            signals: [
                buildSceneSignal('verify-sds', 'SDS', sdsReady ? 'Ready' : 'Missing', sdsReady ? 'success' : 'danger'),
                buildSceneSignal('verify-location', 'Location', locationReady ? 'Set' : 'Unset', locationReady ? 'success' : 'warning'),
                buildSceneSignal('verify-label', 'Label', labelReady ? 'Printable' : 'Fix state', labelReady ? 'info' : 'warning')
            ],
            actions: [
                ...(isChemical ? [buildSceneAction({
                    id: 'verify-focus-sds',
                    actionKey: 'focus-sds',
                    label: 'Focus SDS',
                    description: 'Jump to the SDS field for this line.'
                })] : []),
                buildSceneAction({
                    id: 'verify-focus-location',
                    actionKey: 'focus-location',
                    label: 'Focus location',
                    description: 'Jump to the target location selector.'
                }),
                buildSceneAction({
                    id: 'verify-save',
                    actionKey: 'save-line-units',
                    label: 'Approve line',
                    description: 'Save the scan details and open the unit forge.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                })
            ],
            hotspots: [
                { id: 'verify-hotspot-location', label: 'Location', actionKey: 'focus-location', position: [-1.0, 0.94, -0.82], color: locationReady ? '#22c55e' : '#f59e0b' },
                ...(isChemical ? [{ id: 'verify-hotspot-sds', label: 'SDS', actionKey: 'focus-sds', position: [1.0, 0.94, -0.82], color: sdsReady ? '#0ea5e9' : '#fb7185' }] : [])
            ],
            scene: {
                kind: 'verify',
                camera: { position: [0, 2.8, 7.2], target: [0, 0.9, 0] },
                kindTone,
                sdsReady,
                locationReady,
                labelReady,
                allReady: sdsReady && locationReady && labelReady
            }
        };
    }

    if (currentStep === 'units') {
        const draftedUnitCount = Number(unitDrafts?.length || 0);
        const rosterBlocked = unitHardBlocks.length > 0;
        const status = rosterBlocked ? 'blocked' : (draftedUnitCount > 0 ? 'ready' : 'active');

        return {
            step: 'units',
            eyebrow: 'Unit forge',
            title: 'Label forge',
            subtitle: 'Generate one tracked row per real bottle or object, then fix the exceptions before review.',
            status,
            statusLabel: getSceneStatusLabel(status),
            stats: [
                buildSceneStat('units-drafted', 'Units', draftedUnitCount),
                buildSceneStat('units-prefix', 'Prefix', 'IDs'),
                buildSceneStat('units-issues', 'Issues', unitHardBlocks.length)
            ],
            payload: {
                label: 'Roster in focus',
                title: draftedUnitCount > 0 ? `${draftedUnitCount} tracked units` : 'No generated units yet',
                detail: draftedUnitCount > 0
                    ? `${unitHardBlocks.length} exception${unitHardBlocks.length === 1 ? '' : 's'} still affect the roster`
                    : 'Generate the unit roster from the physical count, then correct the exceptions inline.'
            },
            signals: [
                buildSceneSignal('units-roster', 'Roster', draftedUnitCount > 0 ? `${draftedUnitCount} units` : 'Empty', draftedUnitCount > 0 ? 'info' : 'muted'),
                buildSceneSignal('units-issues', 'Issues', unitHardBlocks.length > 0 ? `${unitHardBlocks.length}` : 'Clear', unitHardBlocks.length > 0 ? 'danger' : 'success'),
                buildSceneSignal('units-prefix', 'Prefix', 'ID stream', 'violet')
            ],
            actions: [
                buildSceneAction({
                    id: 'units-generate',
                    actionKey: 'generate-units',
                    label: 'Generate IDs',
                    description: 'Rebuild the roster from the current prefix and count.',
                    disabled: isMutating || !hasSelectedLine
                }),
                buildSceneAction({
                    id: 'units-focus-roster',
                    actionKey: 'focus-unit-roster',
                    label: 'Focus roster',
                    description: 'Jump to the generated unit rows.'
                }),
                buildSceneAction({
                    id: 'units-save',
                    actionKey: 'save-units-review',
                    label: 'Lock roster',
                    description: 'Save the units and move the shipment to dispatch review.',
                    tone: 'primary',
                    disabled: isMutating || !hasSelectedLine
                })
            ],
            hotspots: [
                { id: 'units-hotspot-generate', label: 'Generate', actionKey: 'generate-units', position: [1.08, 1.1, 0.16], color: '#7c3aed', disabled: isMutating || !hasSelectedLine },
                { id: 'units-hotspot-roster', label: 'Roster', actionKey: 'focus-unit-roster', position: [-1.08, 1.16, 0.42], color: rosterBlocked ? '#fb7185' : '#0ea5e9' }
            ],
            scene: {
                kind: 'units',
                camera: { position: [0, 2.5, 7.4], target: [0, 0.85, 0] },
                unitCount: draftedUnitCount,
                labelStripCount: clamp(Math.max(draftedUnitCount, 1), 1, 5),
                rosterBlocked
            }
        };
    }

    const readyChecks = (reviewChecklist || []).filter((entry) => entry.state === 'ready').length;
    const printerReady = Boolean(String(shipmentDraft?.printerName || '').trim());
    const reviewStatus = isCompletedShipment
        ? 'complete'
        : blockerCount > 0
            ? 'blocked'
            : (warningCount > 0 || quarantineCount > 0 ? 'warning' : 'ready');
    const reviewAction = isCompletedShipment
        ? buildSceneAction({
            id: 'review-reprint',
            actionKey: 'reprint-labels',
            label: 'Reprint labels',
            description: 'Run the last successful shipment labels again.',
            tone: 'primary',
            disabled: isMutating
        })
        : buildSceneAction({
            id: 'review-receive',
            actionKey: 'receive-print',
            label: 'Receive and print',
            description: 'Commit the shipment and print one label per physical unit.',
            tone: 'primary',
            disabled: isMutating || !canContinueFromReview
        });

    return {
        step: 'review',
        eyebrow: 'Dispatch station',
        title: 'Print bench',
        subtitle: 'Dispatch stays compliance-first: clean the blockers, stage the printer, then commit once.',
        status: reviewStatus,
        statusLabel: getSceneStatusLabel(reviewStatus),
        stats: [
            buildSceneStat('review-ready', 'Ready checks', `${readyChecks}/${reviewChecklist.length || 1}`),
            buildSceneStat('review-blockers', 'Blockers', blockerCount),
            buildSceneStat('review-quarantine', 'Quarantine', quarantineCount)
        ],
        payload: {
            label: 'Dispatch payload',
            title: shipmentReference,
            detail: isCompletedShipment
                ? 'Shipment already committed. Use the bench to reprint labels if needed.'
                : `${unitCount} units queued with ${blockerCount} blocker${blockerCount === 1 ? '' : 's'} before commit`
        },
        signals: [
            buildSceneSignal('review-printer', 'Printer', printerReady ? 'Armed' : 'Unset', printerReady ? 'info' : 'warning'),
            buildSceneSignal('review-queue', 'Queue', `${unitCount} units`, unitCount > 0 ? 'success' : 'muted'),
            buildSceneSignal('review-blockers', 'Blockers', blockerCount > 0 ? `${blockerCount}` : 'Clear', blockerCount > 0 ? 'danger' : 'success')
        ],
        actions: [
            buildSceneAction({
                id: 'review-focus-printer',
                actionKey: 'focus-printer',
                label: 'Focus printer',
                description: 'Jump to the printer name field.'
            }),
            reviewAction
        ],
        hotspots: [
            { id: 'review-hotspot-printer', label: 'Printer', actionKey: 'focus-printer', position: [1.68, 1.16, 0], color: printerReady ? '#0ea5e9' : '#cbd5e1' },
            { id: 'review-hotspot-dispatch', label: isCompletedShipment ? 'Reprint' : 'Dispatch', actionKey: reviewAction.actionKey, position: [-0.96, 1.06, 0], color: reviewStatus === 'blocked' ? '#fb7185' : '#34d399', disabled: reviewAction.disabled }
        ],
        scene: {
            kind: 'review',
            camera: { position: [0, 2.45, 7.7], target: [0, 0.75, 0] },
            dispatchBlocked: reviewStatus === 'blocked',
            labelQueueCount: clamp(Math.max(unitCount, 1), 1, 5),
            quarantineCount
        }
    };
};
