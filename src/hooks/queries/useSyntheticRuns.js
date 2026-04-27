import { useQuery } from '@tanstack/react-query';
import { syntheticRunsRepo } from '../../lib/repositories/syntheticRunsRepo';

export const SYNTHETIC_RUNS_QUERY_KEYS = {
    all: ['synthetic_runs'],
    last24h: ['synthetic_runs', 'last_24h']
};

export const useSyntheticRuns = () => {
    return useQuery({
        queryKey: SYNTHETIC_RUNS_QUERY_KEYS.last24h,
        queryFn: () => syntheticRunsRepo.getLast24h(),
        refetchInterval: 1000 * 60,
        staleTime: 1000 * 30
    });
};
