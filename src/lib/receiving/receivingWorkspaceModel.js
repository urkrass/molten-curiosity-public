import {
    deriveLineKind,
    isValidSdsUrl,
    lineDisplayName,
    lineRequiresTrackedPieces,
    validateShipmentDraft
} from './shipmentWorkbook';

const hasValue = (value) => Boolean(String(value || '').trim());

const hasCurrentSds = (item = null) => {
    if (!item) return false;
    if (typeof item.hasCurrentSds === 'boolean') return item.hasCurrentSds;
    const docs = Array.isArray(item.sdsDocs) ? item.sdsDocs : Array.isArray(item.sds_docs) ? item.sds_docs : [];
    const fiveYearsAgo = new Date();
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
    return docs.some((doc) => {
        if (doc?.is_current === true) return true;
        if (doc?.is_current === false) return false;
        if (!doc?.revision_date) return false;
        const revisionDate = new Date(doc.revision_date);
        return !Number.isNaN(revisionDate.getTime()) && revisionDate >= fiveYearsAgo;
    });
};

const pushReason = (reasons, reason) => {
    if (reasons.some((entry) => entry.kind === reason.kind)) return;
    reasons.push(reason);
};

export const RECEIVING_ITEM_SECTION_ORDER = ['identity', 'requirements', 'tracking'];

const REASON_SECTION_MAP = {
    item: 'identity',
    package: 'identity',
    count: 'identity',
    quantity: 'identity',
    unit: 'identity',
    quarantine: 'requirements',
    sds: 'requirements',
    location: 'requirements',
    print: 'requirements',
    labels: 'tracking',
    label_ids: 'tracking',
    label_location: 'tracking',
    label_print: 'tracking'
};

const SECTION_STEP_MAP = {
    identity: 'lines',
    requirements: 'verify',
    tracking: 'units'
};

const getStateLabel = (operatorState) => {
    switch (operatorState) {
        case 'ready':
            return 'Ready';
        case 'needs_attention':
            return 'Needs attention';
        case 'quarantined':
            return 'Quarantined';
        case 'captured':
        default:
            return 'In progress';
    }
};

const getStateTone = (operatorState) => {
    switch (operatorState) {
        case 'ready':
            return 'success';
        case 'needs_attention':
            return 'warning';
        case 'quarantined':
            return 'muted';
        case 'captured':
        default:
            return 'info';
    }
};

export const getReceivingReasonSection = (reasonOrKind) => {
    const kind = typeof reasonOrKind === 'string' ? reasonOrKind : reasonOrKind?.kind;
    return REASON_SECTION_MAP[kind] || 'identity';
};

const packageTypeLabel = (value, count = 1, customLabel = '') => {
    if (value === 'other' && hasValue(customLabel)) {
        return String(customLabel).trim();
    }

    const labels = {
        bottle: count === 1 ? 'bottle' : 'bottles',
        box: count === 1 ? 'box' : 'boxes',
        instrument: count === 1 ? 'instrument' : 'instruments',
        other: count === 1 ? 'unit' : 'units'
    };

    return labels[value] || (count === 1 ? 'unit' : 'units');
};

const buildTrackingSummary = ({
    line = {},
    reasons = [],
    needsTrackedPieces = false
}) => {
    if (!needsTrackedPieces) return null;

    const receivedCount = Math.max(0, Number(line?.receivedCount || 0));
    const unitCount = Array.isArray(line?.units) ? line.units.length : 0;
    const trackingIssues = reasons.filter((reason) => getReceivingReasonSection(reason) === 'tracking');

    if (receivedCount === 0) {
        return 'Labels are not ready yet';
    }

    if (unitCount === 0) {
        return `${receivedCount} label${receivedCount === 1 ? '' : 's'} pending`;
    }

    if (trackingIssues.length > 0) {
        return `${unitCount}/${receivedCount} label${receivedCount === 1 ? '' : 's'} need review`;
    }

    return `${receivedCount} label${receivedCount === 1 ? '' : 's'} ready`;
};

