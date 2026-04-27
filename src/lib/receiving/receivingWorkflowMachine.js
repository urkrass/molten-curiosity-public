import {
    deriveLineKind,
    isValidSdsUrl,
    lineDisplayName,
    lineRequiresTrackedPieces
} from './shipmentWorkbook';

export const RECEIVING_OPERATOR_PHASE_ORDER = ['setup', 'items', 'requirements', 'finalize'];

export const RECEIVING_OPERATOR_PHASE_META = {
    setup: { title: 'Shipment setup' },
    items: { title: 'Items' },
    requirements: { title: 'Requirements' },
    finalize: { title: 'Finalize shipment' }
};

const createPrompt = ({ id, label, title, complete, body = '' }) => ({
    id,
    label,
    title,
    body,
    complete
});

const STEP_TO_PHASE = {
    arrival: 'setup',
    lines: 'items',
    verify: 'requirements',
    units: 'requirements',
    review: 'finalize'
};

const PHASE_TO_PRIMARY_STEP = {
    setup: 'arrival',
    items: 'lines',
    requirements: 'verify',
    finalize: 'review'
};

const VALIDATION_RULES = {
    safety: [/SDS/i, /positive quantity/i, /requires a unit/i, /material master/i],
    tracking: [/unit rows/i, /internal ID/i, /storage assignment/i, /unknown location/i, /printable label state/i]
};

const lineNeedsLocation = (line = {}) => String(line.acceptanceStatus || 'accepted') === 'accepted' && !String(line.targetLocationId || '').trim();
const lineNeedsPrintableState = (line = {}) => String(line.acceptanceStatus || 'accepted') === 'accepted' && String(line.labelState || 'verified') === 'missing';

const hasMatchingIssue = (issues = [], patterns = []) => patterns.some((pattern) => issues.some((issue) => pattern.test(issue)));
const hasValue = (value) => Boolean(String(value || '').trim());

export const getNextRequirementStep = (requirementProfile) => {
    if (requirementProfile.needsSafetyChecks) return 'verify';
    if (requirementProfile.needsTracking) return 'units';
    return 'review';
};

export const getNextStepAfterChecks = (requirementProfile) => (
    requirementProfile.needsTracking ? 'units' : 'review'
);

const isItemEntryComplete = (line = null) => Boolean(
    line
    && (line.itemId || hasValue(line.itemNameSnapshot) || hasValue(line?.draftItemPayload?.name))
    && Number(line.receivedCount || 0) > 0
    && Number(line.quantityPerUnit || 0) > 0
    && hasValue(line.unit)
);

export const resolveStepForFocusedItem = ({
    line = null,
    item = null,
    lineValidation = null
}) => {
    if (!isItemEntryComplete(line)) return 'lines';

    const requirementProfile = buildRequirementProfile({ line, item, lineValidation });
    return getNextRequirementStep(requirementProfile);
};

const buildArrivalTask = ({ shipmentDraft, hasSupplierSelection }) => ({
    id: 'arrival',
    prompts: [
        createPrompt({ id: 'supplier', label: 'Supplier', title: 'Choose the shipment supplier', complete: hasSupplierSelection }),
        createPrompt({
            id: 'details',
            label: 'Details',
            title: 'Complete the delivery details',
            complete: hasValue(shipmentDraft.receivedAt)
                && hasValue(shipmentDraft.responsibleDepartment)
        })
    ],
    detailsLabel: 'Notes',
    showPromptProgress: true
});

