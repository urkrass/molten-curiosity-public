import { supabase } from '../supabase';

let supportsReceivingLinePackageColumns = true;

const receivingLinePackageColumnNames = ['package_type', 'custom_package_type'];

const isReceivingLinePackageSchemaError = (error) => {
    const message = String(error?.message || error?.details || '');
    return message.includes('receiving_shipment_lines')
        && receivingLinePackageColumnNames.some((column) => message.includes(column))
        && (
            error?.code === 'PGRST204'
            || error?.status === 400
            || message.includes('schema cache')
            || message.includes('Could not find')
        );
};

const withoutReceivingLinePackageColumns = (payload) => Object.fromEntries(
    Object.entries(payload).filter(([key]) => !receivingLinePackageColumnNames.includes(key))
);

const normalizeShipment = (shipment) => ({
    ...shipment,
    supplierId: shipment.supplier_id || null,
    shipmentReference: shipment.shipment_reference || '',
    receivedAt: shipment.received_at || null,
    receivedBy: shipment.received_by || null,
    receivedByName: shipment.received_by_name || '',
    responsibleDepartment: shipment.responsible_department || '',
    attachmentMeta: shipment.attachment_meta || [],
    printerName: shipment.printer_name || '',
    committedAt: shipment.committed_at || null,
    currentStep: shipment.current_step || 'arrival',
    lineCount: Number(shipment.line_count || 0),
    unitCount: Number(shipment.unit_count || 0),
    blockerCount: Number(shipment.blocker_count || 0),
    warningCount: Number(shipment.warning_count || 0),
    quarantineCount: Number(shipment.quarantine_count || 0),
    supplier: shipment.supplier || null
});

const normalizeLine = (line) => ({
    ...line,
    shipmentId: line.shipment_id,
    itemId: line.item_id || null,
    itemNameSnapshot: line.item_name_snapshot || '',
    itemCategorySnapshot: line.item_category_snapshot || '',
    lineKind: line.line_kind || 'chemical',
    receivedCount: Number(line.received_count || 0),
    packageType: line.package_type || 'bottle',
    packageTypeOther: line.custom_package_type || '',
    quantityPerUnit: Number(line.quantity_per_unit || 0),
    supplierLotNumber: line.supplier_lot_number || '',
    expiryDate: line.expiry_date || '',
    sdsUrl: line.sds_url || '',
    acceptanceStatus: line.acceptance_status || 'accepted',
    labelState: line.label_state || 'verified',
    targetLocationId: line.target_location_id || '',
    responsibleDepartment: line.responsible_department || '',
    draftItemPayload: line.draft_item_payload || {},
});

const normalizeUnit = (unit) => ({
    ...unit,
    lineId: unit.line_id,
    proposedInternalId: unit.proposed_internal_id || '',
    serialNumber: unit.serial_number || '',
    labelState: unit.label_state || 'verified',
    conditionState: unit.condition_state || 'new',
    targetLocationId: unit.target_location_id || '',
    resultingLotId: unit.resulting_lot_id || null,
    resultingContainerId: unit.resulting_container_id || null
});

const mapShipmentUpdates = (updates) => {
    const payload = {};
    if ('supplierId' in updates) payload.supplier_id = updates.supplierId || null;
    if ('shipmentReference' in updates) payload.shipment_reference = updates.shipmentReference || null;
    if ('receivedAt' in updates) payload.received_at = updates.receivedAt || null;
    if ('receivedBy' in updates) payload.received_by = updates.receivedBy || null;
    if ('receivedByName' in updates) payload.received_by_name = updates.receivedByName || null;
    if ('responsibleDepartment' in updates) payload.responsible_department = updates.responsibleDepartment || null;
    if ('status' in updates) payload.status = updates.status;
    if ('notes' in updates) payload.notes = updates.notes || null;
    if ('attachmentMeta' in updates) payload.attachment_meta = updates.attachmentMeta || [];
    if ('printerName' in updates) payload.printer_name = updates.printerName || null;
    if ('committedAt' in updates) payload.committed_at = updates.committedAt || null;
    if ('currentStep' in updates) payload.current_step = updates.currentStep || 'arrival';
    return payload;
};

