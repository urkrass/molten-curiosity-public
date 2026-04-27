import React, { useState, useEffect } from 'react';
import { ShieldCheck, ClipboardList } from 'lucide-react';
import { useAdminAction } from '../../../hooks/useAdminAction';
import { supabase } from '../../../lib/supabase';
import clsx from 'clsx';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

const POLICY_VERSION = '2026-01-26';
const POLICY_ITEMS = [
    'Use a dedicated admin account for operational tasks only.',
    'Enable MFA on all admin accounts and review factors quarterly.',
    'Never share admin credentials; use named accounts.',
    'Review admin audit logs weekly and after major changes.'
];

export const SecurityPanel = ({ controlPlaneStatus }) => {
    const { invoke: logAction, loading: isLogging } = useAdminAction();
    const [mfaStatus, setMfaStatus] = useState({ enabled: false, loading: true });
    const canRunControlPlaneActions = controlPlaneStatus?.canRunActions ?? true;

    useEffect(() => {
        const checkMfa = async () => {
            const { data } = await supabase.auth.mfa.listFactors();
            const factors = data?.all || [];
            const enabled = factors.some(f => f.status === 'verified');
            setMfaStatus({ enabled, loading: false });
        };
        checkMfa();
    }, []);

    const handleAcknowledge = async () => {
        if (!canRunControlPlaneActions) return;
        await logAction('log_audit_event', {
            action: 'policy_acknowledged',
            details: { version: POLICY_VERSION }
        });
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* MFA Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <ShieldCheck size={20} />
                    <h3>Security Status</h3>
                </div>

                <ControlPlaneStatusBanner status={controlPlaneStatus} compact />

                <div className="flex flex-col items-start gap-3 p-4 bg-gray-50 rounded-lg">
                    <div>
                        <div className="text-xs uppercase tracking-widest text-gray-500 font-bold mb-1">MFA</div>
                        <div className="text-sm text-gray-600">Multi-Factor Authentication</div>
                    </div>
                    <div className={clsx(
                        "px-2 py-0.5 text-[10px] font-bold rounded-sm border uppercase tracking-wider",
                        mfaStatus.loading ? "bg-gray-100 text-gray-400 border-gray-200" :
                            mfaStatus.enabled ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                "bg-amber-50 text-amber-700 border-amber-200"
                    )}>
                        {mfaStatus.loading ? '...' : mfaStatus.enabled ? 'Enabled' : 'Recommended'}
                    </div>
                </div>
            </div>

            {/* Policy Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                    <ClipboardList size={20} />
                    <h3>Admin Policy</h3>
                </div>
                <ul className="list-disc list-inside space-y-1 text-sm text-gray-600">
                    {POLICY_ITEMS.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
                <div className="flex justify-between items-center pt-2">
                    <span className="text-xs text-gray-400">Version {POLICY_VERSION}</span>
                    <button
                        onClick={handleAcknowledge}
                        disabled={isLogging || !canRunControlPlaneActions}
                        className="btn btn-xs btn-outline"
                    >
                        {isLogging ? 'Saving...' : 'Acknowledge Policy'}
                    </button>
                </div>
            </div>
        </div>
    );
};
