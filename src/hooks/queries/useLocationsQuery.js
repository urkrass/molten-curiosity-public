import { useQuery } from '@tanstack/react-query';
import { locationsRepo } from '../../lib/repositories/locationsRepo';

export const LOCATION_KEYS = {
    all: ['locations']
};

export const useLocationsQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: LOCATION_KEYS.all,
        queryFn: locationsRepo.getAll,
        staleTime: 1000 * 60 * 60, // 1 hour (Locations change rarely)
        enabled,
    });
};