const buildHeaderBlockers = (shipment = {}) => {
    const blockers = [];

    if (!hasValue(shipment?.supplierId || shipment?.supplier_id)) {
        blockers.push({
            id: 'supplier',
            message: 'Choose a supplier before you continue.',
            target: {
                surfaceMode: 'setup',
                focusedSection: 'identity'
            }
        });
    }

    if (!hasValue(shipment?.receivedAt || shipment?.received_at)) {
        blockers.push({
            id: 'received_at',
            message: 'Set the received time before you continue.',
            target: {
                surfaceMode: 'setup',
                focusedSection: 'identity'
            }
        });
    }

    if (!hasValue(shipment?.responsibleDepartment || shipment?.responsible_department)) {
        blockers.push({
            id: 'responsible_department',
            message: 'Choose the responsible department before you continue.',
            target: {
                surfaceMode: 'setup',
                focusedSection: 'identity'
            }
        });
    }

    return blockers;
};

export const isShipmentHeaderReady = (shipment = {}) => buildHeaderBlockers(shipment).length === 0;

export const isLineCaptureReady = (line = {}) => {
    const hasIdentity = Boolean(line?.itemId || hasValue(line?.itemNameSnapshot) || hasValue(line?.draftItemPayload?.name));
    const hasPackage = hasValue(line?.packageType) && (line?.packageType !== 'other' || hasValue(line?.packageTypeOther));

    return hasIdentity
        && hasPackage
        && Number(line?.receivedCount || 0) > 0
        && Number(line?.quantityPerUnit || 0) > 0
        && hasValue(line?.unit);
};

