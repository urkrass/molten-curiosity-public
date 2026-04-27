import { useQuery } from '@tanstack/react-query';
import { locationStateRepo } from '../../lib/repositories/locationStateRepo';
import { checkCompatibility } from '../../data/compatibilityRules';

export const LOCATION_STATE_KEYS = {
    all: ['location_state']
};

const buildLocationState = (state) => {
    const ghsCodes = Array.isArray(state.ghsCodes) ? state.ghsCodes : [];
    const conflicts = checkCompatibility(ghsCodes, ghsCodes);
    const uniqueConflicts = [];
    const seen = new Set();

    conflicts.forEach((conflict) => {
        const key = [conflict.source, conflict.conflict].sort().join('|');
        if (!seen.has(key)) {
            seen.add(key);
            uniqueConflicts.push(conflict);
        }
    });
    return {
        ...state,
        conflicts: uniqueConflicts,
        conflictCount: uniqueConflicts.length,
        hasConflicts: uniqueConflicts.length > 0
    };
};

export const useLocationStateQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: LOCATION_STATE_KEYS.all,
        queryFn: locationStateRepo.getAll,
        staleTime: 1000 * 60,
        select: (states) => states.map(buildLocationState),
        enabled
    });
};
