import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export const SYNTHETIC_KEYS = {
    all: ['synthetic_runs'],
    latest: (flowName) => ['synthetic_runs', 'latest', flowName],
    history: (limit) => ['synthetic_runs', 'history', limit],
    steps: (runId) => ['synthetic_steps', runId]
};

// Fetch the most recent run for a specific flow
export function useLatestSyntheticRun(flowName = 'e2e_user_journey') {
    return useQuery({
        queryKey: SYNTHETIC_KEYS.latest(flowName),
        queryFn: async () => {
            const { data, error } = await supabase
                .from('synthetic_runs')
                .select('*')
                .eq('flow_name', flowName)
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "No rows", which is fine
            return data;
        }
    });
}

// Fetch run history
export function useSyntheticHistory(limit = 20) {
    return useQuery({
        queryKey: SYNTHETIC_KEYS.history(limit),
        queryFn: async () => {
            const { data, error } = await supabase
                .from('synthetic_runs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) throw error;
            return data;
        }
    });
}

// Fetch steps for a specific run
export function useSyntheticSteps(runId) {
    return useQuery({
        queryKey: SYNTHETIC_KEYS.steps(runId),
        queryFn: async () => {
            if (!runId) return [];
            const { data, error } = await supabase
                .from('synthetic_steps')
                .select('*')
                .eq('run_id', runId)
                .order('step_order', { ascending: true });

            if (error) throw error;
            return data;
        },
        enabled: !!runId
    });
}
