import { useQuery } from '@tanstack/react-query';
import { healthSnapshotsRepo } from '../../lib/repositories/healthSnapshotsRepo';

export const HEALTH_SNAPSHOTS_QUERY_KEYS = {
    all: ['health_snapshots'],
    last24h: ['health_snapshots', 'last_24h']
};

export const useHealthSnapshots = () => {
    return useQuery({
        queryKey: HEALTH_SNAPSHOTS_QUERY_KEYS.last24h,
        queryFn: () => healthSnapshotsRepo.getLast24h(),
        refetchInterval: 1000 * 30,
        staleTime: 1000 * 20
    });
};