export const buildLineAttentionReasons = ({
    line = {},
    item = null,
    itemsById = {},
    locationsById = {}
}) => {
    const validation = validateShipmentDraft({
        shipment: { id: 'line-preview' },
        lines: [{ ...line, units: Array.isArray(line.units) ? line.units : [] }],
        itemsById,
        locationsById
    });
    const reasons = [];
    const units = Array.isArray(line.units) ? line.units : [];
    const effectiveCount = Math.max(0, Number(line.receivedCount || 0));
    const kind = deriveLineKind(line?.lineKind || line?.itemCategorySnapshot || item?.category);
    const accepted = String(line.acceptanceStatus || 'accepted') === 'accepted';
    const needsTrackedPieces = lineRequiresTrackedPieces(line, item);
    const lineLocationId = String(line.targetLocationId || '').trim();
    const lineLabelState = String(line.labelState || 'verified');
    const draftSdsUrl = line?.draftItemPayload?.sds_url || line?.draftItemPayload?.sdsUrl || '';
    const lineName = lineDisplayName(line, item);

    if (!hasValue(line?.itemId || line?.itemNameSnapshot || line?.draftItemPayload?.name)) {
        pushReason(reasons, {
            kind: 'item',
            message: 'Choose an item or enter a temporary item name.',
            actionTarget: 'identity'
        });
    }

    if (!hasValue(line?.packageType) || (line?.packageType === 'other' && !hasValue(line?.packageTypeOther))) {
        pushReason(reasons, {
            kind: 'package',
            message: 'Choose how this item is packaged.',
            actionTarget: 'packageType'
        });
    }

    if (Number(line?.receivedCount || 0) <= 0) {
        pushReason(reasons, {
            kind: 'count',
            message: 'Enter how many physical units arrived.',
            actionTarget: 'receivedCount'
        });
    }

    if (Number(line?.quantityPerUnit || 0) <= 0) {
        pushReason(reasons, {
            kind: 'quantity',
            message: 'Enter the amount in each unit.',
            actionTarget: 'quantityPerUnit'
        });
    }

    if (!hasValue(line?.unit)) {
        pushReason(reasons, {
            kind: 'unit',
            message: 'Choose the measurement unit for each received item.',
            actionTarget: 'unit'
        });
    }

    if (String(line.acceptanceStatus || 'accepted') === 'quarantined') {
        pushReason(reasons, {
            kind: 'quarantine',
            message: `${lineName} will be received into quarantine until its documentation is complete.`,
            actionTarget: 'acceptance'
        });

        return { kind, validation, reasons, needsTrackedPieces };
    }

    if (kind === 'chemical' && !hasCurrentSds(item) && !isValidSdsUrl(line.sdsUrl || draftSdsUrl)) {
        pushReason(reasons, {
            kind: 'sds',
            message: 'Add a current SDS document or valid SDS link before this chemical is ready.',
            actionTarget: 'sdsUrl'
        });
    }

    if (accepted && !lineLocationId) {
        pushReason(reasons, {
            kind: 'location',
            message: 'Choose where this item will be stored.',
            actionTarget: 'targetLocationId'
        });
    } else if (accepted && lineLocationId && !locationsById[lineLocationId]) {
        pushReason(reasons, {
            kind: 'location',
            message: 'The selected storage location is no longer available.',
            actionTarget: 'targetLocationId'
        });
    }

    if (accepted && lineLabelState === 'missing') {
        pushReason(reasons, {
            kind: 'print',
            message: 'Print status needs attention before labels can be printed.',
            actionTarget: 'labelState'
        });
    }

    if (needsTrackedPieces) {
        if (units.length !== effectiveCount) {
            pushReason(reasons, {
                kind: 'labels',
                message: 'Inventory labels need to be created for each physical unit.',
                actionTarget: 'labels'
            });
        }

        if (units.some((unit) => !hasValue(unit.proposedInternalId))) {
            pushReason(reasons, {
                kind: 'label_ids',
                message: 'Each tracked unit needs a label code.',
                actionTarget: 'labels'
            });
        }

        const hasMissingUnitLocation = accepted && units.some((unit) => {
            const unitLocationId = String(unit.targetLocationId || lineLocationId).trim();
            return !unitLocationId || !locationsById[unitLocationId];
        });
        if (hasMissingUnitLocation) {
            pushReason(reasons, {
                kind: 'label_location',
                message: 'One or more tracked labels still need a valid storage location.',
                actionTarget: 'labels'
            });
        }

        const hasMissingUnitPrintState = accepted && units.some((unit) => String(unit.labelState || lineLabelState || 'verified') === 'missing');
        if (hasMissingUnitPrintState) {
            pushReason(reasons, {
                kind: 'label_print',
                message: 'One or more tracked labels are marked not ready to print.',
                actionTarget: 'labels'
            });
        }
    }

    (validation?.hardBlocks || []).forEach((issue) => {
        if (issue.includes('material master')) {
            pushReason(reasons, {
                kind: 'item',
                message: 'Finish identifying this item before it can be received.',
                actionTarget: 'identity'
            });
        }
        if (issue.includes('positive quantity')) {
            pushReason(reasons, {
                kind: 'quantity',
                message: 'Enter a valid amount for each unit.',
                actionTarget: 'quantityPerUnit'
            });
        }
        if (issue.includes('requires a unit')) {
            pushReason(reasons, {
                kind: 'unit',
                message: 'Choose the unit of measure for this line.',
                actionTarget: 'unit'
            });
        }
        if (issue.includes('unknown location')) {
            pushReason(reasons, {
                kind: 'location',
                message: 'This line points to a storage location that is no longer valid.',
                actionTarget: 'targetLocationId'
            });
        }
    });

    return { kind, validation, reasons, needsTrackedPieces };
};

export const deriveLineOperatorState = ({
    line = {},
    attentionReasons = []
}) => {
    if (String(line.acceptanceStatus || 'accepted') === 'quarantined') {
        return 'quarantined';
    }

    if (!isLineCaptureReady(line)) {
        return 'captured';
    }

    return attentionReasons.length > 0 ? 'needs_attention' : 'ready';
};

const buildSectionIssueCounts = (reasons = [], needsTrackedPieces = false) => {
    const counts = {
        identity: 0,
        requirements: 0,
        tracking: 0
    };

    reasons.forEach((reason) => {
        const section = getReceivingReasonSection(reason);
        counts[section] += 1;
    });

    if (!needsTrackedPieces) {
        counts.tracking = 0;
    }

    return counts;
};

