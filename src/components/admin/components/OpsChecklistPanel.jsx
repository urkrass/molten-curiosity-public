import React, { useState } from 'react';
import { ClipboardCheck, ExternalLink, CheckSquare, Square } from 'lucide-react';
import clsx from 'clsx';
import { useToast } from '../../../context/ToastContext';

export const OpsChecklistPanel = () => {
    // In a real app, this state might be persisted API-side or via localStorage
    const [checks, setChecks] = useState({
        backup: false,
        logs: false,
        probe: false,
        dr_plan: false
    });
    const { success } = useToast();

    const handleCheck = (key) => {
        setChecks(prev => {
            const next = { ...prev, [key]: !prev[key] };
            if (Object.values(next).every(Boolean) && !Object.values(prev).every(Boolean)) {
                success("All operational checks passed!");
            }
            return next;
        });
    };

    const items = [
        {
            key: 'backup',
            label: 'Verify Last Backup',
            desc: 'Check Supabase for daily backup success',
            link: '/docs/ops/backup_recovery.md' // Pseudo-link for now, or external Supabase link
        },
        {
            key: 'logs',
            label: 'Review System Errors',
            desc: 'Ensure no critical P0 errors in last 24h',
            link: null
        },
        {
            key: 'probe',
            label: 'Run Synthetic Probe',
            desc: 'Manually trigger e2e probe validation',
            link: null
        },
        {
            key: 'dr_plan',
            label: 'Review Incident Response',
            desc: 'Confirm contact details in DR playbook',
            link: '/docs/ops/incident_response.md'
        }
    ];

    const allChecked = Object.values(checks).every(Boolean);

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <ClipboardCheck size={20} className="text-blue-600" />
                    <h3>Ops Readiness</h3>
                </div>
                {allChecked && (
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
                        READY
                    </span>
                )}
            </div>

            <div className="space-y-3">
                {items.map(item => (
                    <div
                        key={item.key}
                        className={clsx(
                            "flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer group select-none",
                            checks[item.key] ? "bg-blue-50/50 border-blue-100" : "bg-gray-50 border-transparent hover:bg-gray-100"
                        )}
                        onClick={() => handleCheck(item.key)}
                    >
                        <div className={clsx("mt-0.5 transition-colors", checks[item.key] ? "text-blue-600" : "text-gray-300 group-hover:text-gray-400")}>
                            {checks[item.key] ? <CheckSquare size={18} /> : <Square size={18} />}
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-2">
                                <span className={clsx("text-sm font-medium", checks[item.key] ? "text-gray-900" : "text-gray-600")}>
                                    {item.label}
                                </span>
                                {item.link && (
                                    <a
                                        href={item.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-gray-400 hover:text-blue-500"
                                        title="View Docs"
                                    >
                                        <ExternalLink size={12} />
                                    </a>
                                )}
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100 text-[10px] text-gray-400 text-center">
                Last checked: {new Date().toLocaleDateString()}
            </div>
        </div>
    );
};