const mapLineUpdates = (updates, { includePackageColumns = supportsReceivingLinePackageColumns } = {}) => {
    const payload = {};
    if ('itemId' in updates) payload.item_id = updates.itemId || null;
    if ('itemNameSnapshot' in updates) payload.item_name_snapshot = updates.itemNameSnapshot || null;
    if ('itemCategorySnapshot' in updates) payload.item_category_snapshot = updates.itemCategorySnapshot || null;
    if ('lineKind' in updates) payload.line_kind = updates.lineKind || 'chemical';
    if ('receivedCount' in updates) payload.received_count = Number(updates.receivedCount || 0);
    if (includePackageColumns && 'packageType' in updates) payload.package_type = updates.packageType || 'bottle';
    if (includePackageColumns && 'packageTypeOther' in updates) payload.custom_package_type = updates.packageTypeOther || null;
    if ('quantityPerUnit' in updates) payload.quantity_per_unit = Number(updates.quantityPerUnit || 0);
    if ('unit' in updates) payload.unit = updates.unit || null;
    if ('supplierLotNumber' in updates) payload.supplier_lot_number = updates.supplierLotNumber || null;
    if ('manufacturer' in updates) payload.manufacturer = updates.manufacturer || null;
    if ('packaging' in updates) payload.packaging = updates.packaging || null;
    if ('concentration' in updates) payload.concentration = updates.concentration || null;
    if ('expiryDate' in updates) payload.expiry_date = updates.expiryDate || null;
    if ('sdsUrl' in updates) payload.sds_url = updates.sdsUrl || null;
    if ('acceptanceStatus' in updates) payload.acceptance_status = updates.acceptanceStatus || 'accepted';
    if ('labelState' in updates) payload.label_state = updates.labelState || 'verified';
    if ('targetLocationId' in updates) payload.target_location_id = updates.targetLocationId || null;
    if ('responsibleDepartment' in updates) payload.responsible_department = updates.responsibleDepartment || null;
    if ('notes' in updates) payload.notes = updates.notes || null;
    if ('draftItemPayload' in updates) payload.draft_item_payload = updates.draftItemPayload || {};
    if ('position' in updates) payload.position = Number(updates.position || 1);
    if ('status' in updates) payload.status = updates.status || 'draft';
    return payload;
};

const mapUnitRpcRow = (unit) => ({
    sequence: Number(unit.sequence || 0),
    proposed_internal_id: unit.proposedInternalId || null,
    serial_number: unit.serialNumber || null,
    label_state: unit.labelState || 'verified',
    condition_state: unit.conditionState || 'new',
    target_location_id: unit.targetLocationId || null,
    status: unit.status || 'draft'
});

