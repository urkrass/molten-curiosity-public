import React from 'react';
import { AlertCircle, CheckCircle, Clock, RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { useSystemErrors, useResolveError } from '../../../hooks/queries/useSystemErrors';

export const ErrorLogPanel = () => {
    const { data: errors = [], isLoading, isError, error, refetch: refresh, isRefetching } = useSystemErrors();
    const { mutate: resolve, isPending: isResolving } = useResolveError();

    const [expandedIds, setExpandedIds] = React.useState(new Set());

    const toggleExpand = (id) => {
        const newSet = new Set(expandedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setExpandedIds(newSet);
    };

    if (isLoading) {
        return <div className="p-6 text-center text-gray-400">Loading error logs...</div>;
    }

    // If we have no data and hitting an error, show the error state.
    // If we DO have data, we just show a subtle indicator below instead of replacing the whole UI.
    if (isError && errors.length === 0) {
        return (
            <div className="p-6 bg-red-50 text-red-600 rounded-xl border border-red-200">
                <h4 className="font-bold">Error Fetching Logs</h4>
                <p className="text-sm font-mono mt-2">{error?.message}</p>
                <p className="text-xs mt-2">Check if 'system_errors' table exists.</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <AlertCircle size={20} className="text-gray-600" />
                    <h3>System Errors</h3>
                    {isError && (
                        <span className="ml-2 text-xs text-red-500 bg-red-50 px-2 py-1 rounded border border-red-100 flex items-center gap-1">
                            <AlertCircle size={10} /> Connection Unstable
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => refresh()}
                        className={clsx("btn btn-xs btn-ghost text-gray-400", isRefetching && "animate-spin")}
                        title="Refresh Logs"
                    >
                        <RefreshCw size={14} />
                    </button>
                    <div className="text-xs text-gray-400">
                        Auto-refreshing
                    </div>
                </div>
            </div>

            <div className="space-y-3">
                {errors.length === 0 ? (
                    <div className="p-8 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200 text-gray-500">
                        No errors recorded. System is healthy.
                    </div>
                ) : (
                    errors.map(err => {
                        const isExpanded = expandedIds.has(err.id);
                        return (
                            <div
                                key={err.id}
                                className={clsx(
                                    "border rounded-lg transition-colors overflow-hidden",
                                    err.resolved ? "bg-gray-50 border-gray-200 opacity-75" : "bg-white border-red-100 shadow-sm"
                                )}
                            >
                                <div
                                    className="p-4 flex items-start gap-4 cursor-pointer hover:bg-gray-50"
                                    onClick={() => toggleExpand(err.id)}
                                >
                                    <div className={clsx(
                                        "mt-1 p-1.5 rounded-full shrink-0",
                                        err.resolved ? "bg-gray-200 text-gray-500" : "bg-red-100 text-red-600"
                                    )}>
                                        {err.resolved ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-sm text-gray-900">{err.error_type || 'Unknown Error'}</span>
                                            <span className="text-xs text-gray-400 flex items-center gap-1">
                                                <Clock size={12} />
                                                {new Date(err.created_at).toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="text-sm text-gray-600 mt-1 line-clamp-1 font-mono">
                                            {err.message}
                                        </div>
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="text-[10px] uppercase font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                                {err.service}
                                            </span>
                                            {err.severity === 'critical' && (
                                                <span className="text-[10px] uppercase font-bold text-white bg-red-600 px-1.5 py-0.5 rounded">
                                                    CRITICAL
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {isExpanded && (
                                    <div className="px-4 pb-4 pt-0">
                                        <div className="mt-2 p-3 bg-gray-900 rounded-md overflow-x-auto">
                                            <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">
                                                {err.message}
                                                {'\n'}
                                                {err.details ? JSON.stringify(err.details, null, 2) : ''}
                                                {'\n'}
                                                {err.stack_trace}
                                            </pre>
                                        </div>
                                        {!err.resolved && (
                                            <div className="mt-3 flex justify-end">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        resolve(err.id);
                                                    }}
                                                    disabled={isResolving}
                                                    className="btn btn-xs btn-outline"
                                                >
                                                    Mark Resolved
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};
