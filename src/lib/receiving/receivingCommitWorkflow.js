import { GHS_LABELS } from '../../data/ghsData';
import { buildBarcodeDataUrl, buildQrDataUrl } from '../../utils/labelPrinting';
import { receivingRepo } from '../repositories/receivingRepo';
import { lineRequiresTrackedPieces, validateShipmentDraft } from './shipmentWorkbook';

export const collectReceivingProposedInternalIds = (lines = [], itemsById = {}) => (
    lines.flatMap((line) => (
        lineRequiresTrackedPieces(line, line.itemId ? itemsById[line.itemId] : null)
            ? (line.units || []).map((unit) => String(unit.proposedInternalId || '').trim()).filter(Boolean)
            : []
    ))
);

export const buildReceivingDuplicateInternalIdMessages = (internalIds = []) => {
    const countsByInternalId = internalIds.reduce((acc, internalId) => {
        acc[internalId] = (acc[internalId] || 0) + 1;
        return acc;
    }, {});

    return Object.entries(countsByInternalId)
        .filter(([, count]) => count > 1)
        .map(([internalId]) => `Internal ID ${internalId} is duplicated in this shipment.`);
};

export const prepareReceivingLabelsForPrint = async (labels) => Promise.all((labels || []).map(async (label) => {
    const ghsImages = (label.ghs || []).map((id) => GHS_LABELS.find((entry) => entry.id === id)?.image).filter(Boolean);
    const codeValue = label.codeValue || `container:${label.containerId || label.internalId || ''}`;

    return {
        ...label,
        templateKind: label.templateKind || (['Equipment', 'Glassware'].includes(label.itemCategory) ? 'equipment' : 'chemical'),
        hazardTags: label.hazardTags || [],
        ghsImages,
        qrDataUrl: await buildQrDataUrl(codeValue),
        barcodeDataUrl: buildBarcodeDataUrl(codeValue)
    };
}));

export const commitReceivingShipment = async ({
    shipmentId,
    shipmentDraft,
    itemsById,
    locationsById,
    repo = receivingRepo,
    prepareLabelsForPrint = prepareReceivingLabelsForPrint
}) => {
    const freshShipment = await repo.getShipment(shipmentId);
    const proposedInternalIds = collectReceivingProposedInternalIds(freshShipment.lines || [], itemsById);
    const existingInternalIds = proposedInternalIds.length
        ? await repo.findExistingInternalIds(proposedInternalIds)
        : [];
    const duplicateMessages = buildReceivingDuplicateInternalIdMessages(proposedInternalIds);
    const validation = validateShipmentDraft({
        shipment: {
            ...freshShipment,
            ...shipmentDraft,
            currentStep: 'review'
        },
        lines: freshShipment.lines || [],
        itemsById,
        locationsById,
        requireShipmentReadiness: true,
        existingInternalIds
    });

    if (validation.hardBlocks.length > 0 || duplicateMessages.length > 0) {
        return {
            ok: false,
            status: 'blocked',
            shipment: freshShipment,
            validation,
            message: Array.from(new Set([...validation.hardBlocks, ...duplicateMessages])).join('\n')
        };
    }

    const committedResult = await repo.commitShipment({
        shipmentId: freshShipment.id,
        printerName: null
    });
    const printableLabels = await prepareLabelsForPrint(committedResult.labels || []);

    return {
        ok: true,
        status: 'committed',
        shipment: freshShipment,
        committedResult,
        printableLabels,
        successMessage: `Shipment received and ${printableLabels.length} label${printableLabels.length === 1 ? '' : 's'} printed.`
    };
};
