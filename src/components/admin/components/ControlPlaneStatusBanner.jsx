import React from 'react';
import clsx from 'clsx';
import { AlertTriangle, Lock, RefreshCw, ServerCrash } from 'lucide-react';

const STATUS_CONFIG = {
    runtime_unavailable: {
        title: 'Edge runtime unavailable',
        icon: ServerCrash,
        container: 'bg-amber-50 border-amber-200 text-amber-900',
        iconClass: 'text-amber-600'
    },
    session_invalid: {
        title: 'Session expired',
        icon: RefreshCw,
        container: 'bg-amber-50 border-amber-200 text-amber-900',
        iconClass: 'text-amber-600'
    },
    forbidden: {
        title: 'Master-admin session required',
        icon: Lock,
        container: 'bg-rose-50 border-rose-200 text-rose-900',
        iconClass: 'text-rose-600'
    },
    action_failure: {
        title: 'Control plane reported a failure',
        icon: AlertTriangle,
        container: 'bg-rose-50 border-rose-200 text-rose-900',
        iconClass: 'text-rose-600'
    }
};

export const ControlPlaneStatusBanner = ({ status, compact = false }) => {
    if (!status || ['ready', 'checking', 'idle'].includes(status.state)) {
        return null;
    }

    const config = STATUS_CONFIG[status.kind] || STATUS_CONFIG.runtime_unavailable;
    const Icon = config.icon;

    return (
        <div className={clsx(
            'rounded-xl border flex items-start gap-3',
            compact ? 'px-4 py-3 text-xs' : 'px-5 py-4 text-sm',
            config.container
        )}>
            <Icon size={compact ? 16 : 18} className={clsx('shrink-0 mt-0.5', config.iconClass)} />
            <div className="min-w-0">
                <p className="font-semibold">{config.title}</p>
                <p className={clsx(compact ? 'mt-1 text-[11px]' : 'mt-1 text-xs')}>
                    {status.message}
                </p>
                {status.hint && (
                    <p className={clsx(compact ? 'mt-1 text-[11px]' : 'mt-1 text-xs opacity-80')}>
                        {status.hint}
                    </p>
                )}
            </div>
        </div>
    );
};
