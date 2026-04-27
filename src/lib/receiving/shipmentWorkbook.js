import { deriveLineKind } from './itemCategories';

export { deriveLineKind } from './itemCategories';

export const formatDateToken = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
};

export const isValidSdsUrl = (value) => {
    const text = String(value || '').trim();
    if (!text) return false;

    try {
        const parsed = new URL(text);
        return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
    } catch {
        return false;
    }
};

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

export const buildInternalIds = ({ prefix, start, count }) => {
    const safePrefix = String(prefix || `REC-${formatDateToken()}`).trim() || `REC-${formatDateToken()}`;
    const safeStart = Number(start) > 0 ? Number(start) : 1;
    const total = Math.max(1, Number(count) || 1);
    return Array.from({ length: total }, (_, index) => {
        const seq = String(safeStart + index).padStart(3, '0');
        return `${safePrefix}-${seq}`;
    });
};

export const buildUnitDrafts = ({
    prefix,
    start = 1,
    count = 1,
    existingUnits = [],
    defaultLocationId = '',
    defaultLabelState = 'verified',
    defaultConditionState = 'new'
}) => {
    const ids = buildInternalIds({ prefix, start, count });
    return ids.map((internalId, index) => {
        const existing = existingUnits.find((unit) => Number(unit.sequence) === index + 1) || existingUnits[index] || {};
        return {
            id: existing.id || null,
            sequence: index + 1,
            proposedInternalId: existing.proposedInternalId || internalId,
            serialNumber: existing.serialNumber || '',
            labelState: existing.labelState || defaultLabelState,
            conditionState: existing.conditionState || defaultConditionState,
            targetLocationId: existing.targetLocationId || defaultLocationId,
            status: existing.status || 'draft',
            resultingLotId: existing.resultingLotId || null,
            resultingContainerId: existing.resultingContainerId || null
        };
    });
};

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getNextInternalStart = ({
    prefix,
    lines = [],
    itemsById = {},
    excludeLineId = null,
    fallbackStart = 1
} = {}) => {
    const safePrefix = String(prefix || '').trim();
    const safeFallbackStart = Number(fallbackStart) > 0 ? Number(fallbackStart) : 1;
    if (!safePrefix) return safeFallbackStart;

    const idPattern = new RegExp(`^${escapeRegExp(safePrefix)}-(\\d+)$`);
    const normalizedLines = Array.isArray(lines) ? lines : [];
    let maxSequence = safeFallbackStart - 1;

    normalizedLines.forEach((line) => {
        if (!line || typeof line !== 'object') return;
        if (excludeLineId && line?.id === excludeLineId) return;
        const item = line?.itemId ? itemsById[line.itemId] : null;
        if (!lineRequiresTrackedPieces(line, item)) return;

        (Array.isArray(line.units) ? line.units : []).forEach((unit) => {
            if (!unit || typeof unit !== 'object') return;
            const internalId = String(unit.proposedInternalId || '').trim();
            const match = internalId.match(idPattern);
            if (!match) return;

            const sequence = Number(match[1]);
            if (Number.isFinite(sequence)) {
                maxSequence = Math.max(maxSequence, sequence);
            }
        });
    });

    return Math.max(safeFallbackStart, maxSequence + 1);
};

const isChemicalLine = (line, item) => {
    return deriveLineKind(line?.lineKind || line?.itemCategorySnapshot || item?.category) === 'chemical';
};

export const lineRequiresTrackedPieces = (line, item) => {
    const kind = deriveLineKind(line?.lineKind || line?.itemCategorySnapshot || item?.category);
    return kind !== 'disposable';
};

export const lineDisplayName = (line, item) => line?.itemNameSnapshot || item?.name || line?.draftItemPayload?.name || 'Untitled line';

const hasValue = (value) => Boolean(String(value || '').trim());

