import { supabase } from '../supabase';

const DEFAULT_LOOKBACK_HOURS = 24;
const DEFAULT_LIMIT = 2000;

export const syntheticRunsRepo = {
    async getLast24h() {
        const since = new Date(Date.now() - DEFAULT_LOOKBACK_HOURS * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
            .from('synthetic_runs')
            .select(
                'id, flow_name, status, duration_ms, error_message, source, environment, details, actor_user_id, created_at, synthetic_steps (id, step_name, status, latency_ms, error_message, details, step_order, created_at)'
            )
            .gte('created_at', since)
            .order('created_at', { ascending: false })
            .order('step_order', { ascending: true, foreignTable: 'synthetic_steps' })
            .limit(DEFAULT_LIMIT);

        if (error) throw error;
        return data || [];
    },

    async insertRun(run) {
        const { data, error } = await supabase
            .from('synthetic_runs')
            .insert(run)
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    async insertSteps(steps) {
        if (!Array.isArray(steps) || steps.length === 0) return [];
        const { data, error } = await supabase
            .from('synthetic_steps')
            .insert(steps)
            .select();

        if (error) throw error;
        return data || [];
    },

    async insertRunWithSteps(run, steps) {
        const insertedRun = await this.insertRun(run);
        const rows = (steps || []).map((step) => ({
            ...step,
            run_id: insertedRun.id
        }));
        await this.insertSteps(rows);
        return insertedRun;
    }
};
