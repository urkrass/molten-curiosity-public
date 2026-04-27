import { supabase } from '../supabase';

const normalizeLot = (lot) => ({
    ...lot,
    locationName: lot.location?.name || null,
    itemName: lot.item?.name || lot.item_name || null,
    unit: lot.unit || lot.item?.unit || lot.unit
});

const buildLifecycleFilter = ({ lifecycleStatus, includeArchived, includeDisposed } = {}) => {
    if (lifecycleStatus) {
        return Array.isArray(lifecycleStatus) ? lifecycleStatus : [lifecycleStatus];
    }

    const statuses = ['active'];
    if (includeArchived) statuses.push('archived');
    if (includeDisposed) statuses.push('disposed');
    return statuses;
};

export const lotsRepo = {
    async getByIds(ids = []) {
        const safeIds = Array.isArray(ids) ? ids.filter(Boolean) : [];
        if (safeIds.length === 0) return [];

        const { data, error } = await supabase
            .from('lots')
            .select('id, item_id')
            .in('id', safeIds);
        if (error) throw error;
        return data || [];
    },
    async getById(id) {
        const { data, error } = await supabase
            .from('lots')
            .select('*, location:locations(id,name), item:inventory(id,name,unit,category,hazard_groups,ghs,deleted_at,status)')
            .eq('id', id)
            .single();
        if (error) throw error;
        return normalizeLot(data);
    },
    async getByItem(itemId, { lifecycleStatus, includeArchived = false, includeDisposed = false, includeTrashed = false, onlyTrashed = false } = {}) {
        const statuses = buildLifecycleFilter({ lifecycleStatus, includeArchived, includeDisposed });

        let query = supabase
            .from('lots')
            .select('*, location:locations(id,name), item:inventory(id,name,unit,deleted_at,status)')
            .eq('item_id', itemId)
            .in('lifecycle_status', statuses)
            .order('created_at', { ascending: false });

        if (onlyTrashed) {
            query = query.not('deleted_at', 'is', null);
        } else if (!includeTrashed) {
            query = query.is('deleted_at', null);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data
            .filter(lot => includeTrashed || !lot.item?.deleted_at)
            .map(normalizeLot);
    },

    async getActiveByItemIds(itemIds = []) {
        const ids = Array.isArray(itemIds) ? itemIds.filter(Boolean) : [];
        if (ids.length === 0) return [];

        const { data, error } = await supabase
            .from('lots')
            .select('id, item_id, location_id, quantity, unit, expiry_at, lifecycle_status, deleted_at, location:locations(id,name), item:inventory(id,name,unit)')
            .in('item_id', ids)
            .eq('lifecycle_status', 'active')
            .is('deleted_at', null)
            .order('expiry_at', { ascending: true, nullsFirst: false });

        if (error) throw error;
        return data.map(normalizeLot);
    },

    async getByLocation(locationId, { lifecycleStatus, includeArchived = false, includeDisposed = false, includeTrashed = false, onlyTrashed = false, includeArchivedItems = false } = {}) {
        const statuses = buildLifecycleFilter({ lifecycleStatus, includeArchived, includeDisposed });

        let query = supabase
            .from('lots')
            .select('*, item:inventory(id,name,unit,category,hazard_groups,ghs,deleted_at,status)')
            .eq('location_id', locationId)
            .in('lifecycle_status', statuses)
            .order('created_at', { ascending: false });

        if (onlyTrashed) {
            query = query.not('deleted_at', 'is', null);
        } else if (!includeTrashed) {
            query = query.is('deleted_at', null);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data
            .filter(lot => includeTrashed || !lot.item?.deleted_at)
            .filter(lot => includeArchivedItems || lot.item?.status === 'active')
            .map(normalizeLot);
    },

    async getByLocationPaged(locationId, {
        lifecycleStatus,
        includeArchived = false,
        includeDisposed = false,
        includeTrashed = false,
        onlyTrashed = false,
        includeArchivedItems = false,
        page = 1,
        pageSize = 25
    } = {}) {
        const statuses = buildLifecycleFilter({ lifecycleStatus, includeArchived, includeDisposed });
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
            .from('lots')
            .select('*, item:inventory(id,name,unit,category,hazard_groups,ghs,deleted_at,status)', { count: 'exact' })
            .eq('location_id', locationId)
            .in('lifecycle_status', statuses)
            .order('created_at', { ascending: false });

        if (onlyTrashed) {
            query = query.not('deleted_at', 'is', null);
        } else if (!includeTrashed) {
            query = query.is('deleted_at', null);
        }

        if (!includeArchivedItems) {
            query = query.eq('item.status', 'active');
        }

        query = query.is('item.deleted_at', null);

        const { data, error, count } = await query.range(from, to);
        if (error) throw error;

        return {
            data: data.map(normalizeLot),
            count: count ?? 0,
            page: safePage,
            pageSize: safePageSize
        };
    },

    async getActiveForLocationSummary() {
        const { data, error } = await supabase
            .from('lots')
            .select('id, item_id, location_id, quantity, item:inventory(id,name,ghs,status,deleted_at)')
            .eq('lifecycle_status', 'active')
            .is('deleted_at', null);

        if (error) throw error;

        return data
            .filter(lot => !lot.item?.deleted_at)
            .filter(lot => lot.item?.status === 'active')
            .map(normalizeLot);
    },

    async getTrashed() {
        const { data, error } = await supabase
            .from('lots')
            .select('*, location:locations(id,name), item:inventory(id,name,unit,deleted_at,status)')
            .not('deleted_at', 'is', null)
            .order('deleted_at', { ascending: false });

        if (error) throw error;
        return data.map(normalizeLot);
    },

    async search({ term = '', limit = 8 } = {}) {
        const trimmed = String(term || '').trim();
        if (!trimmed) return [];

        const { data, error } = await supabase
            .from('lots')
            .select('id, item_id, lot_number, internal_id, quantity, unit, expiry_at, lifecycle_status, deleted_at, item:inventory(id,name,unit), location:locations(id,name)')
            .or(`internal_id.ilike.%${trimmed}%,lot_number.ilike.%${trimmed}%`)
            .eq('lifecycle_status', 'active')
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return data.map(normalizeLot);
    },

    async create(payload) {
        const { data, error } = await supabase
            .from('lots')
            .insert([payload])
            .select('*, location:locations(id,name), item:inventory(id,name,unit)')
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            throw new Error('Lot created but no row was returned');
        }
        return normalizeLot(data);
    },

    async update(id, updates) {
        const { data, error } = await supabase
            .from('lots')
            .update(updates)
            .eq('id', id)
            .select('*, location:locations(id,name), item:inventory(id,name,unit)')
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            return this.getById(id);
        }
        return normalizeLot(data);
    },

    async trash(id, deletedAt = new Date().toISOString()) {
        const { data, error } = await supabase
            .from('lots')
            .update({ deleted_at: deletedAt })
            .eq('id', id)
            .select('*, location:locations(id,name), item:inventory(id,name,unit)')
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            return this.getById(id);
        }
        return normalizeLot(data);
    },

    async restore(id) {
        const { data, error } = await supabase
            .from('lots')
            .update({ deleted_at: null })
            .eq('id', id)
            .select('*, location:locations(id,name), item:inventory(id,name,unit)')
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            return this.getById(id);
        }
        return normalizeLot(data);
    },

    async permanentDelete(id) {
        const { error } = await supabase
            .from('lots')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
};
