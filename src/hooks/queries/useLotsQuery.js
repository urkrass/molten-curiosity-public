import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lotsRepo } from '../../lib/repositories/lotsRepo';

export const LOTS_QUERY_KEYS = {
    byItem: (id, filters) => ['lots', 'item', id, filters],
    byLocation: (id, filters) => ['lots', 'location', id, filters],
    byLocationPaged: (id, filters) => ['lots', 'location', id, 'paged', filters],
    summary: ['lots', 'summary'],
    trashed: ['lots', 'trashed'],
    search: (term, limit) => ['lots', 'search', term, limit]
};

export const useLotsByItemQuery = (itemId, filters = {}) => {
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.byItem(itemId, filters),
        queryFn: () => lotsRepo.getByItem(itemId, filters),
        enabled: !!itemId,
        staleTime: 1000 * 60 * 2
    });
};

export const useLotsByLocationQuery = (locationId, filters = {}) => {
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.byLocation(locationId, filters),
        queryFn: () => lotsRepo.getByLocation(locationId, filters),
        enabled: !!locationId,
        staleTime: 1000 * 60 * 2
    });
};

export const useLotsByLocationPagedQuery = (locationId, filters = {}) => {
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.byLocationPaged(locationId, filters),
        queryFn: () => lotsRepo.getByLocationPaged(locationId, filters),
        enabled: !!locationId,
        staleTime: 1000 * 60 * 2
    });
};

export const useLotsSummaryQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.summary,
        queryFn: () => lotsRepo.getActiveForLocationSummary(),
        staleTime: 1000 * 60 * 2,
        enabled
    });
};

export const useTrashedLotsQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.trashed,
        queryFn: () => lotsRepo.getTrashed(),
        staleTime: 1000 * 60 * 2,
        enabled
    });
};

export const useLotsSearchQuery = ({ term = '', limit = 8 } = {}) => {
    const trimmed = String(term || '').trim();
    return useQuery({
        queryKey: LOTS_QUERY_KEYS.search(trimmed, limit),
        queryFn: () => lotsRepo.search({ term: trimmed, limit }),
        enabled: trimmed.length > 1,
        staleTime: 1000 * 30
    });
};

export const useLotsMutations = () => {
    const queryClient = useQueryClient();

    const invalidateLots = async ({ lot, itemId, locationId, previousLocationId } = {}) => {
        if (itemId || lot?.item_id) {
            await queryClient.invalidateQueries({ queryKey: ['lots', 'item', lot?.item_id || itemId] });
        }

        if (locationId || lot?.location_id) {
            await queryClient.invalidateQueries({ queryKey: ['lots', 'location', lot?.location_id || locationId] });
        }

        if (previousLocationId && previousLocationId !== (lot?.location_id || locationId)) {
            await queryClient.invalidateQueries({ queryKey: ['lots', 'location', previousLocationId] });
        }

        await queryClient.invalidateQueries({ queryKey: LOTS_QUERY_KEYS.summary });
        await queryClient.invalidateQueries({ queryKey: LOTS_QUERY_KEYS.trashed });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        await queryClient.invalidateQueries({ queryKey: ['items'] });
    };

    const createLot = useMutation({
        mutationFn: lotsRepo.create,
        onSuccess: async (data) => {
            await invalidateLots({ lot: data });
        }
    });

    const updateLot = useMutation({
        mutationFn: ({ id, updates }) => lotsRepo.update(id, updates),
        onSuccess: async (data, variables) => {
            await invalidateLots({
                lot: data,
                previousLocationId: variables?.previousLocationId
            });
        }
    });

    const trashLot = useMutation({
        mutationFn: ({ id, deletedAt }) => lotsRepo.trash(id, deletedAt),
        onSuccess: async (data) => {
            await invalidateLots({ lot: data });
        }
    });

    const restoreLot = useMutation({
        mutationFn: lotsRepo.restore,
        onSuccess: async (data) => {
            await invalidateLots({ lot: data });
        }
    });

    const deleteLot = useMutation({
        mutationFn: ({ id }) => lotsRepo.permanentDelete(id),
        onSuccess: async (_data, variables) => {
            await invalidateLots({
                itemId: variables?.itemId,
                locationId: variables?.locationId
            });
        }
    });

    return {
        createLot,
        updateLot,
        trashLot,
        restoreLot,
        deleteLot
    };
};