const getNextRequiredSection = ({
    operatorState,
    sectionIssueCounts,
    needsTrackedPieces
}) => {
    if (operatorState === 'quarantined' || operatorState === 'ready') {
        return null;
    }

    if (sectionIssueCounts.identity > 0) {
        return 'identity';
    }

    if (sectionIssueCounts.requirements > 0) {
        return 'requirements';
    }

    if (needsTrackedPieces && sectionIssueCounts.tracking > 0) {
        return 'tracking';
    }

    return null;
};

const getRecommendedSurfaceMode = ({
    shipment,
    currentStep,
    headerReady
}) => {
    const status = shipment?.status || '';

    if (status === 'committed' || status === 'partially_quarantined') {
        return 'finalize';
    }

    if (!headerReady || currentStep === 'arrival') {
        return 'setup';
    }

    if (currentStep === 'review') {
        return 'review';
    }

    return 'item';
};

const getFocusedSectionFromStep = (currentStep, fallbackSection = 'identity') => {
    if (currentStep === 'verify') return 'requirements';
    if (currentStep === 'units') return 'tracking';
    return fallbackSection;
};

const buildLineSurfaceModel = ({
    line,
    item,
    index,
    itemsById,
    locationsById,
    selectedLineId
}) => {
    const { kind, reasons, validation, needsTrackedPieces } = buildLineAttentionReasons({
        line,
        item,
        itemsById,
        locationsById
    });
    const operatorState = deriveLineOperatorState({ line, attentionReasons: reasons });
    const receivedCount = Math.max(0, Number(line.receivedCount || 0));
    const sectionIssueCounts = buildSectionIssueCounts(reasons, needsTrackedPieces);
    const nextRequiredSection = getNextRequiredSection({
        operatorState,
        sectionIssueCounts,
        needsTrackedPieces
    });

    return {
        id: line.id || `line-${index + 1}`,
        position: Number(line.position || index + 1),
        displayName: lineDisplayName(line, item),
        kind,
        kindLabel: String(kind || 'chemical').replace(/\b\w/g, (character) => character.toUpperCase()),
        operatorState,
        stateLabel: getStateLabel(operatorState),
        stateTone: getStateTone(operatorState),
        displayStatus: getStateLabel(operatorState),
        displayTone: getStateTone(operatorState),
        receivedCount,
        unit: line.unit || '',
        packageType: line.packageType || 'bottle',
        packageTypeOther: line.packageTypeOther || '',
        packageSummary: `${receivedCount || 0} ${packageTypeLabel(line.packageType, receivedCount, line.packageTypeOther)}`,
        quantitySummary: Number(line.quantityPerUnit || 0) > 0
            ? `${line.quantityPerUnit} ${line.unit || 'units'} each`
            : 'Amount not set',
        needsTrackedPieces,
        attentionReasons: reasons,
        blockerCount: reasons.length,
        issueCount: reasons.length,
        firstIssue: reasons[0]?.message || null,
        isReady: operatorState === 'ready' || operatorState === 'quarantined',
        trackingSummary: buildTrackingSummary({
            line,
            reasons,
            needsTrackedPieces
        }),
        sectionIssueCounts,
        nextRequiredSection,
        visibleSections: needsTrackedPieces
            ? [...RECEIVING_ITEM_SECTION_ORDER]
            : RECEIVING_ITEM_SECTION_ORDER.filter((section) => section !== 'tracking'),
        validation,
        isSelected: line.id === selectedLineId
    };
};

