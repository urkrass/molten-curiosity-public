import { supabase } from '../supabase';
import { decorateItemsWithContainerSummaries, paginateRows } from '../inventory/containerReadModel';
import { containersRepo } from './containersRepo';

/**
 * Items Repository
 * Handles all database interactions for Inventory Items.
 */
const normalizeCategory = (category) => {
    if (!category) return category;
    const normalized = String(category).toLowerCase();
    const lookup = {
        reagent: 'Reagent',
        glassware: 'Glassware',
        equipment: 'Equipment',
        disposable: 'Disposable'
    };
    return lookup[normalized] || category;
};

const normalizeHazardTags = (tags) => {
    if (!Array.isArray(tags)) return [];
    return tags.map(tag => {
        if (!tag) return tag;
        const str = String(tag);
        return str.charAt(0).toUpperCase() + str.slice(1);
    });
};

const isCurrentSdsDoc = (doc) => {
    if (doc?.is_current === true) return true;
    if (doc?.is_current === false) return false;
    if (!doc?.revision_date) return false;
    const revisionDate = new Date(doc.revision_date);
    if (Number.isNaN(revisionDate.getTime())) return false;
    const fiveYearsAgo = new Date();
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
    return revisionDate >= fiveYearsAgo;
};

export const normalizeItem = (item) => {
    const hazardGroups = item.hazard_groups || item.hazard_tags || item.hazardTags || [];
    const ghsIds = item.ghs || item.ghs_ids || [];
    const sdsDocs = Array.isArray(item.sds_docs) ? item.sds_docs : [];
    return {
        ...item,
        category: normalizeCategory(item.category),
        hazardTags: normalizeHazardTags(hazardGroups),
        ghs: Array.isArray(item.ghs) ? item.ghs : ghsIds,
        ghsIds: Array.isArray(ghsIds) ? ghsIds : [],
        sdsDocs,
        hasCurrentSds: sdsDocs.some(isCurrentSdsDoc),
        preferredStorage: item.location_id || item.preferred_storage || null,
        preferredStorageLabel: item.location?.name || item.location || 'Unassigned',
        // Flatten location for legacy UI compatibility
        location: item.location?.name || item.location || 'Unknown'
    };
};

const attachContainerSummaries = async (items) => {
    const normalizedItems = items.map(normalizeItem);
    const itemIds = normalizedItems.map((item) => item.id).filter(Boolean);
    const containers = await containersRepo.getActiveByItemIds(itemIds);
    return decorateItemsWithContainerSummaries(normalizedItems, containers);
};

const isSafeToken = (value) => /^[a-z0-9_-]+$/.test(value);

const buildSearchFilter = (term) => {
    const trimmed = term.trim();
    if (!trimmed || /[(),]/.test(trimmed)) return null;

    const normalized = trimmed.toLowerCase();
    const filters = [`name.ilike.%${trimmed}%`];

    if (isSafeToken(normalized)) {
        filters.push(`hazard_groups.cs.{${normalized}}`);
    }

    return filters.join(',');
};

