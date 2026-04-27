import { supabase } from '../supabase';

const DEFAULT_LIMIT = 100;

export const systemErrorsRepo = {
    /**
     * Fetch recent system errors.
     * @param {Object} options
     * @param {number} options.limit
     * @param {string} options.severity - Optional filter
     */
    async getErrors({ limit = 100, severity = null } = {}) {
        let query = supabase
            .from('system_errors')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(limit);

        if (severity) {
            query = query.eq('severity', severity);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    async resolveError(id) {
        // For resolving, we can keeping using direct DB if RLS allows, or switch to Edge Function too.
        // For now, let's keep direct DB for resolution as it's an UPDATE, which might have different RLS.
        // But to be safe and consistent, let's assume we might move this too efficiently later.
        // Per plan, only fetching was identified as broken "Loading...".
        // Let's stick to fixing the fetch first.
        const { error } = await supabase
            .from('system_errors')
            .update({ resolved: true, resolved_at: new Date() })
            .eq('id', id);

        if (error) throw error;
        return true;
    }
};
