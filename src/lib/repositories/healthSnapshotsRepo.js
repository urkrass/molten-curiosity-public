import { supabase } from '../supabase';

const DEFAULT_LOOKBACK_HOURS = 24;
const DEFAULT_LIMIT = 20000;

export const healthSnapshotsRepo = {
    async getLast24h() {
        const since = new Date(Date.now() - DEFAULT_LOOKBACK_HOURS * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
            .from('health_snapshots')
            .select('id, run_id, check_name, status, latency_ms, error_message, details, actor_user_id, created_at')
            .gte('created_at', since)
            .order('created_at', { ascending: false })
            .limit(DEFAULT_LIMIT);

        if (error) throw error;
        return data || [];
    },

    async insertSnapshots(rows) {
        if (!Array.isArray(rows) || rows.length === 0) return [];
        const { data, error } = await supabase
            .from('health_snapshots')
            .insert(rows)
            .select();

        if (error) throw error;
        return data || [];
    }
};
