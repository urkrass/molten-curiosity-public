import { supabase } from '../supabase';

export const labelsRepo = {
    async create(labelPrint) {
        const { data, error } = await supabase
            .from('label_prints')
            .insert([labelPrint])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async getRecent({ limit = 25, itemId, lotId, shipmentId, containerId } = {}) {
        let query = supabase
            .from('label_prints')
            .select('*')
            .order('printed_at', { ascending: false })
            .limit(limit);

        if (itemId) {
            query = query.eq('item_id', itemId);
        }

        if (lotId) {
            query = query.eq('lot_id', lotId);
        }

        if (shipmentId) {
            query = query.eq('shipment_id', shipmentId);
        }

        if (containerId) {
            query = query.eq('container_id', containerId);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data;
    }
};
