import { useQuery } from '@tanstack/react-query';
import { logsRepo } from '../../lib/repositories/logsRepo';
import { lotsRepo } from '../../lib/repositories/lotsRepo';

export const useRecentlyMovedItemIds = ({ days = 7, enabled = true } = {}) => {
    return useQuery({
        queryKey: ['inventory', 'recently_moved_items', days],
        queryFn: async () => {
            const moves = await logsRepo.getRecentMoves({ days });
            const lotIds = Array.from(new Set((moves || []).map((entry) => entry.entity_id).filter(Boolean)));
            if (lotIds.length === 0) return [];
            const lots = await lotsRepo.getByIds(lotIds);
            const itemIds = Array.from(new Set((lots || []).map((lot) => lot.item_id).filter(Boolean)));
            return itemIds;
        },
        enabled,
        staleTime: 1000 * 60,
        placeholderData: []
    });
};
