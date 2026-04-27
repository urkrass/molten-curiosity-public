import { supabase } from '../supabase';

export const limsRepo = {
    async getLatestSnapshot() {
        const { data, error } = await supabase
            .from('lims_snapshots')
            .select('*')
            .order('synced_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error) throw error;
        return data || null;
    },

    async getSnapshotItems(snapshotId) {
        if (!snapshotId) return [];
        const { data, error } = await supabase
            .from('lims_snapshot_items')
            .select('*')
            .eq('snapshot_id', snapshotId)
            .order('item_name');

        if (error) throw error;
        return data;
    }
};