export const itemsRepo = {
    async getAll() {
        const { data, error } = await supabase
            .from('inventory')
            .select('*, location:locations(name), sds_docs(id, revision_date, is_current, created_at)')
            .is('deleted_at', null)
            .eq('status', 'active')
            .order('name');
        if (error) throw error;
        return attachContainerSummaries(data || []);
    },

    async getPaged({
        page = 1,
        pageSize = 100,
        searchTerm = '',
        category = 'all',
        filter = 'all',
        hazardGroup = '',
        missingSds = false,
        itemIds = null,
        locationIds = null
    } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 100;

        const safeItemIds = Array.isArray(itemIds) ? itemIds.filter(Boolean) : null;
        const safeLocationIds = Array.isArray(locationIds) ? locationIds.filter(Boolean) : null;

        if (Array.isArray(itemIds) && safeItemIds.length === 0) {
            return { data: [], count: 0, page: safePage, pageSize: safePageSize };
        }

        if (Array.isArray(locationIds) && safeLocationIds.length === 0) {
            return { data: [], count: 0, page: safePage, pageSize: safePageSize };
        }

        const selectFields = [
            'id',
            'name',
            'category',
            'quantity',
            'unit',
            'min_stock',
            'low_stock',
            'status',
            'expiry_date',
            'ghs',
            'location_id',
            'location:locations(name)',
            'sds_docs(id, revision_date, is_current, created_at)'
        ];

        const needsSdsJoin = missingSds || filter === 'missing_sds';

        let query = supabase
            .from('inventory')
            .select(selectFields.join(', '))
            .is('deleted_at', null)
            .order('name');

        if (category && category !== 'all') {
            query = query.ilike('category', String(category).toLowerCase());
        }

        if (filter !== 'archived' && filter !== 'disposed') {
            query = query.eq('status', 'active');
        }

        if (searchTerm && String(searchTerm).trim().length > 0) {
            const trimmed = String(searchTerm).trim();
            const searchFilter = buildSearchFilter(trimmed);
            if (searchFilter) {
                query = query.or(searchFilter);
            } else {
                query = query.ilike('name', `%${trimmed}%`);
            }
        }

        if (needsSdsJoin) {
            query = query.is('sds_docs.id', null);
        }

        if (filter === 'archived') {
            query = query.eq('status', 'archived');
        }

        if (filter === 'disposed') {
            query = query.eq('status', 'disposed');
        }

        if (hazardGroup) {
            query = query.contains('hazard_groups', [String(hazardGroup).toLowerCase()]);
        }

        if (safeItemIds && safeItemIds.length > 0) {
            query = query.in('id', safeItemIds);
        }

        const { data, error } = await query;
        if (error) throw error;

        let summarized = await attachContainerSummaries(data || []);

        if (safeLocationIds && safeLocationIds.length > 0) {
            summarized = summarized.filter((item) => (
                (item.activeLocationIds || []).length === 0
                    ? false
                    : (item.activeLocationIds || []).some((locationId) => safeLocationIds.includes(locationId))
            ));
        }

        if (filter === 'low_stock') {
            summarized = summarized.filter((item) => item.low_stock);
        }

        if (filter === 'expired') {
            const threshold = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                .toISOString()
                .split('T')[0];
            summarized = summarized.filter((item) => item.expiry_date && item.expiry_date <= threshold);
        }

        return paginateRows(summarized, safePage, safePageSize);
    },

    async getById(id) {
        const { data, error } = await supabase
            .from('inventory')
            .select('*, location:locations(name), sds_docs(id, revision_date, is_current, created_at)')
            .eq('id', id)
            .single();
        if (error) throw error;
        const [withSummary] = await attachContainerSummaries([data]);
        return withSummary;
    },

    async create(item) {
        const { data, error } = await supabase
            .from('inventory')
            .insert([item])
            .select()
            .single();
        if (error) throw error;
        return normalizeItem(data);
    },

    async update(id, updates) {
        const { data, error } = await supabase
            .from('inventory')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return normalizeItem(data);
    },

    async updateStatus(id, status, updates = {}) {
        const payload = { status, ...updates };
        const { data, error } = await supabase
            .from('inventory')
            .update(payload)
            .eq('id', id)
            .select('*')
            .single();
        if (error) throw error;
        return normalizeItem(data);
    },

    async delete(id) {
        const { error } = await supabase
            .from('inventory')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', id);
        if (error) throw error;
        return true;
    },

    async getTrashed() {
        const { data, error } = await supabase
            .from('inventory')
            .select('*, location:locations(name)')
            .not('deleted_at', 'is', null)
            .order('deleted_at', { ascending: false });
        if (error) throw error;
        return data.map(normalizeItem);
    },

    async restore(id) {
        const { error } = await supabase
            .from('inventory')
            .update({ deleted_at: null })
            .eq('id', id);
        if (error) throw error;
        return true;
    },

    async permanentDelete(id) {
        const { error } = await supabase
            .from('inventory')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
};
