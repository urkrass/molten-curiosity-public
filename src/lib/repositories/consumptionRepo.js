import { supabase } from '../supabase';

export const consumptionRepo = {
    async create(payload) {
        const { data, error } = await supabase
            .from('consumption_logs')
            .insert([payload])
            .select('*')
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            return { ...payload };
        }
        return data;
    },

    async getRecent({ itemId, lotId, sessionLabel, limit = 25 } = {}) {
        let query = supabase
            .from('consumption_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(limit);

        if (itemId) query = query.eq('item_id', itemId);
        if (lotId) query = query.eq('lot_id', lotId);
        if (sessionLabel) query = query.eq('session_label', sessionLabel);

        const { data, error } = await query;
        if (error) throw error;
        return data;
    },

    async consumeAtomic(payload) {
        const rpcArgs = {
            p_lot_id: payload.lot_id,
            p_quantity: payload.quantity,
            p_reason_code: payload.reason_code,
            p_notes: payload.notes,
            p_session_label: payload.session_label,
            p_actor_user_id: payload.actor_user_id,
            p_user_name: payload.user_name,
            p_mark_empty: Boolean(payload.mark_empty)
        };

        const { data, error } = await supabase.rpc('atomic_consume_inventory', rpcArgs);
        if (!error) return data;

        const missingNewSignature = error.code === 'PGRST202'
            || String(error.message || '').includes('Could not find the function public.atomic_consume_inventory');

        if (!missingNewSignature) {
            throw error;
        }

        if (payload.consume_to_zero && !payload.mark_empty) {
            throw new Error('This server is running an older consume function. To consume the last quantity, enable "Mark lot empty" or apply latest DB migration.');
        }

        const { data: legacyData, error: legacyError } = await supabase
            .rpc('atomic_consume_inventory', {
                p_lot_id: payload.lot_id,
                p_quantity: payload.quantity,
                p_reason_code: payload.reason_code,
                p_notes: payload.notes,
                p_session_label: payload.session_label,
                p_actor_user_id: payload.actor_user_id,
                p_user_name: payload.user_name
            });

        if (legacyError) throw legacyError;
        return legacyData;
    },

    async adjustAtomic(payload) {
        const { data, error } = await supabase.rpc('atomic_adjust_inventory', {
            p_lot_id: payload.lot_id,
            p_observed_quantity: payload.observed_quantity,
            p_reason_code: payload.reason_code,
            p_notes: payload.notes,
            p_investigation_required: Boolean(payload.investigation_required),
            p_actor_user_id: payload.actor_user_id,
            p_user_name: payload.user_name
        });

        if (error) throw error;
        return data;
    },

    async consumeToWasteAtomic(payload) {
        const { data, error } = await supabase.rpc('atomic_consume_inventory_to_waste', {
            p_lot_id: payload.lot_id,
            p_container_id: payload.container_id,
            p_quantity: payload.quantity,
            p_unit: payload.unit,
            p_item_name: payload.item_name,
            p_hazard_groups: payload.hazard_groups,
            p_notes: payload.notes,
            p_actor_user_id: payload.actor_user_id,
            p_user_name: payload.user_name
        });

        if (error) throw error;
        return data;
    },

    async disposeAtomic(payload) {
        const { data, error } = await supabase.rpc('atomic_dispose_inventory', {
            p_lot_id: payload.lot_id,
            p_reason: payload.reason,
            p_disposal_method: payload.disposal_method,
            p_waste_container_id: payload.waste_container_id,
            p_notes: payload.notes,
            p_actor_user_id: payload.actor_user_id,
            p_user_name: payload.user_name
        });

        if (error) throw error;
        return data;
    },

    async logWasteAtomic(payload) {
        const { data, error } = await supabase.rpc('atomic_log_waste', {
            p_container_id: payload.container_id,
            p_item_name: payload.item_name,
            p_quantity: payload.quantity,
            p_unit: payload.unit,
            p_hazard_groups: payload.hazard_groups,
            p_notes: payload.notes,
            p_actor_user_id: payload.actor_user_id,
            p_user_name: payload.user_name
        });

        if (error) throw error;
        return data;
    }
};
