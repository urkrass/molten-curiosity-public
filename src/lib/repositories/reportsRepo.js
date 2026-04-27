import { supabase } from '../supabase';

const toDateString = (value) => {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString().split('T')[0];
};

const normalizeExpiringLot = (row) => ({
    ...row,
    lotLabel: row.internal_id || row.lot_number || row.id,
    itemName: row.item?.name || row.item_name || 'Unknown',
    unit: row.unit || row.item?.unit || row.unit,
    locationName: row.location?.name || 'Unknown'
});

const normalizeItemReport = (row) => ({
    ...row,
    locationName: row.location?.name || 'Unknown',
    hazardGroups: row.hazard_groups || [],
    ghs: row.ghs || []
});

const normalizeMovementLog = (row) => ({
    ...row,
    userName: row.user_name || 'Unknown'
});

export const reportsRepo = {
    async getExpiringLots({ days = 30, locationId, page = 1, pageSize = 25 } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;
        const startDate = toDateString(new Date());
        const endDate = toDateString(new Date(Date.now() + Number(days || 30) * 24 * 60 * 60 * 1000));

        let query = supabase
            .from('lots')
            .select('id, lot_number, internal_id, quantity, unit, expiry_at, location:locations(id,name), item:inventory(id,name,unit,status,deleted_at)', { count: 'exact' })
            .eq('lifecycle_status', 'active')
            .is('deleted_at', null)
            .not('expiry_at', 'is', null)
            .gte('expiry_at', startDate)
            .lte('expiry_at', endDate)
            .order('expiry_at', { ascending: true });

        if (locationId) {
            query = query.eq('location_id', locationId);
        }

        query = query.eq('item.status', 'active').is('item.deleted_at', null);

        const { data, error, count } = await query.range(from, to);
        if (error) throw error;

        return {
            data: data.map(normalizeExpiringLot),
            count: count ?? 0,
            page: safePage,
            pageSize: safePageSize
        };
    },

    async getLowStockItems({ locationId, page = 1, pageSize = 25 } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
            .from('inventory')
            .select('id, name, quantity, min_stock, unit, low_stock, hazard_groups, ghs, location:locations(id,name)', { count: 'exact' })
            .eq('status', 'active')
            .is('deleted_at', null)
            .eq('low_stock', true)
            .order('name');

        if (locationId) {
            query = query.eq('location_id', locationId);
        }

        const { data, error, count } = await query.range(from, to);
        if (error) throw error;

        return {
            data: data.map(normalizeItemReport),
            count: count ?? 0,
            page: safePage,
            pageSize: safePageSize
        };
    },

    async getHighHazardItems({ ghsCodes = [], locationId, page = 1, pageSize = 25 } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;
        const safeCodes = Array.isArray(ghsCodes) ? ghsCodes.filter(Boolean) : [];

        if (safeCodes.length === 0) {
            return {
                data: [],
                count: 0,
                page: safePage,
                pageSize: safePageSize
            };
        }

        let query = supabase
            .from('inventory')
            .select('id, name, quantity, min_stock, unit, low_stock, hazard_groups, ghs, location:locations(id,name)', { count: 'exact' })
            .eq('status', 'active')
            .is('deleted_at', null)
            .order('name');

        if (safeCodes.length > 0) {
            query = query.overlaps('ghs', safeCodes);
        }

        if (locationId) {
            query = query.eq('location_id', locationId);
        }

        const { data, error, count } = await query.range(from, to);
        if (!error) {
            return {
                data: data.map(normalizeItemReport),
                count: count ?? 0,
                page: safePage,
                pageSize: safePageSize
            };
        }

        let fallbackQuery = supabase
            .from('inventory')
            .select('id, name, quantity, min_stock, unit, low_stock, hazard_groups, ghs, location:locations(id,name)')
            .eq('status', 'active')
            .is('deleted_at', null)
            .not('ghs', 'is', null)
            .order('name');

        if (locationId) {
            fallbackQuery = fallbackQuery.eq('location_id', locationId);
        }

        const { data: fallbackData, error: fallbackError } = await fallbackQuery;

        if (fallbackError) throw fallbackError;

        const filtered = fallbackData.filter((item) => {
            const codes = Array.isArray(item.ghs) ? item.ghs : [];
            return codes.some((code) => safeCodes.includes(code));
        });

        const paged = filtered.slice(from, to + 1).map(normalizeItemReport);
        return {
            data: paged,
            count: filtered.length,
            page: safePage,
            pageSize: safePageSize
        };
    },

    async getMovementLogs({ startDate, endDate, locationId, userName, page = 1, pageSize = 25 } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
            .from('activity_logs')
            .select('id, action, details, user_name, actor_user_id, timestamp, from_location_id, to_location_id', { count: 'exact' })
            .order('timestamp', { ascending: false });

        if (startDate) {
            query = query.gte('timestamp', startDate);
        }

        if (endDate) {
            query = query.lte('timestamp', endDate);
        }

        if (locationId) {
            query = query.or(`from_location_id.eq.${locationId},to_location_id.eq.${locationId}`);
        }

        if (userName && String(userName).trim().length > 0) {
            query = query.ilike('user_name', `%${String(userName).trim()}%`);
        }

        query = query.in('action', ['Moved', 'Move', 'moved', 'move']);

        const { data, error, count } = await query.range(from, to);
        if (error) throw error;

        return {
            data: data.map(normalizeMovementLog),
            count: count ?? 0,
            page: safePage,
            pageSize: safePageSize
        };
    }
};
