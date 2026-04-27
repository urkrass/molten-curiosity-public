import { useMutation, useQueryClient } from '@tanstack/react-query';
import { itemsRepo } from '../../lib/repositories/itemsRepo';
import { QUERY_KEYS } from './useItemsQuery';

export const useInventoryMutations = () => {
    const queryClient = useQueryClient();

    const addItem = useMutation({
        mutationFn: itemsRepo.create,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        }
    });

    const updateItem = useMutation({
        mutationFn: ({ id, updates }) => itemsRepo.update(id, updates),
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
            await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.item(data.id) });
        }
    });

    const deleteItem = useMutation({
        mutationFn: itemsRepo.delete,
        onSuccess: async () => {
            await queryClient.refetchQueries({ queryKey: QUERY_KEYS.items });
        }
    });

    return {
        addItem,
        updateItem,
        deleteItem
    };
};
