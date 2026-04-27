import React from 'react';
import { Bot, CheckCircle, AlertCircle, Timer } from 'lucide-react';
import { useLatestSyntheticRun, useSyntheticSteps } from '../../../hooks/queries/useSynthetic';
import { appEnv } from '../../../lib/appEnv';
import clsx from 'clsx';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

export const SyntheticPanel = ({ controlPlaneStatus }) => {
    // 1. Fetch Latest Run
    const { data: run, isLoading: runLoading } = useLatestSyntheticRun();

    // 2. Fetch Steps for that run
    const { data: steps = [] } = useSyntheticSteps(run?.id);

    const StatusIcon = ({ status, size = 16 }) => {
        if (status === 'ok') return <CheckCircle size={size} className="text-emerald-500" />;
        if (status === 'fail') return <AlertCircle size={size} className="text-rose-500" />;
        return <div className="w-4 h-4 rounded-full bg-gray-200 animate-pulse" />;
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 opacity-80 hover:opacity-100 transition-opacity">
            {/* Header */}
            <div className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
                <Bot size={20} className="text-indigo-600" />
                <h3>Synthetic User Status</h3>
                {appEnv.isProduction && (
                    <span className="ml-2 text-xs px-2 py-0.5 rounded-full border border-rose-200 bg-rose-50 text-rose-700 font-bold uppercase">
                        PROD
                    </span>
                )}
                {run && (
                    <span className={clsx("ml-2 text-xs px-2 py-0.5 rounded-full border",
                        run.status === 'ok' ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-rose-50 border-rose-200 text-rose-700"
                    )}>
                        {run.status.toUpperCase()}
                    </span>
                )}
            </div>

            <div className="mb-4">
                <ControlPlaneStatusBanner status={controlPlaneStatus} compact />
            </div>

            {/* Run Summary */}
            {run && (
                <div className="mb-4 text-xs text-gray-500 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                        <Timer size={12} />
                        <span>Duration: {run.duration_ms}ms</span>
                    </div>
                    <span>{new Date(run.created_at).toLocaleTimeString()}</span>
                </div>
            )}

            {/* Steps List */}
            <div className="space-y-2">
                {!run && !runLoading && (
                    <div className="p-4 text-center text-sm text-gray-400 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                        No synthetic runs recorded yet.
                    </div>
                )}

                {steps.map(step => (
                    <div key={step.id} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg border border-gray-100 hover:border-gray-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <StatusIcon status={step.status} />
                            <div className="flex flex-col">
                                <span className="text-sm font-medium text-gray-700 capitalize">
                                    {step.step_name.replace(/_/g, ' ')}
                                </span>
                                {step.error_message && (
                                    <span className="text-[10px] text-rose-600 max-w-[200px] truncate" title={step.error_message}>
                                        {step.error_message}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="text-xs text-gray-400 font-mono">
                            {step.latency_ms}ms
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-4 text-[10px] text-gray-400 text-center">
                Robot: e2e-labtech@example.com (Real Auth)
            </div>
        </div>
    );
};
