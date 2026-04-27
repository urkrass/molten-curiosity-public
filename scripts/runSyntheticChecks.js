import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
const email = process.env.SYNTHETIC_USER_EMAIL;
const password = process.env.SYNTHETIC_USER_PASSWORD;
const environment = process.env.VITE_APP_ENV || process.env.NODE_ENV || 'unknown';

const required = [
    ['VITE_SUPABASE_URL', supabaseUrl],
    ['VITE_SUPABASE_ANON_KEY', supabaseAnonKey],
    ['SYNTHETIC_USER_EMAIL', email],
    ['SYNTHETIC_USER_PASSWORD', password]
];

const missing = required.filter(([, value]) => !value).map(([key]) => key);
if (missing.length) {
    console.error(`Missing env vars: ${missing.join(', ')}`);
    process.exit(1);
}

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

const buildStepResult = ({ stepName, status, latencyMs, errorMessage = null, details = {} }) => ({
    stepName,
    status,
    latencyMs,
    errorMessage,
    details
});

const runAuthStep = async (client) => {
    const start = nowMs();
    try {
        const { data, error } = await client.auth.getUser();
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

const runInventorySummaryStep = async (client) => {
    const start = nowMs();
    try {
        const { count, error } = await client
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

const runLocationStateStep = async (client) => {
    const start = nowMs();
    try {
        const { data, error } = await client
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

const runRealtimeStep = async (client) => {
    const start = nowMs();
    try {
        // Create a temporary channel and try to subscribe
        const channel = client.channel('synthetic-probe-' + Date.now());

        const subscribePromise = new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Realtime subscription timed out (5000ms)'));
            }, 5000);

            channel.subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    clearTimeout(timeout);
                    resolve(status);
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                    clearTimeout(timeout);
                    reject(new Error(`Subscription failed with status: ${status}`));
                }
            });
        });

        await subscribePromise;
        await client.removeChannel(channel);

        return buildStepResult({
            stepName: 'realtime_connect',
            status: 'ok',
            latencyMs: Math.round(nowMs() - start),
            details: { channel: 'created_and_removed' }
        });
    } catch (err) {
        return buildStepResult({
            stepName: 'realtime_connect',
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Realtime subscription failed'
        });
    }
};

const pickWorstStatus = (current, next) => {
    if (!current) return next;
    const priority = { ok: 1, warn: 2, fail: 3 };
    return (priority[next] || 0) > (priority[current] || 0) ? next : current;
};

const runFlow = async (client, actorUserId) => {
    const start = nowMs();
    const steps = [];
    let status = 'ok';
    let errorMessage = null;

    const runners = [runAuthStep, runInventorySummaryStep, runLocationStateStep, runRealtimeStep];
    for (let index = 0; index < runners.length; index += 1) {
        const result = await runners[index](client);
        steps.push({
            step_name: result.stepName,
            status: result.status,
            latency_ms: result.latencyMs,
            error_message: result.errorMessage,
            details: result.details,
            step_order: index + 1
        });
        status = pickWorstStatus(status, result.status);
        if (result.status === 'fail') {
            errorMessage = result.errorMessage || 'Synthetic step failed.';
            break;
        }
        if (result.status === 'warn' && !errorMessage) {
            errorMessage = result.errorMessage || null;
        }
    }

    const run = {
        flow_name: 'core_inventory_flow',
        status,
        duration_ms: Math.round(nowMs() - start),
        error_message: errorMessage,
        source: 'ci',
        environment,
        details: {
            inventoryCount: steps.find((step) => step.step_name === 'inventory_summary')?.details?.count ?? null,
            locationName: steps.find((step) => step.step_name === 'location_state')?.details?.locationName || null,
            realtimeOk: steps.find((step) => step.step_name === 'realtime_connect')?.status === 'ok'
        },
        actor_user_id: actorUserId
    };

    return { run, steps };
};

const main = async () => {
    const client = createClient(supabaseUrl, supabaseAnonKey);
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
        console.error(`Synthetic sign-in failed: ${error.message}`);
        process.exit(1);
    }

    const actorUserId = data?.user?.id;
    if (!actorUserId) {
        console.error('Synthetic sign-in returned no user id.');
        process.exit(1);
    }

    const { run, steps } = await runFlow(client, actorUserId);

    const { data: insertedRun, error: runError } = await client
        .from('synthetic_runs')
        .insert(run)
        .select()
        .single();

    if (runError) {
        console.error(`Failed to insert synthetic run: ${runError.message}`);
        process.exit(1);
    }

    const stepRows = steps.map((step) => ({
        ...step,
        run_id: insertedRun.id
    }));

    const { error: stepError } = await client.from('synthetic_steps').insert(stepRows);
    if (stepError) {
        console.error(`Failed to insert synthetic steps: ${stepError.message}`);
        process.exit(1);
    }

    console.log(`Synthetic flow status: ${run.status}`);
    if (run.status === 'fail') {
        process.exit(1);
    }
};

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
