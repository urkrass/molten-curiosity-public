import { useQuery } from '@tanstack/react-query';
import { integrityRunsRepo } from '../../lib/repositories/integrityRunsRepo';

export const INTEGRITY_RUNS_QUERY_KEYS = {
    all: ['integrity_runs'],
    last24h: ['integrity_runs', 'last_24h']
};

export const useIntegrityRuns = () => {
    return useQuery({
        queryKey: INTEGRITY_RUNS_QUERY_KEYS.last24h,
        queryFn: () => integrityRunsRepo.getLast24h(),
        refetchInterval: 1000 * 60,
        staleTime: 1000 * 30
    });
};
