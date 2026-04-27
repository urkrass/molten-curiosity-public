import { supabase } from '../supabase';

export const logsRepo = {
    // Activity Logs
    async getRecentActivity(limit = 20) {
        const { data, error } = await supabase
            .from('activity_logs')
            .select('*')
            .order('timestamp', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return data;
    },

    async logActivity(logEntry) {
        // logEntry: { action, item_name, details, reason, user_name, actor_user_id, entity_type, entity_id, from_location_id, to_location_id }
        const { error } = await supabase
            .from('activity_logs')
            .insert([logEntry]);
        if (error) throw error;
        return true;
    },

    async getRecentMoves({ days = 7, limit = 250 } = {}) {
        const since = new Date(Date.now() - Number(days || 7) * 24 * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
            .from('activity_logs')
            .select('entity_id, timestamp')
            .eq('action', 'Moved')
            .eq('entity_type', 'lot')
            .gte('timestamp', since)
            .order('timestamp', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return data || [];
    },

    // Waste Logs
    async getWasteLogs() {
        const { data, error } = await supabase
            .from('waste_logs')
            .select('*')
            .order('date', { ascending: false });
        if (error) throw error;
        return data;
    },

    async logWaste(wasteEntry) {
        const { data, error } = await supabase
            .from('waste_logs')
            .insert([wasteEntry])
            .select()
            .single();
        if (error) throw error;
        return data;
    }
};