export const buildReceivingWorkspaceModel = ({
    shipment = null,
    lines = [],
    itemsById = {},
    locationsById = {},
    currentStep = 'arrival',
    selectedLineId = null
}) => {
    const lineModels = (lines || []).map((line, index) => buildLineSurfaceModel({
        line,
        item: line.itemId ? itemsById[line.itemId] : null,
        index,
        itemsById,
        locationsById,
        selectedLineId
    }));

    const headerBlockers = buildHeaderBlockers(shipment);
    const headerReady = headerBlockers.length === 0;
    const capturedLines = lineModels.filter((line) => line.operatorState === 'captured');
    const attentionLines = lineModels.filter((line) => line.nextRequiredSection);
    const readyLines = lineModels.filter((line) => line.operatorState === 'ready');
    const quarantinedLines = lineModels.filter((line) => line.operatorState === 'quarantined');
    const unresolvedLines = lineModels.filter((line) => line.nextRequiredSection);
    const lineCount = lineModels.length;
    const selectedLine = lineModels.find((line) => line.id === selectedLineId)
        || unresolvedLines[0]
        || lineModels[0]
        || null;
    const canFinalize = headerReady && lineCount > 0 && attentionLines.length === 0;

    return {
        surfaceMode: getRecommendedSurfaceMode({
            shipment,
            currentStep,
            headerReady
        }),
        focusedSection: getFocusedSectionFromStep(currentStep, selectedLine?.nextRequiredSection || 'identity'),
        headerCollapsed: headerReady,
        currentStep,
        canFinalize,
        headerReady,
        headerBlockers,
        counts: {
            total: lineCount,
            captured: capturedLines.length,
            attention: attentionLines.length,
            ready: readyLines.length,
            quarantined: quarantinedLines.length
        },
        itemTabs: lineModels,
        lines: lineModels,
        attentionLines,
        readyLines,
        quarantinedLines,
        unresolvedLines,
        selectedLine,
        finalizeSummary: {
            readyCount: readyLines.length,
            attentionCount: attentionLines.length,
            quarantinedCount: quarantinedLines.length,
            blockers: [
                ...headerBlockers,
                ...attentionLines.map((line) => ({
                    id: `line-${line.id}`,
                    message: `${line.displayName}: ${line.firstIssue}`,
                    target: {
                        surfaceMode: 'item',
                        lineId: line.id,
                        focusedSection: line.nextRequiredSection || 'identity',
                        currentStep: SECTION_STEP_MAP[line.nextRequiredSection || 'identity'] || 'lines'
                    }
                }))
            ]
        }
    };
};

export const RECEIVING_SETUP_PROMPTS = [
    'setup_vendor',
    'setup_received_at',
    'setup_department'
];

export const RECEIVING_ITEM_ADDED_PROMPT = 'item_added';
export const RECEIVING_REVIEW_PROMPT = 'review_shipment';
export const RECEIVING_FINALIZE_PROMPT = 'finalize_receive';

const itemPromptHasReason = (activeLineModel, kind) => (
    (activeLineModel?.attentionReasons || []).some((reason) => reason.kind === kind)
);

const RECEIVING_ITEM_PROMPT_ORDER = [
    'item_identity',
    'item_package',
    'item_sds',
    'item_location',
    'item_print',
    'item_labels'
];

export const buildReceivingItemPromptSequence = ({
    activeLineModel = null,
    previewLine = {},
    currentPrompt = null
}) => {
    const promptSet = new Set([
        'item_identity',
        'item_package'
    ]);
    const kind = deriveLineKind(
        previewLine?.lineKind
        || previewLine?.itemCategorySnapshot
        || previewLine?.kind
        || activeLineModel?.lineKind
        || activeLineModel?.itemCategorySnapshot
        || activeLineModel?.kind
    );
    const accepted = String(previewLine?.acceptanceStatus || 'accepted') !== 'quarantined';
    const needsTrackedPieces = Boolean(activeLineModel?.needsTrackedPieces);
    const hasTrackingPrompt = Boolean(
        needsTrackedPieces
        && (activeLineModel?.attentionReasons || []).some((reason) => getReceivingReasonSection(reason) === 'tracking')
    );

    if (kind === 'chemical' && itemPromptHasReason(activeLineModel, 'sds')) {
        promptSet.add('item_sds');
    }

    if (accepted && itemPromptHasReason(activeLineModel, 'location')) {
        promptSet.add('item_location');
    }

    if (accepted && itemPromptHasReason(activeLineModel, 'print')) {
        promptSet.add('item_print');
    }

    if (hasTrackingPrompt) {
        promptSet.add('item_labels');
    }

    // Preserve the question the operator is currently answering even after their
    // latest edit makes that question complete. Navigation is confirmed by
    // Back/Next, not by the validation model changing underneath the user.
    if (currentPrompt === 'item_sds' && kind === 'chemical') {
        promptSet.add(currentPrompt);
    } else if ((currentPrompt === 'item_location' || currentPrompt === 'item_print') && accepted) {
        promptSet.add(currentPrompt);
    } else if (currentPrompt === 'item_labels' && needsTrackedPieces) {
        promptSet.add(currentPrompt);
    }

    return RECEIVING_ITEM_PROMPT_ORDER.filter((promptId) => promptSet.has(promptId));
};

