import { supabase } from '../supabase';

export const adminAuditRepo = {
    async getRecent(limit = 50) {
        const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 50;
        const { data, error } = await supabase
            .from('admin_audit_logs')
            .select('id, actor_user_id, actor_email, actor_role, action, target_type, target_id, details, created_at')
            .order('created_at', { ascending: false })
            .limit(safeLimit);

        if (error) throw error;
        return data;
    },

    async logAction(entry) {
        const { data, error } = await supabase
            .from('admin_audit_logs')
            .insert([entry])
            .select()
            .single();

        if (error) throw error;
        return data;
    }
};