const buildItemsTask = ({ itemEntryMode, lineDraft, inlineItemDraft, selectedLineId, requirementProfile }) => {
    const hasSelectedMaterial = Boolean(
        lineDraft.itemId
        || hasValue(lineDraft.itemNameSnapshot)
        || hasValue(inlineItemDraft.name)
    );

    if (itemEntryMode === 'roster') {
        return {
            id: 'lines',
            mode: 'roster',
            modeOptions: [
                { value: 'current-item', label: 'Current item' },
                { value: 'roster', label: 'Shipment roster' }
            ],
            prompts: [createPrompt({ id: 'roster', label: 'Roster', title: 'Review the shipment roster', complete: true })],
            detailsLabel: 'Item details',
            showPromptProgress: false,
            nextStepAfterItem: getNextRequirementStep(requirementProfile)
        };
    }

    return {
        id: 'lines',
        mode: 'current-item',
        modeOptions: [
            { value: 'current-item', label: 'Current item' },
            { value: 'roster', label: 'Shipment roster' }
        ],
        prompts: [
            createPrompt({ id: 'material', label: 'Item', title: 'Pick or create the shipment item', complete: hasSelectedMaterial }),
            createPrompt({
                id: 'count',
                label: 'Units',
                title: 'How many units arrived?',
                complete: Number(lineDraft.receivedCount || 0) > 0
                    && hasValue(lineDraft.packageType || 'bottle')
                    && (lineDraft.packageType !== 'other' || hasValue(lineDraft.packageTypeOther))
            }),
            createPrompt({ id: 'quantity', label: 'Amount', title: 'How much is in each unit?', complete: Number(lineDraft.quantityPerUnit || 0) > 0 }),
            createPrompt({ id: 'unit', label: 'Measure', title: 'Choose the measurement unit', complete: hasValue(lineDraft.unit) }),
            createPrompt({ id: 'confirm', label: 'Confirm', title: 'Confirm this shipment item', complete: Boolean(selectedLineId) })
        ],
        detailsLabel: 'Item details',
        showPromptProgress: true,
        nextStepAfterItem: getNextRequirementStep(requirementProfile)
    };
};

const buildVerifyTask = ({ lineDraft, currentLineKind }) => {
    const isChemical = deriveLineKind(currentLineKind) === 'chemical';
    const isQuarantined = String(lineDraft.acceptanceStatus || 'accepted') === 'quarantined';
    const prompts = [
        createPrompt({
            id: 'acceptance',
            label: isChemical ? 'SDS' : 'Acceptance',
            title: isChemical ? 'Confirm SDS or quarantine this item' : 'Can this item be accepted?',
            complete: isChemical
                ? isQuarantined || (String(lineDraft.acceptanceStatus || 'accepted') === 'accepted' && isValidSdsUrl(lineDraft.sdsUrl))
                : Boolean(lineDraft.acceptanceStatus)
        })
    ];

    if (!isChemical && !isQuarantined) {
        prompts.push(createPrompt({
            id: 'sds',
            label: 'Packaging',
            title: 'Capture packaging context',
            complete: hasValue(lineDraft.packaging)
        }));
    }

    if (!isQuarantined) {
        prompts.push(
            createPrompt({ id: 'location', label: 'Location', title: 'Assign a storage destination', complete: lineDraft.acceptanceStatus !== 'accepted' || hasValue(lineDraft.targetLocationId) }),
            createPrompt({ id: 'label', label: 'Print', title: 'Confirm print readiness', complete: lineDraft.acceptanceStatus !== 'accepted' || String(lineDraft.labelState || 'verified') !== 'missing' })
        );
    }

    return {
        id: 'verify',
        prompts,
        detailsLabel: 'Inspection details',
        showPromptProgress: true,
        nextStepAfterChecks: null
    };
};

const buildTrackingTask = ({ lineDraft, currentLineKind, unitDrafts }) => {
    const kind = deriveLineKind(currentLineKind || lineDraft?.lineKind || lineDraft?.itemCategorySnapshot);
    const needsTracking = kind !== 'disposable';

    return {
        id: 'units',
        prompts: [
            createPrompt({
                id: 'create',
                label: 'Create labels',
                title: needsTracking ? 'Create inventory labels' : 'No tracking needed',
                complete: !needsTracking || unitDrafts.length > 0
            }),
            createPrompt({
                id: 'review',
                label: 'Review labels',
                title: needsTracking ? 'Review labels' : 'Continue to review',
                complete: !needsTracking || unitDrafts.length > 0
            })
        ],
        detailsLabel: 'Labels',
        showPromptProgress: true
    };
};