const isPromptComplete = ({
    promptId,
    shipment = {},
    supplierName = '',
    previewLine = {},
    activeLineModel = null
}) => {
    switch (promptId) {
        case 'setup_vendor':
            return hasValue(shipment?.supplierId || shipment?.supplier_id) || hasValue(supplierName);
        case 'setup_received_at':
            return hasValue(shipment?.receivedAt || shipment?.received_at);
        case 'setup_department':
            return hasValue(shipment?.responsibleDepartment || shipment?.responsible_department);
        case 'setup_reference':
        case 'item_lot':
            return true;
        case 'item_identity':
            return Boolean(previewLine?.itemId || hasValue(previewLine?.itemNameSnapshot) || hasValue(previewLine?.draftItemPayload?.name));
        case 'item_package':
            return hasValue(previewLine?.packageType)
                && (previewLine?.packageType !== 'other' || hasValue(previewLine?.packageTypeOther))
                && Number(previewLine?.receivedCount || 0) > 0
                && Number(previewLine?.quantityPerUnit || 0) > 0
                && hasValue(previewLine?.unit);
        case 'item_sds':
            return !itemPromptHasReason(activeLineModel, 'sds');
        case 'item_location':
            return !itemPromptHasReason(activeLineModel, 'location');
        case 'item_print':
            return !itemPromptHasReason(activeLineModel, 'print');
        case 'item_labels':
            return !(activeLineModel?.attentionReasons || []).some((reason) => getReceivingReasonSection(reason) === 'tracking');
        case RECEIVING_ITEM_ADDED_PROMPT:
        case RECEIVING_REVIEW_PROMPT:
        case RECEIVING_FINALIZE_PROMPT:
            return true;
        default:
            return false;
    }
};

const buildPromptMeta = ({
    promptId,
    supplierName = '',
    activeLineModel = null,
    currentItemIndex = 0,
    itemCount = 0,
    blockerCount = 0
}) => {
    const itemLabel = activeLineModel?.displayName || 'New item';
    const itemProgress = itemCount > 0 ? `Item ${currentItemIndex + 1} of ${itemCount}` : 'New item';

    switch (promptId) {
        case 'setup_vendor':
            return {
                title: 'Who sent this shipment?',
                detail: 'Choose the vendor before you do anything else.',
                context: supplierName ? `Current vendor: ${supplierName}` : 'Shipment setup'
            };
        case 'setup_received_at':
            return {
                title: 'When did it arrive?',
                detail: 'Set the received time for this shipment.',
                context: supplierName || 'Shipment setup'
            };
        case 'setup_department':
            return {
                title: 'Who will own this shipment?',
                detail: 'Choose the department that will take responsibility for it.',
                context: supplierName || 'Shipment setup'
            };
        case 'item_identity':
            return {
                title: 'What item are you receiving?',
                detail: 'Choose an existing item or enter a temporary item name.',
                context: itemProgress
            };
        case 'item_package':
            return {
                title: 'What arrived?',
                detail: 'Record the package type, number of physical units, and amount in each unit.',
                context: itemLabel
            };
        case 'item_sds':
            return {
                title: 'Where is the SDS?',
                detail: 'This chemical needs a valid SDS link before it can move forward.',
                context: itemLabel
            };
        case 'item_location':
            return {
                title: 'Where will it be stored?',
                detail: 'Choose the storage location for this item.',
                context: itemLabel
            };
        case 'item_print':
            return {
                title: 'Is the print status ready?',
                detail: 'Set whether this item is ready to print labels.',
                context: itemLabel
            };
        case 'item_labels':
            return {
                title: 'Do these labels look right?',
                detail: 'Only review tracked labels if something still needs attention.',
                context: itemLabel
            };
        case RECEIVING_ITEM_ADDED_PROMPT:
            return {
                title: 'Item added',
                detail: 'This item is saved. Add the next item or move to shipment review.',
                context: itemLabel
            };
        case RECEIVING_REVIEW_PROMPT:
            return {
                title: 'Review this shipment',
                detail: blockerCount > 0
                    ? 'There is still work left before this shipment can be received.'
                    : 'Everything is ready. Review the items before you finish.',
                context: supplierName || 'Shipment review'
            };
        case RECEIVING_FINALIZE_PROMPT:
            return {
                title: 'Receive and print',
                detail: 'This is the final confirmation before the shipment is committed.',
                context: supplierName || 'Finish shipment'
            };
        default:
            return {
                title: 'Receiving',
                detail: '',
                context: ''
            };
    }
};

