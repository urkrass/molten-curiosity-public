import { supabase } from '../supabase';

/**
 * Subscribes to inventory table changes.
 * @param {function} onUpdate - Callback when a change occurs
 * @returns {function} unsubscribe function
 */
export const subscribeToInventory = (onUpdate) => {
    const channel = supabase
        .channel('inventory_updates')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'inventory'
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
