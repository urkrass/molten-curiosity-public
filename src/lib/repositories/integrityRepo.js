import { supabase } from '../supabase';

export const integrityRepo = {
    // 1. Get all configured checks
    async getChecks() {
        // We use the admin client context usually, but for read-only UI, 
        // the authenticated user with 'admin' role can read via RLS.
        const { data, error } = await supabase
            .from('integrity_checks')
            .select('*')
            .order('check_name');

        if (error) throw error;
        return data || [];
    },

    // 2. Get recent runs with summary
    async getRecentRuns(limit = 10) {
        const { data, error } = await supabase
            .from('integrity_runs')
            .select('*')
            .order('started_at', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return data || [];
    },

    // 3. Get violations for a specific run
    async getRunViolations(runId) {
        const { data, error } = await supabase
            .from('integrity_violations')
            .select(`
                *,
                integrity_checks (
                    check_name,
                    fix_hint,
                    remediation_action
                )
            `)
            .eq('run_id', runId);

        if (error) throw error;
        return data || [];
    },

    // 4. Get active violations (from the LATEST completed run for each check)
    // This is complex in SQL. For now, let's just get the latest run's violations.
    async getLatestViolations() {
        // Fetch latest completed run
        const { data: runs } = await supabase
            .from('integrity_runs')
            .select('id')
            .eq('status', 'failed') // Only runs with failures
            .order('completed_at', { ascending: false })
            .limit(1);

        if (!runs || runs.length === 0) return [];

        return this.getRunViolations(runs[0].id);
    }
};