export const buildReceivingWizardState = ({
    flowMode = 'setup',
    currentPrompt = null,
    shipment = {},
    supplierName = '',
    workspaceModel = {},
    activeLineModel = null,
    previewLine = {},
    isCreatingLine = false
}) => {
    const itemIdsInOrder = (workspaceModel?.itemTabs || []).map((line) => line.id);
    const currentItemIndex = activeLineModel?.id
        ? Math.max(0, itemIdsInOrder.indexOf(activeLineModel.id))
        : Math.max(0, itemIdsInOrder.length - 1);
    let promptIds = RECEIVING_SETUP_PROMPTS;

    if (flowMode === 'item') {
        promptIds = buildReceivingItemPromptSequence({
            activeLineModel,
            previewLine,
            currentPrompt
        });
    } else if (flowMode === 'checkpoint') {
        promptIds = [RECEIVING_ITEM_ADDED_PROMPT];
    } else if (flowMode === 'review') {
        promptIds = [RECEIVING_REVIEW_PROMPT];
    } else if (flowMode === 'finalize') {
        promptIds = [RECEIVING_FINALIZE_PROMPT];
    }

    const defaultPrompt = promptIds.find((promptId) => !isPromptComplete({
        promptId,
        shipment,
        supplierName,
        previewLine,
        activeLineModel
    })) || promptIds[0];
    const resolvedPrompt = promptIds.includes(currentPrompt) ? currentPrompt : defaultPrompt;
    const promptIndex = Math.max(0, promptIds.indexOf(resolvedPrompt));
    const previousPrompt = promptIds[promptIndex - 1] || null;
    const nextPrompt = promptIds[promptIndex + 1] || null;
    const promptMeta = buildPromptMeta({
        promptId: resolvedPrompt,
        supplierName,
        activeLineModel,
        currentItemIndex,
        itemCount: itemIdsInOrder.length,
        blockerCount: workspaceModel?.finalizeSummary?.blockers?.length || 0
    });

    return {
        flowMode,
        currentPrompt: resolvedPrompt,
        promptIds,
        promptIndex,
        promptCount: promptIds.length,
        previousPrompt,
        nextPrompt,
        canAdvance: isPromptComplete({
            promptId: resolvedPrompt,
            shipment,
            supplierName,
            previewLine,
            activeLineModel
        }),
        currentItemIndex,
        itemIdsInOrder,
        promptTitle: promptMeta.title,
        promptDetail: promptMeta.detail,
        promptContext: promptMeta.context,
        activeLineModel,
        reviewItems: workspaceModel?.itemTabs || [],
        reviewBlockers: workspaceModel?.finalizeSummary?.blockers || [],
        isCreatingLine
    };
};

