import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

export const useSDS = (itemId) => {
    return useQuery({
        queryKey: ['sds', itemId],
        queryFn: async () => {
            if (!itemId) return [];
            const { data, error } = await supabase
                .from('sds_docs')
                .select('*')
                .eq('item_id', itemId)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data;
        },
        enabled: !!itemId
    });
};

export const useSdsByItemIds = (itemIds = []) => {
    const ids = useMemo(() => {
        const list = Array.isArray(itemIds) ? itemIds.filter(Boolean) : [];
        return Array.from(new Set(list)).sort();
    }, [itemIds]);

    return useQuery({
        queryKey: ['sds', 'by-item-ids', ids],
        queryFn: async () => {
            if (ids.length === 0) return {};
            const { data, error } = await supabase
                .from('sds_docs')
                .select('id, item_id, revision_date, created_at')
                .in('item_id', ids)
                .order('created_at', { ascending: false });

            if (error) throw error;

            return data.reduce((acc, row) => {
                if (!acc[row.item_id]) acc[row.item_id] = [];
                acc[row.item_id].push(row);
                return acc;
            }, {});
        },
        enabled: ids.length > 0,
        staleTime: 1000 * 60 * 5
    });
};

export const useSDSMutations = (itemId) => {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    const addSDS = useMutation({
        mutationFn: async ({ url, revision_date, itemName }) => {
            if (!user) throw new Error("Must be logged in");

            // 1. Insert SDS
            const { data, error } = await supabase
                .from('sds_docs')
                .insert({
                    item_id: itemId,
                    url,
                    revision_date
                })
                .select()
                .single();

            if (error) throw error;

            // 2. Log Activity
            await supabase.from('activity_logs').insert({
                action: 'create',
                entity_type: 'sds',
                entity_id: data.id,
                item_name: itemName || 'Unknown Item',
                actor_user_id: user.id,
                user_name: user.user_metadata?.display_name || user.email,
                details: `Added SDS link: ${url}`
            });

            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['sds', itemId]);
            queryClient.invalidateQueries(['activity_logs']);
        }
    });

    const deleteSDS = useMutation({
        mutationFn: async ({ id, itemName }) => {
            if (!user) throw new Error("Must be logged in");

            const { error } = await supabase
                .from('sds_docs')
                .delete()
                .eq('id', id);

            if (error) throw error;

            // Log Activity
            await supabase.from('activity_logs').insert({
                action: 'delete',
                entity_type: 'sds',
                entity_id: id,
                item_name: itemName || 'Unknown Item',
                actor_user_id: user.id,
                user_name: user.user_metadata?.display_name || user.email,
                details: `Removed SDS`
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['sds', itemId]);
            queryClient.invalidateQueries(['activity_logs']);
        }
    });

    return { addSDS, deleteSDS };
};
