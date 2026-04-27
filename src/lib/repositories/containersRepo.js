import { supabase } from '../supabase';
import { filterContainersForView, normalizeContainerReadModel, paginateRows } from '../inventory/containerReadModel';

const BASE_SELECT = `
    *,
    item:inventory(id, name, unit, category, hazard_groups, ghs, deleted_at, status),
    lot:lots(id, item_id, location_id, quantity, unit, initial_quantity, lot_number, internal_id, expiry_at, received_at, concentration, acceptance_status, lifecycle_status, disposition, deleted_at),
    location:locations(id, name)
`;

const fetchContainers = async ({ itemId = null, locationId = null, limit = null } = {}) => {
    let query = supabase
        .from('material_containers')
        .select(BASE_SELECT)
        .order('updated_at', { ascending: false });

    if (itemId) {
        query = query.eq('item_id', itemId);
    }

    if (locationId) {
        query = query.eq('location_id', locationId);
    }

    if (limit) {
        query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(normalizeContainerReadModel);
};

export const containersRepo = {
    async getByItem(itemId, filters = {}) {
        const rows = await fetchContainers({ itemId });
        return filterContainersForView(rows, filters);
    },

    async getByLocation(locationId, filters = {}) {
        const rows = await fetchContainers({ locationId });
        return filterContainersForView(rows, filters);
    },

    async getByLocationPaged(locationId, filters = {}) {
        const rows = await this.getByLocation(locationId, filters);
        return paginateRows(rows, filters.page, filters.pageSize);
    },

    async getActiveByItemIds(itemIds = []) {
        const safeIds = Array.isArray(itemIds) ? itemIds.filter(Boolean) : [];
        if (safeIds.length === 0) return [];

        const { data, error } = await supabase
            .from('material_containers')
            .select(BASE_SELECT)
            .in('item_id', safeIds)
            .order('updated_at', { ascending: false });

        if (error) throw error;
        return filterContainersForView((data || []).map(normalizeContainerReadModel), { lifecycleStatus: 'active' });
    },

    async search({ term = '', limit = 8 } = {}) {
        const trimmed = String(term || '').trim();
        if (!trimmed) return [];

        const { data, error } = await supabase
            .from('material_containers')
            .select(BASE_SELECT)
            .or(`internal_id.ilike.%${trimmed}%`)
            .order('updated_at', { ascending: false })
            .limit(Math.max(limit * 4, 20));

        if (error) throw error;

        const normalized = filterContainersForView((data || []).map(normalizeContainerReadModel), { lifecycleStatus: 'active' });
        const needle = trimmed.toLowerCase();
        return normalized
            .filter((container) => (
                [container.containerId, container.internal_id, container.lot_number, container.itemName, container.locationName]
                    .some((value) => String(value || '').toLowerCase().includes(needle))
            ))
            .slice(0, limit);
    }
};
