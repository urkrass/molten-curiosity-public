import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { systemErrorsRepo } from '../../lib/repositories/systemErrorsRepo';

export const SYSTEM_ERRORS_KEYS = {
    all: ['system_errors'],
    list: (filters) => ['system_errors', 'list', filters]
};

export const useSystemErrors = (filters = {}) => {
    return useQuery({
        queryKey: SYSTEM_ERRORS_KEYS.list(filters),
        queryFn: () => systemErrorsRepo.getErrors(filters),
        refetchInterval: 1000 * 60, // Poll every minute
        staleTime: 1000 * 30,
        placeholderData: (prev) => prev
    });
};

export const useResolveError = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => systemErrorsRepo.resolveError(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: SYSTEM_ERRORS_KEYS.all });
        }
    });
};
