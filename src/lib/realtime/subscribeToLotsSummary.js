import { supabase } from '../supabase';

/**
 * Subscribes to lots + inventory changes for location summaries.
 * @param {function} onUpdate - Callback when a change occurs
 * @returns {function} unsubscribe function
 */
export const subscribeToLotsSummary = (onUpdate) => {
    const channel = supabase
        .channel('location_state')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'lots'
            },
            (payload) => {
                onUpdate(payload);
            }
        )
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
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'locations'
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
