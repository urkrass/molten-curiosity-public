import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { itemsRepo } from '../../lib/repositories/itemsRepo';

export const QUERY_KEYS = {
    items: ['items'],
    pagedItems: (params) => ['items', 'paged', params],
    item: (id) => ['items', id]
};

export const useItemsQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: QUERY_KEYS.items,
        queryFn: itemsRepo.getAll,
        staleTime: 1000 * 60 * 5, // 5 minutes (Realtime will invalidate if needed)
        enabled,
    });
};

export const usePagedItemsQuery = ({
    page = 1,
    pageSize = 100,
    searchTerm = '',
    category = 'all',
    filter = 'all',
    hazardGroup = '',
    missingSds = false,
    itemIds = null,
    locationIds = null,
    enabled = true
} = {}) => {
    const normalizedSearch = String(searchTerm || '').trim();
    const normalizedHazard = String(hazardGroup || '').trim().toLowerCase();
    const normalizedItemIds = Array.isArray(itemIds) ? Array.from(new Set(itemIds.filter(Boolean))).sort() : null;
    const normalizedLocationIds = Array.isArray(locationIds) ? Array.from(new Set(locationIds.filter(Boolean))).sort() : null;

    const key = QUERY_KEYS.pagedItems({
        page,
        pageSize,
        searchTerm: normalizedSearch,
        category,
        filter,
        hazardGroup: normalizedHazard,
        missingSds: Boolean(missingSds),
        itemIds: normalizedItemIds,
        locationIds: normalizedLocationIds
    });

    return useQuery({
        queryKey: key,
        queryFn: () => itemsRepo.getPaged({
            page,
            pageSize,
            searchTerm: normalizedSearch,
            category,
            filter,
            hazardGroup: normalizedHazard,
            missingSds,
            itemIds: normalizedItemIds,
            locationIds: normalizedLocationIds
        }),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 60 * 5,
        enabled
    });
};

export const useItemQuery = (id) => {
    return useQuery({
        queryKey: QUERY_KEYS.item(id),
        queryFn: () => itemsRepo.getById(id),
        enabled: !!id
    });
};

export const useValidateItemMutation = () => {
    // Placeholder for server-side validation logic if we had an Edge Function
    // For now, validation is client-side domain logic
    return {};
};
