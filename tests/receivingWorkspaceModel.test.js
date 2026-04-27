import { describe, expect, it } from 'vitest';
import {
    buildLineAttentionReasons,
    buildReceivingWizardState,
    buildReceivingWorkspaceModel,
    isLineCaptureReady
} from '../src/lib/receiving/receivingWorkspaceModel';

const shipment = {
    id: 'shipment-1',
    supplierId: 'supplier-1',
    shipmentReference: '',
    receivedAt: '2026-04-23T09:30',
    responsibleDepartment: '\u{1F9EA} Chemistry Lab'
};

const itemsById = {
    'item-1': {
        id: 'item-1',
        name: 'Acetone',
        category: 'chemical',
        unit: 'mL',
        sds_url: ''
    },
    'item-2': {
        id: 'item-2',
        name: 'Microscope',
        category: 'equipment',
        unit: 'pcs'
    }
};

const locationsById = {
    cold: { id: 'cold', name: 'Cold room' }
};

describe('receivingWorkspaceModel', () => {
    it('opens shipment setup when the header is incomplete and ignores optional reference metadata', () => {
        const model = buildReceivingWorkspaceModel({
            shipment: { ...shipment, supplierId: '', shipmentReference: '' },
            lines: [],
            itemsById,
            locationsById,
            currentStep: 'arrival'
        });

        expect(model.surfaceMode).toBe('setup');
        expect(model.headerCollapsed).toBe(false);
        expect(model.headerBlockers[0]).toMatchObject({
            id: 'supplier',
            target: { surfaceMode: 'setup' }
        });
        expect(model.headerBlockers.some((blocker) => blocker.id === 'shipment_reference')).toBe(false);
        expect(model.headerBlockers.some((blocker) => blocker.id === 'printer_name')).toBe(false);
    });

    it('derives the next required item section from unresolved work', () => {
        const model = buildReceivingWorkspaceModel({
            shipment,
            lines: [
                {
                    id: 'line-1',
                    itemId: 'item-1',
                    itemNameSnapshot: 'Acetone',
                    itemCategorySnapshot: 'chemical',
                    lineKind: 'chemical',
                    packageType: 'bottle',
                    receivedCount: 2,
                    quantityPerUnit: 500,
                    unit: 'mL',
                    sdsUrl: '',
                    labelState: 'verified',
                    targetLocationId: 'cold',
                    units: [
                        { sequence: 1, proposedInternalId: 'ACE-001', labelState: 'verified', targetLocationId: 'cold' },
                        { sequence: 2, proposedInternalId: 'ACE-002', labelState: 'verified', targetLocationId: 'cold' }
                    ]
                }
            ],
            itemsById,
            locationsById,
            currentStep: 'lines',
            selectedLineId: 'line-1'
        });

        expect(model.surfaceMode).toBe('item');
        expect(model.focusedSection).toBe('requirements');
        expect(model.itemTabs[0]).toMatchObject({
            displayName: 'Acetone',
            nextRequiredSection: 'requirements',
            issueCount: 1,
            firstIssue: 'Add a current SDS document or valid SDS link before this chemical is ready.'
        });
    });

    it('builds a one-question wizard state for setup and item prompts', () => {
        const workspaceModel = buildReceivingWorkspaceModel({
            shipment,
            lines: [
                {
                    id: 'line-1',
                    itemId: 'item-1',
                    itemNameSnapshot: 'Acetone',
                    itemCategorySnapshot: 'chemical',
                    lineKind: 'chemical',
                    packageType: 'bottle',
                    receivedCount: 1,
                    quantityPerUnit: 500,
                    unit: 'mL',
                    sdsUrl: '',
                    labelState: 'verified',
                    targetLocationId: 'cold',
                    units: [{ sequence: 1, proposedInternalId: 'ACE-001', labelState: 'verified', targetLocationId: 'cold' }]
                }
            ],
            itemsById,
            locationsById,
            currentStep: 'lines',
            selectedLineId: 'line-1'
        });

        const setupWizard = buildReceivingWizardState({
            flowMode: 'setup',
            currentPrompt: 'setup_vendor',
            shipment: { ...shipment, supplierId: '' },
            supplierName: '',
            workspaceModel,
            previewLine: {},
            activeLineModel: null,
            isCreatingLine: false
        });

        expect(setupWizard.currentPrompt).toBe('setup_vendor');
        expect(setupWizard.promptCount).toBe(3);
        expect(setupWizard.canAdvance).toBe(false);

        const itemWizard = buildReceivingWizardState({
            flowMode: 'item',
            currentPrompt: 'item_sds',
            shipment,
            supplierName: 'Merck',
            workspaceModel,
            previewLine: workspaceModel.lines[0],
            activeLineModel: workspaceModel.lines[0],
            isCreatingLine: false
        });

        expect(itemWizard.currentPrompt).toBe('item_sds');
        expect(itemWizard.promptIds).not.toContain('item_labels');
        expect(itemWizard.promptContext).toBe('Acetone');
    });

    it('skips SDS prompts for equipment and glassware even when they have no SDS URL', () => {
        const workspaceModel = buildReceivingWorkspaceModel({
            shipment,
            lines: [
                {
                    id: 'line-1',
                    itemId: 'item-2',
                    itemNameSnapshot: 'Microscope',
                    itemCategorySnapshot: 'Equipment',
                    lineKind: 'Equipment',
                    packageType: 'instrument',
                    receivedCount: 1,
                    quantityPerUnit: 1,
                    unit: 'pcs',
                    sdsUrl: '',
                    labelState: 'verified',
                    targetLocationId: 'cold',
                    units: [{ sequence: 1, proposedInternalId: 'MIC-001', labelState: 'verified', targetLocationId: 'cold' }]
                },
                {
                    id: 'line-2',
                    itemNameSnapshot: 'Beaker 250mL',
                    itemCategorySnapshot: 'Glassware',
                    lineKind: 'Glassware',
                    packageType: 'box',
                    receivedCount: 1,
                    quantityPerUnit: 1,
                    unit: 'pcs',
                    sdsUrl: '',
                    labelState: 'verified',
                    targetLocationId: 'cold',
                    draftItemPayload: { name: 'Beaker 250mL', category: 'glassware' },
                    units: [{ sequence: 1, proposedInternalId: 'BEA-001', labelState: 'verified', targetLocationId: 'cold' }]
                }
            ],
            itemsById,
            locationsById,
            currentStep: 'lines',
            selectedLineId: 'line-1'
        });

        expect(workspaceModel.itemTabs.map((line) => line.nextRequiredSection)).toEqual([null, null]);
        expect(workspaceModel.itemTabs.flatMap((line) => line.attentionReasons).some((reason) => reason.kind === 'sds')).toBe(false);

        const wizard = buildReceivingWizardState({
            flowMode: 'item',
            currentPrompt: 'item_sds',
            shipment,
            supplierName: 'Merck',
            workspaceModel,
            previewLine: workspaceModel.lines[0],
            activeLineModel: workspaceModel.lines[0],
            isCreatingLine: false
        });

        expect(wizard.promptIds).not.toContain('item_sds');
        expect(wizard.currentPrompt).not.toBe('item_sds');
    });

    it('does not auto-redirect away from a completed safety or storage question before Next', () => {
        const completeChemicalLine = {
            id: 'line-1',
            itemId: 'item-1',
            itemNameSnapshot: 'Acetone',
            itemCategorySnapshot: 'chemical',
            lineKind: 'chemical',
            packageType: 'bottle',
            receivedCount: 1,
            quantityPerUnit: 500,
            unit: 'mL',
            sdsUrl: 'https://example.com/acetone-sds.pdf',
            labelState: 'verified',
            targetLocationId: 'cold',
            units: [{ sequence: 1, proposedInternalId: 'ACE-001', labelState: 'verified', targetLocationId: 'cold' }]
        };
        const workspaceModel = buildReceivingWorkspaceModel({
            shipment,
            lines: [completeChemicalLine],
            itemsById,
            locationsById,
            currentStep: 'lines',
            selectedLineId: 'line-1'
        });

        const sdsWizard = buildReceivingWizardState({
            flowMode: 'item',
            currentPrompt: 'item_sds',
            shipment,
            supplierName: 'Merck',
            workspaceModel,
            previewLine: completeChemicalLine,
            activeLineModel: workspaceModel.lines[0],
            isCreatingLine: false
        });

        expect(sdsWizard.currentPrompt).toBe('item_sds');
        expect(sdsWizard.canAdvance).toBe(true);

        const storageWizard = buildReceivingWizardState({
            flowMode: 'item',
            currentPrompt: 'item_location',
            shipment,
            supplierName: 'Merck',
            workspaceModel,
            previewLine: completeChemicalLine,
            activeLineModel: workspaceModel.lines[0],
            isCreatingLine: false
        });

        expect(storageWizard.currentPrompt).toBe('item_location');
        expect(storageWizard.canAdvance).toBe(true);
    });

    it('builds a dedicated checkpoint state after an item save', () => {
        const workspaceModel = buildReceivingWorkspaceModel({
            shipment,
            lines: [
                {
                    id: 'line-1',
                    itemId: 'item-1',
                    itemNameSnapshot: 'Acetone',
                    itemCategorySnapshot: 'chemical',
                    lineKind: 'chemical',
                    packageType: 'bottle',
                    receivedCount: 1,
                    quantityPerUnit: 500,
                    unit: 'mL',
                    sdsUrl: 'https://example.com/sds.pdf',
                    labelState: 'verified',
                    targetLocationId: 'cold',
                    units: [{ sequence: 1, proposedInternalId: 'ACE-001', labelState: 'verified', targetLocationId: 'cold' }]
                }
            ],
            itemsById,
            locationsById,
            currentStep: 'lines',
            selectedLineId: 'line-1'
        });

        const checkpointWizard = buildReceivingWizardState({
            flowMode: 'checkpoint',
            currentPrompt: 'item_added',
            shipment,
            supplierName: 'Merck',
            workspaceModel,
            previewLine: workspaceModel.lines[0],
            activeLineModel: workspaceModel.lines[0],
            isCreatingLine: false
        });

        expect(checkpointWizard.currentPrompt).toBe('item_added');
        expect(checkpointWizard.promptCount).toBe(1);
        expect(checkpointWizard.canAdvance).toBe(true);
    });

    it('keeps temporary items first-class through draft_item_payload', () => {
        const reasons = buildLineAttentionReasons({
            line: {
                draftItemPayload: {
                    name: 'Unknown flask',
                    category: 'glassware'
                },
                itemCategorySnapshot: 'glassware',
                lineKind: 'glassware',
                packageType: 'box',
                receivedCount: 3,
                quantityPerUnit: 1,
                unit: 'pcs',
                labelState: 'verified',
                targetLocationId: 'cold',
                units: [
                    { sequence: 1, proposedInternalId: 'UNK-001', labelState: 'verified', targetLocationId: 'cold' },
                    { sequence: 2, proposedInternalId: 'UNK-002', labelState: 'verified', targetLocationId: 'cold' },
                    { sequence: 3, proposedInternalId: 'UNK-003', labelState: 'verified', targetLocationId: 'cold' }
                ]
            },
            itemsById,
            locationsById
        }).reasons;

        expect(reasons).toHaveLength(0);
    });

    it('still exposes the lightweight capture-ready check for item entry', () => {
        expect(isLineCaptureReady({
            draftItemPayload: { name: 'Unknown flask' },
            packageType: 'box',
            receivedCount: 2,
            quantityPerUnit: 1,
            unit: 'pcs'
        })).toBe(true);

        expect(isLineCaptureReady({
            itemNameSnapshot: 'Broken draft',
            packageType: 'box',
            receivedCount: 2,
            quantityPerUnit: 0,
            unit: 'pcs'
        })).toBe(false);
    });
});
