import { supabase } from '../supabase';

const normalizeLocationState = (state) => ({
    ...state,
    locationId: state.location_id || state.id,
    locationName: state.location_name || state.name,
    itemCount: Number(state.item_count) || 0,
    lotCount: Number(state.lot_count) || 0,
    totalQuantity: Number(state.total_quantity) || 0,
    hazardGroups: Array.isArray(state.hazard_groups) ? state.hazard_groups : [],
    ghsCodes: Array.isArray(state.ghs_codes) ? state.ghs_codes : [],
    lowStockItemCount: Number(state.low_stock_item_count) || 0,
    expiredLotCount: Number(state.expired_lot_count) || 0,
    expiringLotCount: Number(state.expiring_lot_count) || 0,
    nextExpiryAt: state.next_expiry_at || null
});

export const locationStateRepo = {
    async getAll() {
        const { data, error } = await supabase
            .from('location_state_summary')
            .select('*')
            .order('location_name', { ascending: true });
        if (error) throw error;
        return data.map(normalizeLocationState);
    }
};
