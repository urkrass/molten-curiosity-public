import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { itemsRepo } from '../../lib/repositories/itemsRepo';

export const TRASH_QUERY_KEYS = {
    trash: ['trash']
};

export const useTrashQuery = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: TRASH_QUERY_KEYS.trash,
        queryFn: itemsRepo.getTrashed,
        enabled
    });
};

export const useTrashMutations = () => {
    const queryClient = useQueryClient();

    const restore = useMutation({
        mutationFn: itemsRepo.restore,
        onSuccess: async () => {
            await queryClient.refetchQueries({ queryKey: TRASH_QUERY_KEYS.trash });
            await queryClient.refetchQueries({ queryKey: ['items'] });
        }
    });

    const permanentDelete = useMutation({
        mutationFn: itemsRepo.permanentDelete,
        onSuccess: async () => {
            await queryClient.refetchQueries({ queryKey: TRASH_QUERY_KEYS.trash });
        }
    });

    const emptyTrash = useMutation({
        mutationFn: async () => {
            const trashed = await itemsRepo.getTrashed();
            await Promise.all(trashed.map(item => itemsRepo.permanentDelete(item.id)));
        },
        onSuccess: async () => {
            await queryClient.refetchQueries({ queryKey: TRASH_QUERY_KEYS.trash });
        }
    });

    return { restore, permanentDelete, emptyTrash };
};
