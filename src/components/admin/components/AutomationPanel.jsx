import React, { useState } from 'react';
import { Play, Database, Activity, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAdminAction } from '../../../hooks/useAdminAction';
import { useToast } from '../../../context/ToastContext';
import { useQueryClient } from '@tanstack/react-query';
import { SYNTHETIC_KEYS } from '../../../hooks/queries/useSynthetic';
import { INTEGRITY_QUERY_KEYS } from '../../../hooks/queries/useIntegrity';
import { HEALTH_SNAPSHOTS_QUERY_KEYS } from '../../../hooks/queries/useHealthSnapshots';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

export const AutomationPanel = ({ controlPlaneStatus }) => {
    const { runAction, loading } = useAdminAction();
    const { success, error: toastError, info } = useToast();
    const [history, setHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const queryClient = useQueryClient();
    const canRunControlPlaneActions = controlPlaneStatus?.canRunActions ?? true;

    const fetchHistory = async () => {
        setLoadingHistory(true);

        try {
            // Parallel fetch
            const [syntheticReq, integrityReq] = await Promise.all([
                supabase.from('synthetic_runs').select('*').order('created_at', { ascending: false }).limit(10),
                supabase.from('integrity_runs').select('*').order('started_at', { ascending: false }).limit(10)
            ]);

            const combined = [];

            if (syntheticReq.data) {
                combined.push(...syntheticReq.data.map(r => ({
                    id: r.id,
                    type: 'Synthetic Probe',
                    status: r.status,
                    duration: r.duration_ms,
                    created_at: r.created_at
                })));
            }

            if (integrityReq.data) {
                combined.push(...integrityReq.data.map(r => ({
                    id: r.id,
                    type: 'Integrity Check',
                    status: r.status,
                    duration: r.completed_at ? new Date(r.completed_at).getTime() - new Date(r.started_at).getTime() : null,
                    created_at: r.started_at
                })));
            }

            // Sort by created_at desc
            combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

            setHistory(combined.slice(0, 10));
        } catch (err) {
            toastError(err.message);
        } finally {
            setLoadingHistory(false);
        }
    };

    const handleRunProbe = async () => {
        if (!canRunControlPlaneActions) return;
        try {
            info('Starting Synthetic Probe...');
            const result = await runAction('synthetic_probe', {});

            if (result?.status === 'fail') {
                toastError(result.error || 'Synthetic probe failed.');
                return;
            }

            if (result) {
                success('Probe Completed Successfully');
                await fetchHistory();
                // Invalidate relevant queries to update status panels across the app
                queryClient.invalidateQueries({ queryKey: SYNTHETIC_KEYS.all });
                queryClient.invalidateQueries({ queryKey: HEALTH_SNAPSHOTS_QUERY_KEYS.all });
            }
        } catch (err) {
            console.error('[AutomationPanel] Probe Failed:', err);
        }
    };

    const handleRunIntegrity = async () => {
        if (!canRunControlPlaneActions) return;
        try {
            info('Starting Integrity Checks...');
            const result = await runAction('run_integrity_check', {});

            if (result?.status === 'fail') {
                toastError(result.error || 'Integrity checks failed.');
                return;
            }

            if (result) {
                success('Integrity Checks Completed');
                await fetchHistory();
                // Invalidate integrity queries
                queryClient.invalidateQueries({ queryKey: INTEGRITY_QUERY_KEYS.runs });
                queryClient.invalidateQueries({ queryKey: INTEGRITY_QUERY_KEYS.latestViolations });
            }
        } catch (err) {
            // Error handled by useAdminAction
        }
    };

    // Initial fetch
    React.useEffect(() => {
        fetchHistory();
    }, []);

    return (
        <div className="space-y-6">
            <ControlPlaneStatusBanner status={controlPlaneStatus} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Trigger Cards */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col items-start gap-3 h-full">
                    <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
                        <Activity size={24} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-gray-900">Synthetic User Probe</h3>
                        <p className="text-sm text-gray-500">Simulates a user logging in, reading inventory, and subscribing to changes.</p>
                    </div>
                    <button
                        onClick={handleRunProbe}
                        disabled={loading || !canRunControlPlaneActions}
                        className="mt-auto w-full flex items-center justify-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                        <Play size={16} /> Run Probe
                    </button>
                </div>

                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col items-start gap-3 h-full">
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
                        <Database size={24} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-gray-900">Data Integrity Suite</h3>
                        <p className="text-sm text-gray-500">Runs SQL checks for orphaned records, negative quantities, and constraint violations.</p>
                    </div>
                    <button
                        onClick={handleRunIntegrity}
                        disabled={loading || !canRunControlPlaneActions}
                        className="mt-auto w-full flex items-center justify-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                    >
                        <Play size={16} /> Run Integrity Checks
                    </button>
                </div>
            </div>

            {/* History Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                    <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                        <Clock size={18} /> Run History
                    </h3>
                    <button onClick={fetchHistory} className="text-sm text-indigo-600 hover:text-indigo-800">
                        Refresh
                    </button>
                </div>

                {loadingHistory ? (
                    <div className="p-8 text-center text-gray-500">Loading history...</div>
                ) : (
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-3">Run ID</th>
                                <th className="px-6 py-3">Type</th>
                                <th className="px-6 py-3">Status</th>
                                <th className="px-6 py-3">Duration</th>
                                <th className="px-6 py-3">Time</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {history.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                                        No runs recorded yet.
                                    </td>
                                </tr>
                            ) : (
                                history.map(run => (
                                    <tr key={run.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-3 font-mono text-xs text-gray-500">
                                            {run.id.slice(0, 8)}...
                                        </td>
                                        <td className="px-6 py-3">
                                            {run.type}
                                        </td>
                                        <td className="px-6 py-3">
                                            <StatusBadge status={run.status} />
                                        </td>
                                        <td className="px-6 py-3 text-gray-500">
                                            {run.duration ? `${run.duration}ms` : '-'}
                                        </td>
                                        <td className="px-6 py-3 text-gray-500">
                                            {new Date(run.created_at).toLocaleString()}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

const StatusBadge = ({ status }) => {
    if (status === 'ok' || status === 'completed' || status === 'success') {
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle size={12} /> Success</span>;
    }
    if (status === 'fail' || status === 'failed' || status === 'error') {
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><AlertTriangle size={12} /> Failed</span>;
    }
    return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Running</span>;
};
