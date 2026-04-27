import React from 'react';
import clsx from 'clsx';
import { appEnv } from '../../lib/appEnv';

const TONE_CLASSES = {
    production: 'border-rose-200 text-rose-700 bg-rose-50',
    staging: 'border-amber-200 text-amber-700 bg-amber-50',
    development: 'border-slate-200 text-slate-600 bg-slate-50',
    test: 'border-sky-200 text-sky-700 bg-sky-50',
    local: 'border-emerald-200 text-emerald-700 bg-emerald-50'
};

export const EnvironmentBadge = ({ className }) => {
    if (appEnv.isProduction) return null;

    return (
        <span
            className={clsx(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                TONE_CLASSES[appEnv.key] || 'border-gray-200 text-gray-600 bg-gray-50',
                className
            )}
            title={`Environment: ${appEnv.label}`}
        >
            {appEnv.label}
        </span>
    );
};
