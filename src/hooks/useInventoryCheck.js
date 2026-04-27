import { useMemo } from 'react';
import { useInventory } from '../context/InventoryContext';
import { convertUnit, areUnitsCompatible } from '../utils/unitConversion';

export const useInventoryCheck = (requirements = [], groupCount = 8) => {
    const { items } = useInventory();

    const statusMap = useMemo(() => {
        const statuses = {};

        requirements.forEach(req => {
            if (!req.item_id) return;

            const item = items.find(i => i.id === req.item_id);
            if (!item) {
                statuses[req.item_id] = { status: 'UNKNOWN', message: 'Item not found in inventory', totalNeeded: 0, currentStock: 0 };
                return;
            }

            let totalNeeded = 0;
            const quantity = parseFloat(req.quantity) || 0;

            if (req.type === 'Per-Group') {
                totalNeeded = quantity * groupCount;
            } else if (req.type === 'Per-Student') {
                // Heuristic: Group Count * 4 students
                totalNeeded = quantity * (groupCount * 4);
            } else {
                // Fixed
                totalNeeded = quantity;
            }

            const currentStock = item.available_quantity || 0;
            const itemUnit = item.unit || '';
            const reqUnit = req.unit || '';

            // 1. Check if units are compatible
            const compatible = areUnitsCompatible(itemUnit, reqUnit);

            // 2. Normalize Stock to Requirement Unit if possible
            let normalizedStock = currentStock;
            let conversionFailed = false;

            if (itemUnit.toLowerCase() !== reqUnit.toLowerCase()) {
                if (compatible) {
                    const converted = convertUnit(currentStock, itemUnit, reqUnit);
                    if (converted !== null) {
                        normalizedStock = converted;
                    } else {
                        conversionFailed = true;
                    }
                } else {
                    conversionFailed = true;
                }
            }

            let status = 'OK';
            let message = '';

            if (conversionFailed) {
                status = 'WARNING';
                message = `Unit Mismatch: Need ${reqUnit}, Stock is in ${itemUnit}`;
            } else {
                if (currentStock === 0) {
                    status = 'CRITICAL';
                    message = `Out of Stock (Need ${totalNeeded} ${reqUnit})`;
                } else if (normalizedStock < totalNeeded) {
                    status = 'LOW';
                    // Show gap
                    message = `Shortage: Need ${totalNeeded} ${reqUnit} (Have ${parseFloat(normalizedStock.toFixed(4))} ${reqUnit})`;
                } else {
                    status = 'OK';
                    message = `In Stock (Have ${parseFloat(normalizedStock.toFixed(4))} ${reqUnit})`;
                }
            }

            statuses[req.item_id] = {
                status,
                message,
                totalNeeded,
                currentStock: normalizedStock, // Return normalized stock for consistent display
                originalStock: currentStock,
                itemUnit,
                unitMismatch: conversionFailed
            };
        });

        return statuses;
    }, [requirements, groupCount, items]);

    return statusMap;
};
