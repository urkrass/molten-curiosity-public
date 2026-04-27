import { supabase } from '../supabase';

/**
 * Subscribes to changes for a specific location.
 * @param {string} locationId - UUID of the location
 * @param {function} onUpdate - Callback when a change occurs
 * @returns {Object} Subscription object (call .unsubscribe())
 */
export const subscribeToLocation = (locationId, onUpdate) => {
    // Filter by location_id column in lots table
    // (Note: Schema needs location_id on lots, or inventory if simple)
    // Assuming 'lots' table tracks items in location
    const channel = supabase
        .channel(`location_${locationId}`)
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'lots',
                filter: `location_id=eq.${locationId}`
            },
            (payload) => {
                console.log(`⚡ Change in Location ${locationId}:`, payload);
                onUpdate(payload);
            }
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
};
