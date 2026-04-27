import { supabase } from '../../lib/supabase';
import {
    ReceiveSchema,
    ReceiveShipmentSchema,
    MoveSchema,
    ConsumeSchema,
    DisposeSchema,
    WasteEntrySchema
} from './schemas';

// Helper to handle RPC calls with error wrapping
async function callRpc(rpcName, params) {
    const { data, error } = await supabase.rpc(rpcName, params);
    if (error) throw new Error(`RPC ${rpcName} failed: ${error.message}`);
    if (!data.success) throw new Error(`Operation rejected: ${data.message || 'Unknown error'}`);
    return data;
}

export const blessedOps = {
    /**
     * Receive new inventory (Create Lot)
     */
    async receiveLot(input) {
        const valid = ReceiveSchema.parse(input);
        return callRpc('atomic_receive_inventory', {
            p_item_id: valid.item_id,
            p_quantity: valid.quantity,
            p_unit: valid.unit,
            p_location_id: valid.location_id,
            p_lot_number: valid.lot_number,
            p_internal_id: valid.internal_id,
            p_concentration: valid.concentration,
            p_supplier_id: valid.supplier_id,
            p_manufacturer: valid.manufacturer,
            p_packaging: valid.packaging,
            p_coa_document_path: valid.coa_document_path,
            p_acceptance_status: valid.acceptance_status,
            p_label_state: valid.label_state,
            p_responsible_department: valid.responsible_department,
            p_sds_url: valid.sds_url,
            p_cost_per_unit: valid.cost_per_unit,
            p_expiry_date: valid.expiry_date,
            p_notes: valid.notes,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name
        });
    },

    async receiveShipment(input) {
        const valid = ReceiveShipmentSchema.parse(input);
        return callRpc('atomic_receive_shipment', {
            p_shipment_id: valid.shipment_id,
            p_printer_name: valid.printer_name,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name
        });
    },

    /**
     * Move a lot to a new location
     */
    async moveLot(input) {
        const valid = MoveSchema.parse(input);
        return callRpc('atomic_move_inventory', {
            p_lot_id: valid.lot_id,
            p_target_location_id: valid.target_location_id,
            p_reason: valid.reason,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name
        });
    },

    /**
     * Consume quantity from a lot
     */
    async consumeLot(input) {
        const valid = ConsumeSchema.parse(input);
        return callRpc('atomic_consume_inventory', {
            p_lot_id: valid.lot_id,
            p_quantity: valid.quantity,
            p_reason_code: valid.reason_code,
            p_notes: valid.notes,
            p_session_label: valid.session_label,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name,
            p_mark_empty: Boolean(valid.mark_empty)
        });
    },

    /**
     * Dispose of an entire lot (or remaining quantity)
     */
    async disposeLot(input) {
        const valid = DisposeSchema.parse(input);
        return callRpc('atomic_dispose_inventory', {
            p_lot_id: valid.lot_id,
            p_reason: valid.reason,
            p_disposal_method: valid.disposal_method,
            p_waste_container_id: valid.waste_container_id,
            p_notes: valid.notes,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name
        });
    },

    /**
     * Log a manual waste entry (non-lot source)
     */
    async logWaste(input) {
        const valid = WasteEntrySchema.parse(input);
        return callRpc('atomic_log_waste', {
            p_container_id: valid.container_id,
            p_item_name: valid.item_name,
            p_quantity: valid.quantity,
            p_unit: valid.unit,
            p_hazard_groups: valid.hazard_groups,
            p_notes: valid.notes,
            p_actor_user_id: valid.actor_user_id,
            p_user_name: valid.user_name
        });
    }
};
