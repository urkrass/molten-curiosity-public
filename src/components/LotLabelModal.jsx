import React, { useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { GHS_LABELS } from '../data/ghsData';
import { labelsRepo } from '../lib/repositories/labelsRepo';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { buildBarcodeDataUrl, buildQrDataUrl, openLabelPrintWindow } from '../utils/labelPrinting';

export const LotLabelModal = ({ isOpen, lot, item, onClose }) => {
    const { user } = useAuth();
    const { logActivity, getLocationName } = useInventory();
    const [isPrinting, setIsPrinting] = useState(false);

    const labelData = useMemo(() => {
        if (!lot || !item) return null;
        const ghsImages = item.ghs
            ? item.ghs
                .map((id) => GHS_LABELS.find((label) => label.id === id)?.image)
                .filter(Boolean)
            : [];

        return {
            itemId: item.id,
            lotId: lot.id,
            itemName: item.name,
            lotNumber: lot.lot_number,
            internalId: lot.internal_id || lot.lot_number || lot.id,
            concentration: lot.concentration || null,
            quantity: lot.quantity,
            unit: lot.unit || item.unit,
            expiryDate: lot.expiry_at,
            locationName: getLocationName(lot.location_id),
            hazardTags: item.hazardTags || [],
            ghsImages
        };
    }, [lot, item, getLocationName]);

    if (!isOpen || !lot || !item || !labelData) return null;

    const handlePrint = async () => {
        if (isPrinting) return;
        setIsPrinting(true);
        try {
            const codeValue = `lot:${lot.id}`;
            const [qrDataUrl, barcodeDataUrl] = await Promise.all([
                buildQrDataUrl(codeValue),
                Promise.resolve(buildBarcodeDataUrl(codeValue))
            ]);

            const payload = {
                ...labelData,
                qrDataUrl,
                barcodeDataUrl,
                codeValue
            };

            const actorUserId = user?.id || null;
            const userName = user?.display_name || user?.full_name || user?.email || 'System';

            await labelsRepo.create({
                item_id: payload.itemId,
                lot_id: payload.lotId,
                label_type: 'lot',
                label_payload: payload,
                template_version: 'v1',
                printer_name: null,
                printed_by: actorUserId,
                user_name: userName
            });

            await logActivity({
                action: 'Label Printed',
                entityType: 'label',
                entityId: payload.lotId,
                itemName: payload.itemName,
                details: 'Printed lot label',
                reason: 'Lot label'
            });

            openLabelPrintWindow([payload], 'Lot Label');
            onClose();
        } finally {
            setIsPrinting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-[70] animate-in fade-in zoom-in duration-200">
            <div className="card w-full max-w-lg shadow-2xl m-0 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">Print Lot Label</h3>
                        <p className="text-xs text-gray-500 mt-1">{item.name} · {labelData.internalId}</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 transition-colors">
                        <X size={18} />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="text-xs font-bold uppercase tracking-widest text-gray-400">Preview</div>
                    <div className="border border-dashed border-gray-200 rounded-xl p-4">
                        <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{labelData.itemName}</div>
                        <div className="text-lg font-bold text-gray-900 mt-1">{labelData.concentration || 'Standard'}</div>
                        <div className="flex items-center justify-between text-xs text-gray-500 mt-2">
                            <span>{labelData.internalId}</span>
                            <span>{labelData.expiryDate || 'Expiry N/A'}</span>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {(labelData.hazardTags || []).length > 0 ? (
                                labelData.hazardTags.map((tag) => (
                                    <span key={tag} className="badge badge-warning text-[10px] uppercase">{tag}</span>
                                ))
                            ) : (
                                <span className="badge badge-neutral text-[10px] uppercase">No Hazards</span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-2">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handlePrint} disabled={isPrinting}>
                        <Printer size={16} /> {isPrinting ? 'Printing...' : 'Print Label'}
                    </button>
                </div>
            </div>
        </div>
    );
};