const buildFinalizeTask = ({ shipmentDraft, hardBlocks, warnings }) => ({
    id: 'review',
    prompts: [
        createPrompt({ id: 'issues', label: 'Checks', title: hardBlocks > 0 ? 'Resolve the current blocker' : 'Review current readiness', complete: hardBlocks === 0 }),
        createPrompt({ id: 'commit', label: 'Commit', title: 'Receive and print', complete: hardBlocks === 0 })
    ],
    detailsLabel: 'Preview labels',
    showPromptProgress: true,
    warningCount: warnings
});

const getTaskKindForStep = (currentStep, itemEntryMode) => {
    if (currentStep === 'arrival') return 'setup';
    if (currentStep === 'lines') return itemEntryMode === 'roster' ? 'shipment_roster' : 'item_entry';
    if (currentStep === 'verify') return 'requirement_check';
    if (currentStep === 'units') return 'tracking';
    return 'finalization';
};

const getTaskScopeForStep = (currentStep) => (
    currentStep === 'arrival' || currentStep === 'review' ? 'shipment' : 'item'
);

const buildAllowedActions = ({ currentStep, requirementProfile, itemEntryMode, isCompletedShipment, canFinalize, focusedItemId }) => {
    if (isCompletedShipment) return ['reprint'];

    if (currentStep === 'arrival') return ['save_header'];
    if (currentStep === 'lines') {
        return itemEntryMode === 'roster'
            ? ['open_item', 'switch_to_current_item']
            : focusedItemId
                ? ['confirm_item', 'review_roster', 'add_another_item', 'continue']
                : ['start_item', 'switch_to_roster'];
    }
    if (currentStep === 'verify') {
        return requirementProfile.needsTracking ? ['resolve_requirement', 'continue_to_tracking'] : ['resolve_requirement', 'continue_to_finalize'];
    }
    if (currentStep === 'units') return ['generate_tracking', 'edit_tracked_piece', 'continue_to_finalize'];
    return canFinalize ? ['receive_and_print'] : ['resolve_blockers'];
};

export const getVisiblePhaseForStep = (step) => STEP_TO_PHASE[step] || 'setup';

export const buildRequirementProfile = ({
    line = null,
    item = null,
    lineValidation = null
}) => {
    if (!line) {
        return {
            kind: 'none',
            needsSafetyChecks: false,
            needsTracking: false,
            currentAction: 'none',
            availableNextActions: []
        };
    }

    const hardBlocks = lineValidation?.hardBlocks || [];
    const kind = deriveLineKind(line?.lineKind || line?.itemCategorySnapshot || item?.category);
    const needsSafetyChecks = kind === 'chemical'
        || lineNeedsLocation(line)
        || lineNeedsPrintableState(line)
        || hasMatchingIssue(hardBlocks, VALIDATION_RULES.safety);
    const needsTracking = lineRequiresTrackedPieces(line, item)
        || hasMatchingIssue(hardBlocks, VALIDATION_RULES.tracking);
    const availableNextActions = [];

    if (needsSafetyChecks) availableNextActions.push('checks');
    if (needsTracking) availableNextActions.push('tracking');

    return {
        kind,
        needsSafetyChecks,
        needsTracking,
        currentAction: availableNextActions[0] || 'none',
        availableNextActions
    };
};

export const resolveWorkflowStepForPhase = ({ phaseId, workflowState }) => {
    if (phaseId === 'setup') {
        return 'arrival';
    }

    if (phaseId === 'items') {
        if (!workflowState.activeWorkTarget.itemId) return 'lines';
        return 'lines';
    }

    if (phaseId === 'requirements') {
        if (!workflowState.activeWorkTarget.itemId) return 'lines';
        return getNextRequirementStep(workflowState.activeWorkTarget.requirementProfile);
    }

    if (phaseId === 'finalize') {
        return workflowState.activeWorkTarget.itemId ? 'review' : 'lines';
    }

    return PHASE_TO_PRIMARY_STEP[phaseId] || workflowState.currentInternalStep || 'arrival';
};

