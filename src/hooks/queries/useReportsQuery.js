import { useQuery } from '@tanstack/react-query';
import { reportsRepo } from '../../lib/repositories/reportsRepo';

export const REPORT_QUERY_KEYS = {
    expiring: (params) => ['reports', 'expiring', params],
    lowStock: (params) => ['reports', 'low_stock', params],
    highHazard: (params) => ['reports', 'high_hazard', params],
    movement: (params) => ['reports', 'movement', params]
};

export const useExpiringReportQuery = (params) => {
    return useQuery({
        queryKey: REPORT_QUERY_KEYS.expiring(params),
        queryFn: () => reportsRepo.getExpiringLots(params),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 60
    });
};

export const useLowStockReportQuery = (params) => {
    return useQuery({
        queryKey: REPORT_QUERY_KEYS.lowStock(params),
        queryFn: () => reportsRepo.getLowStockItems(params),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 60 * 2
    });
};

export const useHighHazardReportQuery = (params) => {
    return useQuery({
        queryKey: REPORT_QUERY_KEYS.highHazard(params),
        queryFn: () => reportsRepo.getHighHazardItems(params),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 60 * 2
    });
};

export const useMovementReportQuery = (params) => {
    return useQuery({
        queryKey: REPORT_QUERY_KEYS.movement(params),
        queryFn: () => reportsRepo.getMovementLogs(params),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 30
    });
};
