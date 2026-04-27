import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { consumptionRepo } from '../../lib/repositories/consumptionRepo';

export const CONSUMPTION_QUERY_KEYS = {
    recent: (filters) => ['consumption_logs', 'recent', filters]
};

export const useConsumptionQuery = (filters = {}) => {
    return useQuery({
        queryKey: CONSUMPTION_QUERY_KEYS.recent(filters),
        queryFn: () => consumptionRepo.getRecent(filters),
        staleTime: 1000 * 30
    });
};

export const useConsumptionMutations = () => {
    const queryClient = useQueryClient();

    const invalidateOperationalQueries = () => {
        queryClient.invalidateQueries({ queryKey: ['consumption_logs'] });
        queryClient.invalidateQueries({ queryKey: ['lots'] });
        queryClient.invalidateQueries({ queryKey: ['containers'] });
        queryClient.invalidateQueries({ queryKey: ['items'] });
        queryClient.invalidateQueries({ queryKey: ['inventory_logs'] });
        queryClient.invalidateQueries({ queryKey: ['activity_logs'] });
        queryClient.invalidateQueries({ queryKey: ['waste_containers'] });
    };

    const createConsumption = useMutation({
        mutationFn: consumptionRepo.create,
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['consumption_logs'] });
            if (variables?.item_id) {
                queryClient.invalidateQueries({ queryKey: CONSUMPTION_QUERY_KEYS.recent({ itemId: variables.item_id }) });
            }
            if (variables?.lot_id) {
                queryClient.invalidateQueries({ queryKey: CONSUMPTION_QUERY_KEYS.recent({ lotId: variables.lot_id }) });
            }
        }
    });

    const consumeAtomic = useMutation({
        mutationFn: consumptionRepo.consumeAtomic,
        onSuccess: () => {
            invalidateOperationalQueries();
        }
    });

    const adjustAtomic = useMutation({
        mutationFn: consumptionRepo.adjustAtomic,
        onSuccess: () => {
            invalidateOperationalQueries();
        }
    });

    const consumeToWasteAtomic = useMutation({
        mutationFn: consumptionRepo.consumeToWasteAtomic,
        onSuccess: () => {
            invalidateOperationalQueries();
        }
    });

    const disposeAtomic = useMutation({
        mutationFn: consumptionRepo.disposeAtomic,
        onSuccess: () => {
            invalidateOperationalQueries();
        }
    });

    const logWasteAtomic = useMutation({
        mutationFn: consumptionRepo.logWasteAtomic,
        onSuccess: () => {
            invalidateOperationalQueries();
        }
    });

    return { createConsumption, consumeAtomic, adjustAtomic, consumeToWasteAtomic, disposeAtomic, logWasteAtomic };
};
