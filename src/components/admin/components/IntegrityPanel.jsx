import React from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import clsx from 'clsx';
import { useIntegrityChecks, useIntegrityRuns, useLatestViolations } from '../../../hooks/queries/useIntegrity';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

export const IntegrityPanel = ({ controlPlaneStatus }) => {
    const { data: checks = [] } = useIntegrityChecks();
    const { data: violations = [] } = useLatestViolations();
    const { data: runs = [] } = useIntegrityRuns();

    // Calculate overall status
    const activeViolationCount = violations.length;
    const lastRun = runs[0]; // Most recent run
    const lastRunTime = lastRun ? new Date(lastRun.started_at).toLocaleString() : 'Never';

    // Map violations to checks for quick lookup
    const violationMap = React.useMemo(() => {
        const map = {};
        for (const v of violations) {
            if (!map[v.check_name]) {
                map[v.check_name] = [];
            }
            map[v.check_name].push(v);
        }
        return map;
    }, [violations]);

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <ShieldCheck size={20} className={activeViolationCount > 0 ? 'text-rose-500' : 'text-emerald-500'} />
                    <h3>Data Integrity</h3>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">Last run: {lastRunTime}</span>
                </div>
            </div>

            <div className="mb-6">
                <ControlPlaneStatusBanner status={controlPlaneStatus} compact />
            </div>

            {/* Active Violations Alert */}
            {activeViolationCount > 0 && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-lg animate-fade-in">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="text-rose-600 shrink-0 mt-0.5" size={18} />
                        <div>
                            <h4 className="text-sm font-bold text-rose-800">
                                {activeViolationCount} Data Regulation Violation{activeViolationCount !== 1 ? 's' : ''} Detected
                            </h4>
                            <p className="text-xs text-rose-600 mt-1">
                                Creating invalid states or orphaned records. Immediate remediation recommended.
                            </p>

                            <div className="mt-3 space-y-2">
                                {violations.slice(0, 3).map((v) => (
                                    <div key={v.id} className="text-xs bg-white/50 p-2 rounded border border-rose-100 flex justify-between items-center">
                                        <span className="font-mono text-rose-900">{v.check_name}: {v.violating_record_id}</span>
                                        <span className="text-rose-500 italic">
                                            {v.details?.name || 'Details view pending'}
                                        </span>
                                    </div>
                                ))}
                                {violations.length > 3 && (
                                    <div className="text-xs text-rose-500 italic pt-1 text-center">
                                        + {violations.length - 3} more violations...
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Checks Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {checks.length === 0 ? (
                    <div className="col-span-full text-center text-gray-400 text-sm py-4">No checks configured.</div>
                ) : (
                    checks.map(check => {
                        const checkViolations = violationMap[check.check_name] || [];
                        const isFailing = checkViolations.length > 0;
                        const statusColor = isFailing ? 'bg-rose-50 border-rose-100' : 'bg-gray-50 border-gray-100';

                        return (
                            <div key={check.code} className={clsx("p-2 rounded-lg border flex items-center justify-between transition-colors", statusColor)}>
                                <div className="flex items-center gap-2 overflow-hidden">
                                    {isFailing ? (
                                        <XCircle size={16} className="text-rose-500 shrink-0" />
                                    ) : (
                                        <CheckCircle size={16} className="text-emerald-500 shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                        <div className="text-xs font-medium text-gray-900 flex items-center gap-1.5 truncate">
                                            {check.check_name}
                                            <span className="text-[10px] bg-gray-200 text-gray-500 px-1 py-0.5 rounded font-mono hidden xl:inline-block">
                                                {check.code}
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-gray-500 truncate max-w-[150px]" title={check.description}>{check.description}</div>
                                    </div>
                                </div>

                                {isFailing ? (
                                    <div className="text-right shrink-0">
                                        <div className="text-xs font-bold text-rose-600">{checkViolations.length} Err</div>
                                    </div>
                                ) : (
                                    <div className="text-right shrink-0">
                                        <div className="text-xs font-medium text-emerald-600">Health</div>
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
