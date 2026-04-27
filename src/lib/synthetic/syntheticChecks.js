import { supabase } from '../supabase';

export const SYNTHETIC_FLOWS = {
    coreInventory: 'core_inventory_flow'
};

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

const buildStepResult = ({
    stepName,
    status,
    latencyMs,
    errorMessage = null,
    details = {}
}) => ({
    stepName,
    status,
    latencyMs,
    errorMessage,
    details
});

const runAuthStep = async () => {
    const start = nowMs();
    try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data?.user) {
            return buildStepResult({
                stepName: 'auth_check',
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: error?.message || 'No authenticated user.'
            });
        }
        return buildStepResult({
            stepName: 'auth_check',
            status: 'ok',
            latencyMs: Math.round(nowMs() - start),
            details: { userId: data.user.id, email: data.user.email || null }
        });
    } catch (err) {
        return buildStepResult({
            stepName: 'auth_check',
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Auth check failed.'
        });
    }
};

const runInventorySummaryStep = async () => {
    const start = nowMs();
    try {
        const { count, error } = await supabase
            .from('inventory')
            .select('id', { count: 'exact', head: true });

        if (error) {
            return buildStepResult({
                stepName: 'inventory_summary',
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: error.message || 'Inventory summary failed.'
            });
        }

        if (!count || count === 0) {
            return buildStepResult({
                stepName: 'inventory_summary',
                status: 'warn',
                latencyMs: Math.round(nowMs() - start),
                details: { count: 0 }
            });
        }

        return buildStepResult({
            stepName: 'inventory_summary',
            status: 'ok',
            latencyMs: Math.round(nowMs() - start),
            details: { count }
        });
    } catch (err) {
        return buildStepResult({
            stepName: 'inventory_summary',
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Inventory summary failed.'
        });
    }
};

const runLocationStateStep = async () => {
    const start = nowMs();
    try {
        const { data, error } = await supabase
            .from('location_state_summary')
            .select('location_id, location_name, item_count, lot_count, total_quantity')
            .order('item_count', { ascending: false })
            .limit(1);

        if (error) {
            return buildStepResult({
                stepName: 'location_state',
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: error.message || 'Location state fetch failed.'
            });
        }

        if (!data || data.length === 0) {
            return buildStepResult({
                stepName: 'location_state',
                status: 'warn',
                latencyMs: Math.round(nowMs() - start),
                details: { count: 0 }
            });
        }

        const state = data[0];
        return buildStepResult({
            stepName: 'location_state',
            status: 'ok',
            latencyMs: Math.round(nowMs() - start),
            details: {
                locationId: state.location_id,
                locationName: state.location_name,
                itemCount: state.item_count,
                lotCount: state.lot_count,
                totalQuantity: state.total_quantity
            }
        });
    } catch (err) {
        return buildStepResult({
            stepName: 'location_state',
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Location state fetch failed.'
        });
    }
};

const FLOW_DEFINITIONS = [
    {
        name: SYNTHETIC_FLOWS.coreInventory,
        steps: [runAuthStep, runInventorySummaryStep, runLocationStateStep]
    }
];

const pickWorstStatus = (current, next) => {
    if (!current) return next;
    const priority = { ok: 1, warn: 2, fail: 3 };
    return (priority[next] || 0) > (priority[current] || 0) ? next : current;
};

const summarizeSteps = (steps) => {
    const summary = {};
    steps.forEach((step) => {
        if (step.stepName === 'inventory_summary') summary.inventoryCount = step.details?.count ?? null;
        if (step.stepName === 'location_state') summary.locationName = step.details?.locationName || null;
    });
    return summary;
};

export const runSyntheticChecks = async ({
    user,
    source = 'manual',
    environment = null,
    flows = FLOW_DEFINITIONS
} = {}) => {
    const results = [];

    for (const flow of flows) {
        const start = nowMs();
        const steps = [];
        let status = 'ok';
        let errorMessage = null;

        for (let index = 0; index < flow.steps.length; index += 1) {
            const runStep = flow.steps[index];
            const stepResult = await runStep();
            steps.push({
                step_name: stepResult.stepName,
                status: stepResult.status,
                latency_ms: stepResult.latencyMs,
                error_message: stepResult.errorMessage,
                details: stepResult.details,
                step_order: index + 1
            });

            status = pickWorstStatus(status, stepResult.status);
            if (stepResult.status === 'fail') {
                errorMessage = stepResult.errorMessage || 'Synthetic step failed.';
                break;
            }
            if (stepResult.status === 'warn' && !errorMessage) {
                errorMessage = stepResult.errorMessage || null;
            }
        }

        results.push({
            run: {
                flow_name: flow.name,
                status,
                duration_ms: Math.round(nowMs() - start),
                error_message: errorMessage,
                source,
                environment,
                details: summarizeSteps(steps),
                actor_user_id: user?.id || null
            },
            steps
        });
    }

    return results;
};
