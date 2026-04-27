import { useQuery } from '@tanstack/react-query';
import { integrityRepo } from '../../lib/repositories/integrityRepo';

export const INTEGRITY_QUERY_KEYS = {
    checks: ['integrity', 'checks'],
    runs: ['integrity', 'runs'],
    violations: (runId) => ['integrity', 'violations', runId],
    latestViolations: ['integrity', 'violations', 'latest']
};

export const useIntegrityChecks = () => {
    return useQuery({
        queryKey: INTEGRITY_QUERY_KEYS.checks,
        queryFn: () => integrityRepo.getChecks(),
        staleTime: 1000 * 60 * 5 // Checks config doesn't change often
    });
};

export const useIntegrityRuns = () => {
    return useQuery({
        queryKey: INTEGRITY_QUERY_KEYS.runs,
        queryFn: () => integrityRepo.getRecentRuns(10),
        refetchInterval: 1000 * 15 // Poll every 15s to catch new runs
    });
};

export const useIntegrityViolations = (runId) => {
    return useQuery({
        queryKey: INTEGRITY_QUERY_KEYS.violations(runId),
        queryFn: () => integrityRepo.getRunViolations(runId),
        enabled: !!runId
    });
};

export const useLatestViolations = () => {
    return useQuery({
        queryKey: INTEGRITY_QUERY_KEYS.latestViolations,
        queryFn: () => integrityRepo.getLatestViolations()
    });
};