export const getWorkflowPrimaryActionModel = ({ workflowState, isMutating = false, isCompletedShipment = false }) => {
    if (isCompletedShipment) {
        return { id: 'reprint', label: 'Reprint labels', disabled: isMutating };
    }

    switch (workflowState.currentInternalStep) {
        case 'arrival':
            return {
                id: 'save-header',
                label: 'Continue to items',
                disabled: isMutating || !workflowState.activeTask.view.prompts.every((prompt) => prompt.complete)
            };
        case 'lines':
            if (workflowState.itemEntryMode === 'roster') {
                return workflowState.activeWorkTarget.itemId
                    ? { id: 'open-line', label: 'Open selected line', disabled: isMutating }
                    : { id: 'add-line', label: 'Add first item', disabled: isMutating };
            }
            return {
                id: 'continue-to-requirements',
                label: 'Continue to requirements',
                disabled: isMutating
                    || !workflowState.activeWorkTarget.itemId
                    || !workflowState.activeTask.view.prompts.every((prompt) => prompt.complete)
            };
        case 'verify':
            return {
                id: workflowState.activeWorkTarget.requirementProfile.needsTracking ? 'continue-to-tracking' : 'continue-to-finalize',
                label: workflowState.activeWorkTarget.requirementProfile.needsTracking ? 'Continue to tracking' : 'Continue to finalize',
                disabled: isMutating
                    || !workflowState.activeWorkTarget.itemId
                    || !workflowState.activeTask.view.prompts.every((prompt) => prompt.complete)
            };
        case 'units':
            return { id: 'continue-to-finalize', label: 'Continue to finalize', disabled: isMutating || !workflowState.activeWorkTarget.itemId };
        case 'review':
        default:
            return { id: 'receive-print', label: 'Receive and print', disabled: isMutating || !workflowState.canFinalize };
    }
};

export const getWorkflowSecondaryActionModel = ({ workflowState, hasActiveShipment, isCompletedShipment = false }) => {
    if (!hasActiveShipment || isCompletedShipment) return null;
    if (workflowState.currentInternalStep === 'arrival') {
        return { id: 'back-to-hangar', label: 'Back to hangar' };
    }
    if (workflowState.currentInternalStep === 'lines' && workflowState.itemEntryMode === 'roster') {
        return { id: 'back-to-hangar', label: 'Back to hangar' };
    }
    if (['items', 'requirements'].includes(workflowState.currentPhase)) {
        return { id: 'back-to-roster', label: 'Back to roster' };
    }

    const currentPhaseIndex = RECEIVING_OPERATOR_PHASE_ORDER.indexOf(workflowState.currentPhase);
    const previousPhaseId = RECEIVING_OPERATOR_PHASE_ORDER[Math.max(0, currentPhaseIndex - 1)];
    return {
        id: 'back',
        label: 'Back',
        phaseId: previousPhaseId
    };
};

