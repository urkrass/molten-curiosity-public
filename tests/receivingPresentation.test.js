import { describe, expect, it } from 'vitest';
import {
    RECEIVING_PHASE_META,
    buildReceivingMissionSteps,
    buildReceivingRiskMarkers,
    buildReceivingShipmentCardModel,
    buildReceivingShipmentItemRoster,
    buildReceivingStepSceneState,
    buildReceivingUnitIssueMap,
    formatShipmentSupportLine,
    matchesInboxFilter
} from '../src/lib/receiving/receivingPresentation';

describe('receivingPresentation helpers', () => {
    it('builds shipment cards with support lines and progress metadata', () => {
        const model = buildReceivingShipmentCardModel({
            id: 'shipment-1',
            shipmentReference: 'PO-001',
            supplier: { name: 'Merck' },
            status: 'needs_review',
            currentStep: 'verify',
            lineCount: 2,
            unitCount: 6,
            blockerCount: 1,
            quarantineCount: 0
        });

        expect(model.title).toBe('PO-001');
        expect(model.supplierName).toBe('Merck');
        expect(model.statusLabel).toBe('Needs Review');
        expect(model.supportLine).toBe('1 blocker');
        expect(model.progressValue).toBeGreaterThan(0);
    });

    it('filters inbox shipments by workflow lane', () => {
        expect(matchesInboxFilter({ status: 'draft' }, 'drafts')).toBe(true);
        expect(matchesInboxFilter({ status: 'ready_to_receive' }, 'ready')).toBe(true);
        expect(matchesInboxFilter({ status: 'committed' }, 'completed')).toBe(true);
        expect(matchesInboxFilter({ status: 'draft' }, 'completed')).toBe(false);
    });

    it('builds operator phases with active status', () => {
        const steps = buildReceivingMissionSteps({
            workflowState: {
                phases: [
                    { id: 'setup', phaseNumber: 1, status: 'complete', isCurrent: false },
                    { id: 'items', phaseNumber: 2, status: 'complete', isCurrent: false },
                    { id: 'requirements', phaseNumber: 3, status: 'active', isCurrent: true },
                    { id: 'finalize', phaseNumber: 4, status: 'needs_input', isCurrent: false }
                ]
            }
        });

        expect(steps).toHaveLength(4);
        expect(steps[2]).toMatchObject({
            id: 'requirements',
            isCurrent: true,
            status: 'active',
            title: RECEIVING_PHASE_META.requirements.title
        });
    });

    it('builds risk markers from line and shipment validation issues', () => {
        const markers = buildReceivingRiskMarkers({
            currentStep: 'verify',
            lineDraft: {
                acceptanceStatus: 'accepted',
                targetLocationId: '',
                labelState: 'missing'
            },
            selectedLineName: 'Hydrochloric Acid',
            lineValidation: {
                hardBlocks: [
                    'Hydrochloric Acid requires a current SDS before receipt.',
                    'Hydrochloric Acid unit 1 requires a printable label state.'
                ]
            },
            shipmentValidation: {
                hardBlocks: ['Hydrochloric Acid requires a current SDS before receipt.'],
                warnings: [],
                summary: { quarantineCount: 0 }
            }
        });

        expect(markers.map((marker) => marker.id)).toEqual(expect.arrayContaining([
            'missing-sds',
            'missing-location',
            'label-not-printable',
            'review-blocked'
        ]));
    });

    it('maps unit issues to row indices for inline highlighting', () => {
        const unitIssueMap = buildReceivingUnitIssueMap({
            lineName: 'Acetone',
            lineValidation: {
                hardBlocks: [
                    'Acetone unit 1 is missing an internal ID.',
                    'Acetone unit 2 requires a storage assignment.'
                ]
            }
        });

        expect(unitIssueMap[0].tone).toBe('danger');
        expect(unitIssueMap[0].issues[0]).toContain('missing an internal ID');
        expect(unitIssueMap[1].issues[0]).toContain('requires a storage assignment');
    });

    it('builds a review step scene state from shipment summary', () => {
        const sceneState = buildReceivingStepSceneState({
            currentStep: 'review',
            shipment: {
                shipmentReference: 'PO-002',
                status: 'ready_to_receive',
                unitCount: 8,
                lineCount: 3
            },
            shipmentDraft: {
                shipmentReference: 'PO-002',
                printerName: 'Zebra GX430t'
            },
            selectedLine: { itemNameSnapshot: 'Acetone', lineKind: 'chemical' },
            lineDraft: { lineKind: 'chemical' },
            unitDrafts: Array.from({ length: 8 }).map((_, index) => ({ id: `unit-${index}` })),
            shipmentValidation: {
                hardBlocks: [],
                warnings: ['Acetone will be committed into quarantine without active storage placement.'],
                summary: {
                    unitCount: 8,
                    lineCount: 3,
                    chemicalCount: 2,
                    quarantineCount: 1
                }
            },
            lineValidation: {
                hardBlocks: [],
                warnings: []
            },
            reviewChecklist: [
                { id: 'arrival', label: 'Arrival record is complete', state: 'ready' },
                { id: 'review', label: 'Shipment is ready to receive and print', state: 'ready' }
            ],
            hasSelectedLine: true,
            canContinueFromReview: true
        });

        expect(sceneState.title).toBe('Print bench');
        expect(sceneState.status).toBe('warning');
        expect(sceneState.payload.title).toBe('PO-002');
        expect(sceneState.scene.kind).toBe('review');
        expect(sceneState.scene.quarantineCount).toBe(1);
        expect(sceneState.actions.at(-1).actionKey).toBe('receive-print');
    });

    it('builds units step actions with step-specific enable rules', () => {
        const blockedScene = buildReceivingStepSceneState({
            currentStep: 'units',
            shipment: { shipmentReference: 'PO-003' },
            shipmentDraft: { shipmentReference: 'PO-003' },
            selectedLine: { itemNameSnapshot: 'Acetone', lineKind: 'chemical' },
            lineDraft: { lineKind: 'chemical', receivedCount: 2 },
            unitDrafts: [{ id: 'u1' }, { id: 'u2' }],
            shipmentValidation: {
                hardBlocks: [],
                warnings: [],
                summary: { unitCount: 2, lineCount: 1, quarantineCount: 0 }
            },
            lineValidation: {
                hardBlocks: ['Acetone unit 1 is missing an internal ID.'],
                warnings: []
            },
            hasSelectedLine: true
        });

        const idleScene = buildReceivingStepSceneState({
            currentStep: 'lines',
            shipment: { shipmentReference: 'PO-004', lineCount: 0 },
            shipmentDraft: { shipmentReference: 'PO-004' },
            lineDraft: { receivedCount: 1, quantityPerUnit: 1, unit: 'L' },
            unitDrafts: [],
            shipmentValidation: {
                hardBlocks: [],
                warnings: [],
                summary: { unitCount: 0, lineCount: 0, quarantineCount: 0 }
            },
            lineValidation: { hardBlocks: [], warnings: [] },
            hasSelectedLine: false
        });

        expect(blockedScene.status).toBe('blocked');
        expect(blockedScene.actions.map((action) => action.actionKey)).toEqual(['generate-units', 'focus-unit-roster', 'save-units-review']);
        expect(blockedScene.actions[0].disabled).toBe(false);
        expect(idleScene.actions.at(-1).disabled).toBe(true);
        expect(idleScene.hotspots[1].actionKey).toBe('add-line');
    });

    it('formats shipment support lines without mojibake separators', () => {
        expect(formatShipmentSupportLine({ blockerCount: 2, quarantineCount: 1 })).toBe('2 blockers | 1 quarantined');
        expect(formatShipmentSupportLine({ lineCount: 1, unitCount: 2 })).toBe('1 item | 2 units');
    });

    it('builds shipment roster cards with operator-facing status summaries', () => {
        const roster = buildReceivingShipmentItemRoster({
            shipment: { id: 'shipment-1' },
            lines: [
                {
                    id: 'line-1',
                    itemNameSnapshot: 'Acetone',
                    lineKind: 'chemical',
                    receivedCount: 2,
                    quantityPerUnit: 1,
                    unit: 'L',
                    acceptanceStatus: 'accepted',
                    labelState: 'verified',
                    targetLocationId: '',
                    units: []
                },
                {
                    id: 'line-2',
                    itemNameSnapshot: 'Pipette tips',
                    lineKind: 'disposable',
                    receivedCount: 1,
                    quantityPerUnit: 1,
                    unit: 'box',
                    acceptanceStatus: 'accepted',
                    labelState: 'verified',
                    targetLocationId: 'stockroom-1',
                    units: [{ proposedInternalId: 'REC-001', targetLocationId: 'stockroom-1', labelState: 'verified' }]
                }
            ],
            itemsById: {},
            locationsById: { 'stockroom-1': { id: 'stockroom-1', name: 'Central Stockroom' } },
            selectedLineId: 'line-1'
        });

        expect(roster[0]).toMatchObject({
            itemName: 'Acetone',
            statusLabel: 'Blocked',
            needsSafetyChecks: true,
            isCurrent: true
        });
        expect(roster[1]).toMatchObject({
            itemName: 'Pipette tips',
            statusLabel: 'Ready for receive',
            needsSafetyChecks: false,
            needsTrackedPieces: false,
            trackedPieceCount: 1
        });
    });
});
