import { describe, expect, it } from 'vitest';
import {
    buildReceivingWorkflowState,
    getVisiblePhaseForStep,
    resolveStepForFocusedItem,
    resolveWorkflowStepForPhase
} from '../src/lib/receiving/receivingWorkflowMachine';

describe('receivingWorkflowMachine', () => {
    it('maps the internal receiving steps to 4 visible operator phases', () => {
        expect(getVisiblePhaseForStep('arrival')).toBe('setup');
        expect(getVisiblePhaseForStep('lines')).toBe('items');
        expect(getVisiblePhaseForStep('verify')).toBe('requirements');
        expect(getVisiblePhaseForStep('units')).toBe('requirements');
        expect(getVisiblePhaseForStep('review')).toBe('finalize');
    });

    it('skips tracking for non-disposable items only when required by the focused item', () => {
        const workflowState = buildReceivingWorkflowState({
            shipment: { id: 'shipment-1' },
            currentStep: 'verify',
            stepStates: { arrival: 'complete', review: 'needs_input' },
            lines: [
                {
                    id: 'line-1',
                    itemNameSnapshot: 'Pipette tips',
                    lineKind: 'disposable',
                    receivedCount: 3,
                    quantityPerUnit: 1,
                    unit: 'box',
                    acceptanceStatus: 'accepted',
                    labelState: 'verified',
                    targetLocationId: 'stockroom-1'
                }
            ],
            selectedLineId: 'line-1',
            selectedLine: {
                id: 'line-1',
                itemNameSnapshot: 'Pipette tips',
                lineKind: 'disposable',
                receivedCount: 3,
                quantityPerUnit: 1,
                unit: 'box',
                acceptanceStatus: 'accepted',
                labelState: 'verified',
                targetLocationId: 'stockroom-1'
            },
            itemsById: {},
            lineValidation: { hardBlocks: [], warnings: [] },
            shipmentValidation: { hardBlocks: [], warnings: [] },
            itemEntryMode: 'current-item',
            isCompletedShipment: false
        });

        expect(workflowState.activeWorkTarget.requirementProfile.needsTracking).toBe(false);
        expect(resolveWorkflowStepForPhase({ phaseId: 'requirements', workflowState })).toBe('review');
    });

    it('queues tracking when the focused item requires tracked pieces', () => {
        const workflowState = buildReceivingWorkflowState({
            shipment: { id: 'shipment-1' },
            currentStep: 'verify',
            stepStates: { arrival: 'complete', review: 'needs_input' },
            lines: [
                {
                    id: 'line-1',
                    itemNameSnapshot: 'Acetone',
                    lineKind: 'chemical',
                    receivedCount: 1,
                    quantityPerUnit: 1,
                    unit: 'L',
                    acceptanceStatus: 'accepted',
                    labelState: 'verified',
                    targetLocationId: 'cabinet-1'
                }
            ],
            selectedLineId: 'line-1',
            selectedLine: {
                id: 'line-1',
                itemNameSnapshot: 'Acetone',
                lineKind: 'chemical',
                receivedCount: 1,
                quantityPerUnit: 1,
                unit: 'L',
                acceptanceStatus: 'accepted',
                labelState: 'verified',
                targetLocationId: 'cabinet-1'
            },
            itemsById: {},
            lineValidation: { hardBlocks: [], warnings: [] },
            shipmentValidation: { hardBlocks: [], warnings: [] },
            itemEntryMode: 'current-item',
            isCompletedShipment: false
        });

        expect(workflowState.activeWorkTarget.requirementProfile.needsTracking).toBe(true);
        expect(workflowState.currentPhase).toBe('requirements');
        expect(workflowState.phases[2].id).toBe('requirements');
        expect(workflowState.activeTask.kind).toBe('requirement_check');
        expect(workflowState.activeTask.scope).toBe('item');
        expect(workflowState.activeTask.allowedActions).toContain('continue_to_tracking');
        expect(workflowState.activeTask.view.prompts[0].id).toBe('acceptance');
    });

    it('models tracking as create and review prompts only', () => {
        const workflowState = buildReceivingWorkflowState({
            shipment: { id: 'shipment-1' },
            currentStep: 'units',
            stepStates: { arrival: 'complete', lines: 'complete', verify: 'complete' },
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
                    targetLocationId: 'cabinet-1'
                }
            ],
            selectedLineId: 'line-1',
            lineDraft: {
                itemNameSnapshot: 'Acetone',
                lineKind: 'chemical',
                receivedCount: 2,
                quantityPerUnit: 1,
                unit: 'L',
                acceptanceStatus: 'accepted',
                labelState: 'verified',
                targetLocationId: 'cabinet-1'
            },
            unitDrafts: [],
            lineValidation: { hardBlocks: [], warnings: [] },
            shipmentValidation: { hardBlocks: [], warnings: [] },
            itemEntryMode: 'current-item',
            currentLineKind: 'chemical',
            isCompletedShipment: false
        });

        expect(workflowState.activeTask.kind).toBe('tracking');
        expect(workflowState.activeTask.view.prompts).toHaveLength(2);
        expect(workflowState.activeTask.view.prompts.map((prompt) => prompt.id)).toEqual(['create', 'review']);
        expect(workflowState.activeTask.view.prompts[0].title).toBe('Create inventory labels');
        expect(workflowState.activeTask.view.prompts[1].title).toBe('Review labels');
    });

    it('keeps arrival as the setup step until the manifest is complete', () => {
        const workflowState = buildReceivingWorkflowState({
            shipment: { id: 'shipment-1' },
            currentStep: 'arrival',
            stepStates: { arrival: 'active' },
            shipmentDraft: {
                supplierId: '',
                shipmentReference: '',
                receivedAt: '2026-03-29T09:00',
                responsibleDepartment: 'Physics Lab'
            },
            lines: [],
            shipmentValidation: { hardBlocks: [], warnings: [] }
        });

        expect(workflowState.currentPhase).toBe('setup');
        expect(workflowState.phases[0]).toMatchObject({ id: 'setup', status: 'active' });
        expect(workflowState.activeTask.view.prompts.find((prompt) => prompt.id === 'supplier')?.complete).toBe(false);
    });

    it('reopens a roster item into its main task flow instead of always returning to item entry', () => {
        expect(resolveStepForFocusedItem({
            line: {
                id: 'line-1',
                itemNameSnapshot: 'Microscope',
                lineKind: 'equipment',
                receivedCount: 1,
                quantityPerUnit: 1,
                unit: 'pcs',
                acceptanceStatus: 'accepted',
                labelState: 'verified',
                targetLocationId: 'cabinet-1'
            },
            item: null,
            lineValidation: { hardBlocks: [], warnings: [] }
        })).toBe('units');

        expect(resolveStepForFocusedItem({
            line: {
                id: 'line-2',
                itemNameSnapshot: 'Microscope',
                lineKind: 'equipment',
                receivedCount: 0,
                quantityPerUnit: 0,
                unit: ''
            },
            item: null,
            lineValidation: { hardBlocks: [], warnings: [] }
        })).toBe('lines');
    });
});