export const buildReceivingWorkflowState = ({
    shipment = null,
    currentStep = 'arrival',
    stepStates = {},
    lines = [],
    selectedLineId = null,
    selectedLine = null,
    itemsById = {},
    lineValidation = null,
    shipmentValidation = null,
    itemEntryMode = 'current-item',
    isCompletedShipment = false,
    shipmentDraft = {},
    lineDraft = {},
    inlineItemDraft = {},
    unitDrafts = [],
    hasSupplierSelection = false,
    currentLineKind = '',
    reviewChecklist = []
}) => {
    const currentPhase = getVisiblePhaseForStep(currentStep);
    const focusedLine = selectedLine || lines.find((line) => line.id === selectedLineId) || lines[0] || null;
    const focusedItem = focusedLine?.itemId ? itemsById[focusedLine.itemId] : null;
    const requirementProfile = buildRequirementProfile({ line: focusedLine, item: focusedItem, lineValidation });
    const lineCount = lines.length;

    const phases = RECEIVING_OPERATOR_PHASE_ORDER.map((phaseId, index) => {
        let status = 'needs_input';

        if (phaseId === 'setup') {
            status = currentPhase === 'setup'
                ? 'active'
                : stepStates.arrival === 'complete'
                    ? 'complete'
                    : stepStates.arrival || 'needs_input';
        } else if (phaseId === 'items') {
            status = currentPhase === 'items'
                ? 'active'
                : lineCount > 0
                    ? 'complete'
                    : stepStates.lines || 'needs_input';
        } else if (phaseId === 'requirements') {
            if (!lineCount) {
                status = 'needs_input';
            } else if (!requirementProfile.needsSafetyChecks && !requirementProfile.needsTracking) {
                status = currentPhase === 'finalize' || isCompletedShipment ? 'complete' : 'ready';
            } else if (currentPhase === 'requirements') {
                status = 'active';
            } else if (stepStates.verify === 'blocked' || stepStates.units === 'blocked') {
                status = 'blocked';
            } else {
                status = 'ready';
            }
        } else if (phaseId === 'finalize') {
            status = currentPhase === 'finalize'
                ? (stepStates.review === 'blocked' ? 'blocked' : 'active')
                : isCompletedShipment
                    ? 'complete'
                    : stepStates.review || 'needs_input';
        }

        return {
            id: phaseId,
            phaseNumber: index + 1,
            title: RECEIVING_OPERATOR_PHASE_META[phaseId].title,
            status,
            isCurrent: currentPhase === phaseId
        };
    });

    const activeWorkTarget = {
        shipmentId: shipment?.id || null,
        itemId: focusedLine?.id || null,
        itemName: focusedLine ? lineDisplayName(focusedLine, focusedItem) : '',
        itemKind: requirementProfile.kind,
        requirementProfile,
        currentAction: currentStep === 'units'
            ? 'tracking'
            : currentStep === 'verify'
                ? 'checks'
                : requirementProfile.currentAction,
        availableNextActions: requirementProfile.availableNextActions
    };

    const canFinalize = !((shipmentValidation?.hardBlocks || []).length > 0) && !isCompletedShipment;
    const hardBlockCount = (shipmentValidation?.hardBlocks || []).length;
    const warningCount = (shipmentValidation?.warnings || []).length;

    let activeTaskView;
    if (currentStep === 'arrival') {
        activeTaskView = buildArrivalTask({ shipmentDraft, hasSupplierSelection });
    } else if (currentStep === 'lines') {
        activeTaskView = buildItemsTask({
            itemEntryMode,
            lineDraft,
            inlineItemDraft,
            selectedLineId,
            requirementProfile
        });
    } else if (currentStep === 'verify') {
        activeTaskView = {
            ...buildVerifyTask({ lineDraft, currentLineKind }),
            nextStepAfterChecks: getNextStepAfterChecks(requirementProfile)
        };
    } else if (currentStep === 'units') {
        activeTaskView = buildTrackingTask({ lineDraft, currentLineKind, unitDrafts });
    } else {
        activeTaskView = buildFinalizeTask({
            shipmentDraft,
            hardBlocks: hardBlockCount,
            warnings: warningCount,
            reviewChecklist
        });
    }

    const activeTask = {
        scope: getTaskScopeForStep(currentStep),
        focusedItemId: focusedLine?.id || null,
        focusedItemName: focusedLine ? lineDisplayName(focusedLine, focusedItem) : '',
        kind: getTaskKindForStep(currentStep, itemEntryMode),
        blockingState: hardBlockCount > 0 ? 'blocked' : 'clear',
        completionState: activeTaskView.prompts.every((prompt) => prompt.complete) ? 'complete' : 'in_progress',
        allowedActions: buildAllowedActions({
            currentStep,
            requirementProfile,
            itemEntryMode,
            isCompletedShipment,
            canFinalize,
            focusedItemId: focusedLine?.id || null
        }),
        requirementProfile,
        currentAction: currentStep === 'units'
            ? 'tracking'
            : currentStep === 'verify'
                ? 'checks'
                : requirementProfile.currentAction,
        availableNextActions: requirementProfile.availableNextActions,
        view: activeTaskView
    };

    return {
        currentInternalStep: currentStep,
        currentPhase,
        phases,
        itemEntryMode,
        activeWorkTarget,
        activeTask,
        canFinalize
    };
};
