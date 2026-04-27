import { supabase } from '../supabase';

/**
 * Subscribes to lot changes for a specific item.
 * @param {string} itemId - UUID of the inventory item
 * @param {function} onUpdate - Callback when a change occurs
 * @returns {function} unsubscribe function
 */
export const subscribeToItem = (itemId, onUpdate) => {
    const channel = supabase
        .channel(`item_${itemId}`)
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'lots',
                filter: `item_id=eq.${itemId}`
            },
            (payload) => {
                onUpdate(payload);
            }
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
};
