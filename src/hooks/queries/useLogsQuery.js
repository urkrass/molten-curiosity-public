import { useQuery } from '@tanstack/react-query';
import { logsRepo } from '../../lib/repositories/logsRepo';

export const LOGS_QUERY_KEYS = {
    recentActivity: ['activity_logs', 'recent'],
    allActivity: ['activity_logs'],
    wasteLogs: ['waste_logs']
};

export const useActivityLogsQuery = (limit = 20, { enabled = true } = {}) => {
    return useQuery({
        queryKey: [...LOGS_QUERY_KEYS.recentActivity, limit],
        queryFn: () => logsRepo.getRecentActivity(limit),
        staleTime: 1000 * 30, // 30 seconds - refresh frequently for activity feed
        enabled,
    });
};

export const useWasteLogsQuery = () => {
    return useQuery({
        queryKey: LOGS_QUERY_KEYS.wasteLogs,
        queryFn: () => logsRepo.getWasteLogs(),
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
};
