import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { containersRepo } from '../../lib/repositories/containersRepo';

export const CONTAINER_QUERY_KEYS = {
    byItem: (id, filters) => ['containers', 'item', id, filters],
    byLocation: (id, filters) => ['containers', 'location', id, filters],
    byLocationPaged: (id, filters) => ['containers', 'location', id, 'paged', filters],
    search: (term, limit) => ['containers', 'search', term, limit]
};

export const useContainersByItemQuery = (itemId, filters = {}) => {
    return useQuery({
        queryKey: CONTAINER_QUERY_KEYS.byItem(itemId, filters),
        queryFn: () => containersRepo.getByItem(itemId, filters),
        enabled: !!itemId,
        staleTime: 1000 * 60 * 2
    });
};

export const useContainersByLocationQuery = (locationId, filters = {}) => {
    return useQuery({
        queryKey: CONTAINER_QUERY_KEYS.byLocation(locationId, filters),
        queryFn: () => containersRepo.getByLocation(locationId, filters),
        enabled: !!locationId,
        staleTime: 1000 * 60 * 2
    });
};

export const useContainersByLocationPagedQuery = (locationId, filters = {}) => {
    return useQuery({
        queryKey: CONTAINER_QUERY_KEYS.byLocationPaged(locationId, filters),
        queryFn: () => containersRepo.getByLocationPaged(locationId, filters),
        enabled: !!locationId,
        staleTime: 1000 * 60 * 2
    });
};

export const useContainersSearchQuery = ({ term = '', limit = 8 } = {}) => {
    const trimmed = String(term || '').trim();
    return useQuery({
        queryKey: CONTAINER_QUERY_KEYS.search(trimmed, limit),
        queryFn: () => containersRepo.search({ term: trimmed, limit }),
        enabled: trimmed.length > 1,
        staleTime: 1000 * 30
    });
};

export const useInvalidateContainerQueries = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async () => true,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['containers'] });
        }
    });
};