const getVendorStatus = ({ shipment, workspaceModel }) => {
    if (shipment?.status === 'committed' || shipment?.status === 'partially_quarantined') {
        return {
            label: 'Received',
            tone: 'success'
        };
    }

    if (!workspaceModel?.headerReady) {
        return {
            label: 'Setup needed',
            tone: 'warning'
        };
    }

    if (workspaceModel?.canFinalize) {
        return {
            label: 'Ready',
            tone: 'success'
        };
    }

    return {
        label: 'Needs attention',
        tone: 'warning'
    };
};

export const buildReceivingSessionModel = ({
    shipments = [],
    workspaceModelsById = {},
    activeShipmentId = null
}) => {
    const vendorChips = (shipments || []).map((shipment, index) => {
        const workspaceModel = workspaceModelsById[shipment.id] || buildReceivingWorkspaceModel({
            shipment,
            lines: shipment.lines || []
        });
        const supplierName = shipment?.supplier?.name || `Vendor ${index + 1}`;
        const status = getVendorStatus({ shipment, workspaceModel });
        const blockerCount = workspaceModel.finalizeSummary?.blockers?.length || 0;
        const issueCount = Math.max(
            blockerCount,
            workspaceModel.counts?.attention || 0,
            workspaceModel.headerBlockers?.length || 0
        );

        return {
            shipmentId: shipment.id,
            supplierName,
            displayName: supplierName,
            statusLabel: status.label,
            statusTone: status.tone,
            issueCount,
            firstIssue: workspaceModel.headerBlockers?.[0]?.message
                || workspaceModel.attentionLines?.[0]?.firstIssue
                || null,
            isReady: Boolean(workspaceModel.canFinalize),
            isActive: shipment.id === activeShipmentId,
            target: {
                shipmentId: shipment.id,
                surfaceMode: workspaceModel.surfaceMode,
                focusedSection: workspaceModel.focusedSection,
                lineId: workspaceModel.selectedLine?.id || null
            }
        };
    });

    const blockers = vendorChips.flatMap((tab) => {
        const workspaceModel = workspaceModelsById[tab.shipmentId];
        return (workspaceModel?.finalizeSummary?.blockers || []).map((blocker, blockerIndex) => ({
            ...blocker,
            id: `${tab.shipmentId}-${blocker.id || blockerIndex}`,
            message: `${tab.supplierName}: ${blocker.message}`,
            target: {
                ...blocker.target,
                shipmentId: tab.shipmentId
            }
        }));
    });

    return {
        sessionShipmentIds: vendorChips.map((tab) => tab.shipmentId),
        activeVendorId: activeShipmentId || vendorChips[0]?.shipmentId || null,
        vendorChips,
        intakeSummary: {
            vendorCount: vendorChips.length,
            readyVendorCount: vendorChips.filter((tab) => tab.isReady).length,
            attentionVendorCount: vendorChips.filter((tab) => tab.issueCount > 0 || !tab.isReady).length
        },
        finishSummary: {
            readyCount: vendorChips.filter((tab) => tab.isReady).length,
            attentionCount: vendorChips.filter((tab) => !tab.isReady).length,
            quarantinedCount: Object.values(workspaceModelsById).reduce(
                (total, workspaceModel) => total + Number(workspaceModel?.counts?.quarantined || 0),
                0
            ),
            blockers
        },
        canFinalize: vendorChips.length > 0 && vendorChips.every((tab) => tab.isReady),
        vendorTabs: vendorChips,
        vendorCount: vendorChips.length,
        readyVendorCount: vendorChips.filter((tab) => tab.isReady).length,
        attentionVendorCount: vendorChips.filter((tab) => tab.issueCount > 0 || !tab.isReady).length,
        finalizeSummary: {
            readyCount: vendorChips.filter((tab) => tab.isReady).length,
            attentionCount: vendorChips.filter((tab) => !tab.isReady).length,
            quarantinedCount: Object.values(workspaceModelsById).reduce(
                (total, workspaceModel) => total + Number(workspaceModel?.counts?.quarantined || 0),
                0
            ),
            blockers
        },
        activeSessionShipmentId: activeShipmentId || vendorChips[0]?.shipmentId || null
    };
};
