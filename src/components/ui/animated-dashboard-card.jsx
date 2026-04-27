import React, { useMemo } from 'react';
import clsx from 'clsx';

export function MaterialsHealthDashboardCard({
    title = 'Total',
    value = '100%',
    sublabel = 'Stable right now',
    left,
    right,
}) {
    const tone = useMemo(() => {
        const needsAttention = (left?.health || 0) < 75 || (right?.health || 0) < 75;
        return needsAttention
            ? 'border-amber-200 bg-gradient-to-b from-orange-50 to-white'
            : 'border-slate-200 bg-gradient-to-b from-white to-slate-50';
    }, [left?.health, right?.health]);

    return (
        <div className={clsx('mx-auto w-full max-w-[900px] rounded-[24px] border px-5 py-4 shadow-md shadow-slate-200/40', tone)}>
            <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
                <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-500">{left?.label}</div>
                    <div className="mt-1 text-2xl font-black leading-none tracking-tighter text-slate-950">{left?.value}</div>
                    <div className="mt-1 text-sm font-medium text-slate-600">{left?.detail}</div>
                </div>

                <div className="min-w-[140px] text-center">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{title}</div>
                    <div className="mt-1 text-3xl font-black leading-none tracking-tighter text-slate-950">{value}</div>
                    <div className="mt-1 text-sm text-slate-500">{sublabel}</div>
                </div>

                <div className="min-w-0 text-right">
                    <div className="text-sm font-medium text-slate-500">{right?.label}</div>
                    <div className="mt-1 text-2xl font-black leading-none tracking-tighter text-slate-950">{right?.value}</div>
                    <div className="mt-1 text-sm font-medium text-slate-600">{right?.detail}</div>
                </div>
            </div>
        </div>
    );
}
