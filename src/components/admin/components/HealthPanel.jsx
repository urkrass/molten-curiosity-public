import React from 'react';
import { Activity } from 'lucide-react';
import clsx from 'clsx';
import { useHealthSnapshots, HEALTH_SNAPSHOTS_QUERY_KEYS } from '../../../hooks/queries/useHealthSnapshots';
import { useAdminAction } from '../../../hooks/useAdminAction';
import { useQueryClient } from '@tanstack/react-query';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

const STATUS_TONES = {
    ok: 'success',
    warn: 'warning',
    fail: 'danger',
    unknown: 'neutral'
};

const getStatusTone = (status) => STATUS_TONES[status] || 'neutral';

export const HealthPanel = ({ controlPlaneStatus }) => {
    const { data: snapshots = [], isLoading } = useHealthSnapshots();
    const { runAction: runProbe, loading: isRunning } = useAdminAction();
    const queryClient = useQueryClient();

    // Local state for immediate feedback (Optimistic UI)
    const [lastRunResult, setLastRunResult] = React.useState(null);
    const [probeFailure, setProbeFailure] = React.useState(null);
    const canRunProbe = controlPlaneStatus?.canRunActions ?? true;

    const handleRun = async () => {
        if (!canRunProbe) return;
        try {
            const data = await runProbe('run_health_check');
            setProbeFailure(data?.status === 'fail'
                ? {
                    state: 'degraded',
                    kind: 'action_failure',
                    message: data.error || 'The health probe reported a failure.',
                    hint: data?.details?.hint || null
                }
                : null);
            // Optimistically update the UI with the result we just got
            if (data?.results) {
                setLastRunResult(data.results);
            }
            // Also invalidate to fetch the persistent log eventually
            queryClient.invalidateQueries({ queryKey: HEALTH_SNAPSHOTS_QUERY_KEYS.all });
        } catch (err) {
            // Error handling is managed by the hook toast
        }
    };

    // Group latest by check name
    const latestChecks = React.useMemo(() => {
        const map = {};

        // 1. Start with historical snapshots
        for (const s of snapshots) {
            if (!map[s.check_name]) { // First one seen is latest
                map[s.check_name] = s;
            }
        }

        // 2. Override with immediate result if available (Priority)
        if (lastRunResult) {
            for (const r of lastRunResult) {
                // Map the API result format to the database format
                map[r.checkName] = {
                    check_name: r.checkName,
                    status: r.status,
                    latency_ms: r.latencyMs,
                    error_message: r.errorMessage
                };
            }
        }

        return map;
    }, [snapshots, lastRunResult]);

    // Group by run_id to visualize "Runs" not "Checks"
    const healthRuns = React.useMemo(() => {
        const runs = {};
        for (const s of snapshots) {
            if (!runs[s.run_id]) {
                runs[s.run_id] = {
                    id: s.run_id,
                    timestamp: s.created_at,
                    status: 'ok',
                    checks: []
                };
            }
            runs[s.run_id].checks.push(s);
            // If any check in the run failed, the run failed
            if (s.status === 'fail') runs[s.run_id].status = 'fail';
            else if (s.status === 'warn' && runs[s.run_id].status !== 'fail') runs[s.run_id].status = 'warn';
        }
        // Convert to array and sort (Oldest first for timeline)
        return Object.values(runs).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }, [snapshots]);

    const checkOrder = ['auth', 'db', 'storage', 'realtime', 'release'];

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <Activity size={20} />
                    <h3>System Health</h3>
                </div>
                <button
                    onClick={handleRun}
                    disabled={isRunning || !canRunProbe}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors disabled:opacity-50"
                >
                    <Activity size={16} className={isRunning ? 'animate-spin' : ''} />
                    {isRunning ? 'Running Probe...' : 'Run Health Check'}
                </button>
            </div>

            <div className="space-y-3 mb-6">
                <ControlPlaneStatusBanner status={controlPlaneStatus} compact />
                <ControlPlaneStatusBanner status={probeFailure} compact />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {checkOrder.map(name => {
                    const result = latestChecks[name];
                    const status = result?.status || 'unknown';
                    const tone = getStatusTone(status);

                    return (
                        <div key={name} className="p-4 rounded-lg bg-gray-50 border border-gray-100 flex flex-col gap-2">
                            <div className="flex flex-col items-start gap-1">
                                <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">{name}</span>
                                <span className={clsx(
                                    'px-2 py-0.5 text-[10px] font-bold rounded-sm uppercase tracking-wider',
                                    tone === 'success' && 'bg-emerald-100 text-emerald-700',
                                    tone === 'warning' && 'bg-amber-100 text-amber-700',
                                    tone === 'danger' && 'bg-rose-100 text-rose-700',
                                    tone === 'neutral' && 'bg-gray-100 text-gray-500'
                                )}>
                                    {status}
                                </span>
                            </div>
                            <div className="text-2xl font-mono text-gray-900">
                                {result?.latency_ms ? `${result.latency_ms}ms` : '-'}
                            </div>
                            {result?.error_message && (
                                <div className="text-xs text-rose-600 truncate" title={result.error_message}>
                                    {result.error_message}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* 24h Timeline Visualization */}
            <div className="mt-8 pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">24h System Timeline (Runs)</h4>
                    <span className="text-xs text-gray-400">{healthRuns.length} runs</span>
                </div>

                <div className="flex gap-[2px] h-6 w-full items-end">
                    {healthRuns.slice(-100).map((run) => {
                        const tone = getStatusTone(run.status);
                        return (
                            <div
                                key={run.id}
                                className={clsx(
                                    'flex-1 rounded-sm opacity-80 hover:opacity-100 transition-opacity min-w-[3px]',
                                    tone === 'success' && 'bg-emerald-400 h-full',
                                    tone === 'warning' && 'bg-amber-400 h-full',
                                    tone === 'danger' && 'bg-rose-500 h-full',
                                    tone === 'neutral' && 'bg-gray-200 h-1/2'
                                )}
                                title={`${new Date(run.timestamp).toLocaleTimeString()} - Status: ${run.status}`}
                            />
                        );
                    })}
                    {healthRuns.length === 0 && (
                        <div className="w-full h-full bg-gray-100 rounded text-[10px] text-gray-400 flex items-center justify-center">
                            No history
                        </div>
                    )}
                </div>
            </div>

            {
                snapshots.length === 0 && !isLoading && (
                    <div className="text-center text-gray-400 py-8 text-sm italic">
                        No health data recorded. Run a probe to initialize.
                    </div>
                )
            }
        </div >
    );
};