export const validateShipmentDraft = ({
    shipment,
    lines = [],
    itemsById = {},
    locationsById = {},
    requireShipmentReadiness = false,
    existingInternalIds = []
}) => {
    const hardBlocks = [];
    const warnings = [];
    const internalIds = new Set();
    const knownInternalIds = new Set(
        (existingInternalIds || [])
            .map((value) => String(value || '').trim())
            .filter(Boolean)
    );
    let labelCount = 0;
    let chemicalCount = 0;
    let quarantineCount = 0;

    if (!shipment?.id) {
        hardBlocks.push('Shipment draft is missing.');
    }

    if (requireShipmentReadiness) {
        if (!hasValue(shipment?.supplierId || shipment?.supplier_id)) {
            hardBlocks.push('Choose a supplier before receiving.');
        }

        if (!hasValue(shipment?.receivedAt || shipment?.received_at)) {
            hardBlocks.push('Set the received-at time before receiving.');
        }

        if (!hasValue(shipment?.responsibleDepartment || shipment?.responsible_department)) {
            hardBlocks.push('Choose a responsible department before receiving.');
        }
    }

    if (!lines.length) {
        hardBlocks.push('Add at least one shipment line before receiving.');
    }

    lines.forEach((line, lineIndex) => {
        const item = line.itemId ? itemsById[line.itemId] : null;
        const displayName = lineDisplayName(line, item);
        const isChemical = isChemicalLine(line, item);
        const units = Array.isArray(line.units) ? line.units : [];
        const effectiveCount = Number(line.receivedCount || 0);
        const quantityPerUnit = Number(line.quantityPerUnit || 0);
        const lineLocation = line.targetLocationId || '';
        const lineLabelState = line.labelState || 'verified';
        const draftItemSds = line?.draftItemPayload?.sds_url || line?.draftItemPayload?.sdsUrl || '';
        const needsTrackedPieces = lineRequiresTrackedPieces(line, item);

        if (!line.itemId && !line?.draftItemPayload?.name) {
            hardBlocks.push(`Line ${lineIndex + 1} is missing a material master or inline item draft.`);
        }

        if (effectiveCount < 1) {
            hardBlocks.push(`${displayName} must include at least one physical unit.`);
        }

        if (quantityPerUnit <= 0) {
            hardBlocks.push(`${displayName} requires a positive quantity per unit.`);
        }

        if (!String(line.unit || '').trim()) {
            hardBlocks.push(`${displayName} requires a unit.`);
        }

        if (isChemical) {
            chemicalCount += 1;
        }

        if (line.acceptanceStatus === 'quarantined') {
            quarantineCount += 1;
            warnings.push(`${displayName} will be committed into quarantine without active storage placement.`);
        }

        if (
            isChemical
            && line.acceptanceStatus === 'accepted'
            && !hasCurrentSds(item)
            && !isValidSdsUrl(line.sdsUrl || draftItemSds)
        ) {
            hardBlocks.push(`${displayName} requires a current SDS document or a valid SDS URL before receipt.`);
        }

        if (line.acceptanceStatus === 'accepted' && !needsTrackedPieces) {
            if (!lineLocation) {
                hardBlocks.push(`${displayName} requires a storage assignment.`);
            } else if (!locationsById[lineLocation]) {
                hardBlocks.push(`${displayName} points to an unknown location.`);
            }

            if (!lineLabelState || lineLabelState === 'missing') {
                hardBlocks.push(`${displayName} requires a printable label state.`);
            }
        }

        if (!needsTrackedPieces) {
            labelCount += 1;
            return;
        }

        if (units.length !== effectiveCount) {
            hardBlocks.push(`${displayName} has ${units.length} unit rows but count is ${effectiveCount}.`);
        }

        units.forEach((unit, unitIndex) => {
            labelCount += 1;
            const unitLocationId = unit.targetLocationId || lineLocation;
            const effectiveLabelState = unit.labelState || lineLabelState;
            const internalId = String(unit.proposedInternalId || '').trim();

            if (!internalId) {
                hardBlocks.push(`${displayName} unit ${unitIndex + 1} is missing an internal ID.`);
            } else if (knownInternalIds.has(internalId)) {
                hardBlocks.push(`Internal ID ${internalId} already exists in inventory.`);
            } else if (internalIds.has(internalId)) {
                hardBlocks.push(`Internal ID ${internalId} is duplicated in this shipment.`);
            } else {
                internalIds.add(internalId);
            }

            if (line.acceptanceStatus === 'accepted') {
                if (!unitLocationId) {
                    hardBlocks.push(`${displayName} unit ${unitIndex + 1} requires a storage assignment.`);
                } else if (!locationsById[unitLocationId]) {
                    hardBlocks.push(`${displayName} unit ${unitIndex + 1} points to an unknown location.`);
                }

                if (!effectiveLabelState || effectiveLabelState === 'missing') {
                    hardBlocks.push(`${displayName} unit ${unitIndex + 1} requires a printable label state.`);
                }
            }
        });
    });

    return {
        hardBlocks,
        warnings,
        summary: {
            lineCount: lines.length,
            unitCount: lines.reduce((total, line) => total + Number(line.receivedCount || 0), 0),
            labelCount,
            chemicalCount,
            quarantineCount
        }
    };
};

