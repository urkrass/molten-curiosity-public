import { describe, expect, it, vi } from 'vitest';
import {
    collectReceivingProposedInternalIds,
    commitReceivingShipment
} from '../src/lib/receiving/receivingCommitWorkflow';

const readyShipment = {
    id: 'shipment-1',
    supplierId: 'supplier-1',
    receivedAt: '2026-04-26T09:00:00.000Z',
    responsibleDepartment: 'Physics Lab',
    currentStep: 'review',
    lines: [
        {
            id: 'line-1',
            itemId: 'item-1',
            itemNameSnapshot: 'Microscope',
            itemCategorySnapshot: 'equipment',
            lineKind: 'equipment',
            receivedCount: 1,
            quantityPerUnit: 1,
            unit: 'pcs',
            acceptanceStatus: 'accepted',
            labelState: 'verified',
            targetLocationId: 'loc-1',
            units: [
                {
                    sequence: 1,
                    proposedInternalId: 'MIC-001',
                    labelState: 'verified',
                    targetLocationId: 'loc-1'
                }
            ]
        }
    ]
};

const itemsById = {
    'item-1': {
        id: 'item-1',
        name: 'Microscope',
        category: 'equipment'
    }
};

const locationsById = {
    'loc-1': {
        id: 'loc-1',
        name: 'Receiving Shelf'
    }
};

describe('receiving commit workflow', () => {
    it('collects proposed internal IDs only for tracked receiving lines', () => {
        expect(collectReceivingProposedInternalIds([
            readyShipment.lines[0],
            {
                id: 'line-2',
                itemId: 'item-2',
                itemCategorySnapshot: 'disposable',
                lineKind: 'disposable',
                units: [{ proposedInternalId: 'TIP-001' }]
            }
        ], {
            ...itemsById,
            'item-2': { id: 'item-2', category: 'disposable' }
        })).toEqual(['MIC-001']);
    });

    it('commits through the repository and returns printable label results', async () => {
        const repo = {
            getShipment: vi.fn(async () => readyShipment),
            findExistingInternalIds: vi.fn(async () => []),
            commitShipment: vi.fn(async () => ({
                success: true,
                labels: [{ internalId: 'MIC-001' }]
            }))
        };
        const prepareLabelsForPrint = vi.fn(async (labels) => labels.map((label) => ({
            ...label,
            qrDataUrl: 'qr',
            barcodeDataUrl: 'barcode'
        })));

        const result = await commitReceivingShipment({
            shipmentId: 'shipment-1',
            shipmentDraft: {
                supplierId: 'supplier-1',
                receivedAt: '2026-04-26T09:00:00.000Z',
                responsibleDepartment: 'Physics Lab'
            },
            itemsById,
            locationsById,
            repo,
            prepareLabelsForPrint
        });

        expect(result).toMatchObject({
            ok: true,
            status: 'committed',
            successMessage: 'Shipment received and 1 label printed.'
        });
        expect(result.printableLabels).toEqual([
            expect.objectContaining({ internalId: 'MIC-001', qrDataUrl: 'qr', barcodeDataUrl: 'barcode' })
        ]);
        expect(repo.findExistingInternalIds).toHaveBeenCalledWith(['MIC-001']);
        expect(repo.commitShipment).toHaveBeenCalledWith({
            shipmentId: 'shipment-1',
            printerName: null
        });
    });

    it('returns a blocked result and does not commit when validation fails', async () => {
        const blockedShipment = {
            ...readyShipment,
            lines: [
                {
                    ...readyShipment.lines[0],
                    receivedCount: 2,
                    units: [
                        { sequence: 1, proposedInternalId: 'MIC-001', labelState: 'verified', targetLocationId: 'loc-1' },
                        { sequence: 2, proposedInternalId: 'MIC-001', labelState: 'verified', targetLocationId: 'loc-1' }
                    ]
                }
            ]
        };
        const repo = {
            getShipment: vi.fn(async () => blockedShipment),
            findExistingInternalIds: vi.fn(async () => []),
            commitShipment: vi.fn()
        };

        const result = await commitReceivingShipment({
            shipmentId: 'shipment-1',
            shipmentDraft: {
                supplierId: 'supplier-1',
                receivedAt: '2026-04-26T09:00:00.000Z',
                responsibleDepartment: 'Physics Lab'
            },
            itemsById,
            locationsById,
            repo,
            prepareLabelsForPrint: vi.fn()
        });

        expect(result).toMatchObject({
            ok: false,
            status: 'blocked'
        });
        expect(result.message).toContain('Internal ID MIC-001 is duplicated in this shipment.');
        expect(repo.commitShipment).not.toHaveBeenCalled();
    });
});
