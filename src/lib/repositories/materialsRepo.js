import { supabase } from '../supabase';

const normalizeSupplier = (supplier) => ({
    ...supplier,
    approvedStatus: supplier.approved_status || supplier.approvedStatus || 'approved',
    contactInfo: supplier.contact_info || supplier.contactInfo || {}
});

const normalizeMaterialContainer = (container) => ({
    ...container,
    itemName: container.item?.name || container.item_name || 'Unknown material',
    itemCategory: container.item?.category || null,
    lotNumber: container.lot?.lot_number || null,
    internalId: container.internal_id || container.lot?.internal_id || null,
    locationName: container.location?.name || 'Unknown',
    currentCustodianName: container.current_custodian_name || null,
    serialNumber: container.serial_number || null,
    conditionState: container.condition_state || 'new'
});

const normalizeLot = (lot) => ({
    ...lot,
    itemName: lot.item?.name || lot.item_name || 'Unknown material',
    locationName: lot.location?.name || 'Unknown',
    supplierName: lot.supplier?.name || null
});

const normalizeWasteStream = (stream) => ({
    ...stream,
    hazardClassification: stream.hazard_classification || stream.hazardClassification || null,
    incompatibilityProfile: stream.incompatibility_profile || stream.incompatibilityProfile || []
});

const normalizeWasteDisposalRecord = (record) => ({
    ...record,
    contractorName: record.contractor_name || record.contractorName,
    pickupDate: record.pickup_date || record.pickupDate,
    receiptReference: record.receipt_reference || record.receiptReference || null,
    certificateReference: record.certificate_reference || record.certificateReference || null,
    closureConfirmed: Boolean(record.closure_confirmed ?? record.closureConfirmed)
});

export const materialsRepo = {
    async listSuppliers() {
        const { data, error } = await supabase
            .from('suppliers')
            .select('*')
            .order('name');

        if (error) throw error;
        return (data || []).map(normalizeSupplier);
    },

    async ensureSupplierByName(name) {
        const trimmedName = String(name || '').trim();
        if (!trimmedName) return null;

        const { data: existing, error: existingError } = await supabase
            .from('suppliers')
            .select('*')
            .ilike('name', trimmedName)
            .maybeSingle();

        if (existingError && existingError.code !== 'PGRST116') {
            throw existingError;
        }

        if (existing?.id) {
            return normalizeSupplier(existing);
        }

        const { data, error } = await supabase
            .from('suppliers')
            .insert([{ name: trimmedName, approved_status: 'approved' }])
            .select('*')
            .single();

        if (error) throw error;
        return normalizeSupplier(data);
    },

    async listWasteStreams() {
        const { data, error } = await supabase
            .from('waste_streams')
            .select('*')
            .eq('active', true)
            .order('name');

        if (error) throw error;
        return (data || []).map(normalizeWasteStream);
    },

    async listMaterialContainers() {
        const { data, error } = await supabase
            .from('material_containers')
            .select(`
                *,
                item:inventory(id, name, category, hazard_groups, storage_group, ventilation_requirement, restricted_flag),
                lot:lots(id, lot_number, internal_id, acceptance_status, expiry_at, concentration, received_at, supplier_id),
                location:locations(id, name)
            `)
            .order('updated_at', { ascending: false });

        if (error) throw error;
        return (data || []).map(normalizeMaterialContainer);
    },

    async listLotsForCustody() {
        const { data, error } = await supabase
            .from('lots')
            .select(`
                *,
                item:inventory(id, name, category, hazard_groups, storage_group, ventilation_requirement, restricted_flag),
                location:locations(id, name),
                supplier:suppliers(id, name)
            `)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return (data || []).map(normalizeLot);
    },

    async listStorageFindings() {
        const { data, error } = await supabase
            .from('storage_findings')
            .select('*')
            .order('detected_at', { ascending: false });

        if (error) throw error;
        return data || [];
    },

    async listWasteDisposalRecords() {
        const { data, error } = await supabase
            .from('waste_disposal_records')
            .select('*')
            .order('pickup_date', { ascending: false });

        if (error) throw error;
        return (data || []).map(normalizeWasteDisposalRecord);
    }
};