export const getShipmentStepStates = ({ shipment, lines = [], validation }) => {
    const currentStep = shipment?.currentStep || shipment?.current_step || 'arrival';
    const lineCount = lines.length;
    const hardBlocks = validation?.hardBlocks || [];
    const warnings = validation?.warnings || [];
    const hasReviewBlockers = hardBlocks.length > 0;
    const hasReviewWarnings = warnings.length > 0;
    const arrivalComplete = Boolean(
        shipment
        && (shipment.supplierId || shipment.supplier_id)
        && (shipment.receivedAt || shipment.received_at)
        && (shipment.responsibleDepartment || shipment.responsible_department)
    );

    const hasVerificationIssues = hardBlocks.some((issue) =>
        issue.includes('SDS')
        || issue.includes('positive quantity')
        || issue.includes('requires a unit')
        || issue.includes('material master')
    );
    const hasTrackedItems = lines.some((line) => lineRequiresTrackedPieces(line));

    const hasUnitIssues = hardBlocks.some((issue) =>
        issue.includes('unit rows')
        || issue.includes('internal ID')
        || issue.includes('storage assignment')
        || issue.includes('printable label state')
        || issue.includes('unknown location')
    );

    const result = {
        arrival: arrivalComplete ? 'complete' : currentStep === 'arrival' ? 'active' : 'needs_input',
        lines: lineCount > 0 ? 'complete' : currentStep === 'lines' ? 'active' : 'needs_input',
        verify: lineCount === 0
            ? 'needs_input'
            : hasVerificationIssues || hasReviewWarnings
                ? currentStep === 'verify' ? 'active' : 'blocked'
                : currentStep === 'verify'
                    ? 'active'
                    : 'complete',
        units: lineCount === 0
            ? 'needs_input'
            : !hasTrackedItems
                ? currentStep === 'units' ? 'complete' : 'complete'
                : hasUnitIssues
                ? currentStep === 'units' ? 'active' : 'blocked'
                : currentStep === 'units'
                    ? 'active'
                    : 'complete',
        review: lineCount === 0
            ? 'needs_input'
            : shipment?.status === 'committed' || shipment?.status === 'partially_quarantined'
                ? 'complete'
                : currentStep === 'review'
                    ? hasReviewBlockers ? 'blocked' : 'ready'
                    : hasReviewBlockers
                        ? 'blocked'
                        : 'ready'
    };

    return result;
};

export const buildReviewChecklist = ({ shipment, lines = [], validation }) => {
    const stepStates = getShipmentStepStates({ shipment, lines, validation });
    const checklist = [
        {
            id: 'arrival',
            label: 'Arrival record is complete',
            state: stepStates.arrival === 'complete' ? 'ready' : 'pending',
        },
        {
            id: 'lines',
            label: 'Shipment items are defined',
            state: stepStates.lines === 'complete' ? 'ready' : 'pending',
        },
        {
            id: 'verify',
            label: 'Safety and receipt verification is resolved',
            state: stepStates.verify === 'complete' ? 'ready' : stepStates.verify === 'blocked' ? 'blocked' : 'pending',
        },
        {
            id: 'units',
            label: 'Tracked pieces are ready when required',
            state: stepStates.units === 'complete' ? 'ready' : stepStates.units === 'blocked' ? 'blocked' : 'pending',
        },
        {
            id: 'review',
            label: 'Shipment is ready to receive and print',
            state: stepStates.review === 'ready' || stepStates.review === 'complete' ? 'ready' : stepStates.review === 'blocked' ? 'blocked' : 'pending',
        }
    ];

    return checklist;
};
