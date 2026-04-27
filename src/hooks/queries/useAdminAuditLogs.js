import { useQuery } from '@tanstack/react-query';
import { adminAuditRepo } from '../../lib/repositories/adminAuditRepo';

export const ADMIN_AUDIT_QUERY_KEYS = {
    all: ['admin_audit_logs'],
    recent: (limit = 50) => ['admin_audit_logs', 'recent', limit]
};

export const useAdminAuditLogs = (limit = 50) => {
    return useQuery({
        queryKey: ADMIN_AUDIT_QUERY_KEYS.recent(limit),
        queryFn: () => adminAuditRepo.getRecent(limit),
        staleTime: 1000 * 30
    });
};