export const receivingRepo = {
    async listShipments({ limit = 30 } = {}) {
        const { data, error } = await supabase
            .from('receiving_shipments')
            .select('*, supplier:suppliers(id, name, approved_status)')
            .order('updated_at', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return (data || []).map(normalizeShipment);
    },

    async getShipment(id) {
        const { data: shipment, error: shipmentError } = await supabase
            .from('receiving_shipments')
            .select('*, supplier:suppliers(id, name, approved_status)')
            .eq('id', id)
            .single();

        if (shipmentError) throw shipmentError;

        const { data: lines, error: linesError } = await supabase
            .from('receiving_shipment_lines')
            .select('*')
            .eq('shipment_id', id)
            .order('position')
            .order('created_at');

        if (linesError) throw linesError;

        const lineIds = (lines || []).map((line) => line.id);
        let units = [];
        if (lineIds.length > 0) {
            const { data: unitData, error: unitsError } = await supabase
                .from('receiving_line_units')
                .select('*')
                .in('line_id', lineIds)
                .order('sequence')
                .order('created_at');

            if (unitsError) throw unitsError;
            units = unitData || [];
        }

        const unitsByLine = units.reduce((acc, unit) => {
            const normalized = normalizeUnit(unit);
            acc[normalized.lineId] = acc[normalized.lineId] || [];
            acc[normalized.lineId].push(normalized);
            return acc;
        }, {});

        return {
            ...normalizeShipment(shipment),
            lines: (lines || []).map((line) => {
                const normalized = normalizeLine(line);
                return {
                    ...normalized,
                    units: unitsByLine[normalized.id] || []
                };
            })
        };
    },

    async createShipment(payload) {
        const { data, error } = await supabase
            .from('receiving_shipments')
            .insert([mapShipmentUpdates(payload)])
            .select('*')
            .single();

        if (error) throw error;
        return normalizeShipment(data);
    },

    async updateShipment(id, updates) {
        const { data, error } = await supabase
            .from('receiving_shipments')
            .update(mapShipmentUpdates(updates))
            .eq('id', id)
            .select('*')
            .single();

        if (error) throw error;
        return normalizeShipment(data);
    },

    async deleteShipment(id) {
        const { error } = await supabase
            .from('receiving_shipments')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return true;
    },

    async addLine(payload) {
        const insertPayload = {
            shipment_id: payload.shipmentId,
            ...mapLineUpdates(payload)
        };

        let { data, error } = await supabase
            .from('receiving_shipment_lines')
            .insert([insertPayload])
            .select('*')
            .single();

        if (isReceivingLinePackageSchemaError(error)) {
            supportsReceivingLinePackageColumns = false;
            const retryPayload = withoutReceivingLinePackageColumns(insertPayload);
            ({ data, error } = await supabase
                .from('receiving_shipment_lines')
                .insert([retryPayload])
                .select('*')
                .single());
        }

        if (error) throw error;
        return normalizeLine(data);
    },

    async updateLine(id, updates) {
        const updatePayload = mapLineUpdates(updates);
        let { data, error } = await supabase
            .from('receiving_shipment_lines')
            .update(updatePayload)
            .eq('id', id)
            .select('*')
            .single();

        if (isReceivingLinePackageSchemaError(error)) {
            supportsReceivingLinePackageColumns = false;
            const retryPayload = withoutReceivingLinePackageColumns(updatePayload);

            if (Object.keys(retryPayload).length === 0) {
                ({ data, error } = await supabase
                    .from('receiving_shipment_lines')
                    .select('*')
                    .eq('id', id)
                    .single());
            } else {
                ({ data, error } = await supabase
                    .from('receiving_shipment_lines')
                    .update(retryPayload)
                    .eq('id', id)
                    .select('*')
                    .single());
            }
        }

        if (error) throw error;
        return normalizeLine(data);
    },

    async deleteLine(id) {
        const { error } = await supabase
            .from('receiving_shipment_lines')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return true;
    },

    async findExistingInternalIds(internalIds = []) {
        const ids = [...new Set((internalIds || []).map((value) => String(value || '').trim()).filter(Boolean))];
        if (!ids.length) return [];

        const { data, error } = await supabase
            .from('material_containers')
            .select('internal_id')
            .in('internal_id', ids);

        if (error) throw error;
        return (data || []).map((entry) => entry.internal_id).filter(Boolean);
    },

    async replaceUnits(lineId, units) {
        const { data, error } = await supabase.rpc('replace_receiving_line_units', {
            p_line_id: lineId,
            p_units: (units || []).map(mapUnitRpcRow)
        });

        if (error) throw error;
        return (data || []).map(normalizeUnit);
    },

    async commitShipment({ shipmentId, printerName }) {
        const { data, error } = await supabase.rpc('atomic_receive_shipment', {
            p_shipment_id: shipmentId,
            p_printer_name: printerName || null
        });

        if (error) throw error;
        if (!data?.success) {
            throw new Error(data?.message || 'Shipment commit failed');
        }

        return data;
    }
};
