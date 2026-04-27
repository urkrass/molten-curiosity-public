import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Radar, ShieldAlert, X } from 'lucide-react';
import { RECEIVING_STEP_META } from '../../lib/receiving/receivingPresentation';

const toneStyles = {
    danger: {
        card: 'border-rose-200 bg-rose-50',
        title: 'text-rose-700',
        body: 'text-rose-800',
        icon: 'text-rose-500'
    },
    warning: {
        card: 'border-amber-200 bg-amber-50',
        title: 'text-amber-700',
        body: 'text-amber-800',
        icon: 'text-amber-500'
    },
    success: {
        card: 'border-emerald-200 bg-emerald-50',
        title: 'text-emerald-700',
        body: 'text-emerald-800',
        icon: 'text-emerald-500'
    }
};

const getTone = (tone) => toneStyles[tone] || toneStyles.warning;

export const ReceivingComplianceRadar = ({
    markers,
    reviewChecklist,
    onJumpToStep,
    selectedLineName,
    className,
    collapsed = true,
    onToggle
}) => {
    const blockedCount = reviewChecklist.filter((entry) => entry.state === 'blocked').length;
    const warningCount = markers.filter((marker) => marker.tone === 'warning').length;
    const firstMarker = markers[0] || null;

    if (collapsed) {
        return (
            <section
                className={clsx(
                    'rounded-[18px] border border-slate-200 bg-white px-3 py-2.5 shadow-[0_14px_38px_rgba(15,23,42,0.05)]',
                    className
                )}
                data-testid="receiving-compliance-radar"
                data-mode="collapsed"
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            <Radar size={13} />
                            Compliance
                        </div>
                        <div className="mt-1 text-sm font-black tracking-tight text-slate-950">
                            Radar summary
                        </div>
                    </div>

                    {onToggle && (
                        <button type="button" className="btn btn-secondary !px-3 !py-2" onClick={onToggle}>
                            Details
                        </button>
                    )}
                </div>

                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                    <div className="rounded-full bg-slate-50 px-3 py-1.5 text-slate-700 ring-1 ring-inset ring-slate-200">
                        <span className="font-semibold text-slate-900">Markers:</span> {markers.length}
                    </div>
                    <div className="rounded-full bg-rose-50 px-3 py-1.5 text-rose-700 ring-1 ring-inset ring-rose-200">
                        <span className="font-semibold text-slate-900">Blocked:</span> {blockedCount}
                    </div>
                    <div className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700 ring-1 ring-inset ring-amber-200">
                        <span className="font-semibold text-slate-900">Warnings:</span> {warningCount}
                    </div>
                    {selectedLineName && (
                        <div className="rounded-full bg-sky-50 px-3 py-1.5 text-sky-800 ring-1 ring-inset ring-sky-200">
                            <span className="font-semibold">Line:</span> {selectedLineName}
                        </div>
                    )}
                </div>

                {firstMarker && (
                    <div className="mt-2 flex items-start justify-between gap-3 border-t border-slate-200 pt-2.5 text-xs">
                        <div className="min-w-0">
                            <div className={clsx('font-semibold', getTone(firstMarker.tone).body)}>
                                {firstMarker.title}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500">
                                {RECEIVING_STEP_META[firstMarker.step]?.title || firstMarker.step}
                            </div>
                        </div>
                        {firstMarker.step && onJumpToStep && (
                            <button
                                type="button"
                                onClick={() => firstMarker.step && onJumpToStep?.(firstMarker.step)}
                                aria-label={`${RECEIVING_STEP_META[firstMarker.step]?.title || firstMarker.step} ${firstMarker.title}`}
                                className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                                Open step
                            </button>
                        )}
                    </div>
                )}
            </section>
        );
    }

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/32 p-4" data-testid="receiving-compliance-radar" data-mode="expanded">
            <section className={clsx('w-full max-w-3xl rounded-[28px] border border-slate-200 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.18)]', className)}>
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                    <div>
                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            <Radar size={13} />
                            Compliance radar
                        </div>
                        <div className="mt-1 text-xl font-black tracking-tight text-slate-950">
                            Full checks
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                            Full review feed and dispatch gates for the active shipment.
                        </div>
                    </div>

                    <button type="button" className="btn btn-secondary !px-3 !py-2" onClick={onToggle}>
                        <X size={14} /> Close
                    </button>
                </div>

                <div className="grid gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
                    <div className="space-y-3">
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Radar feed
                        </div>
                        {markers.length === 0 && (
                            <div className="rounded-[22px] border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
                                No active marker warnings in this shipment.
                            </div>
                        )}
                        {markers.map((marker) => {
                            const tone = getTone(marker.tone);
                            const stepLabel = RECEIVING_STEP_META[marker.step]?.stationLabel || marker.step;

                            return (
                                <div key={marker.id} className={clsx('rounded-[22px] border px-4 py-4', tone.card)}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className={clsx('text-[10px] font-bold uppercase tracking-[0.18em]', tone.title)}>
                                                {stepLabel}
                                            </div>
                                            <div className={clsx('mt-1.5 text-sm font-semibold', tone.body)}>
                                                {marker.title}
                                            </div>
                                            <div className={clsx('mt-2 text-sm leading-6', tone.body)}>
                                                {marker.detail}
                                            </div>
                                        </div>
                                        {marker.tone === 'success' ? (
                                            <CheckCircle2 size={18} className={tone.icon} />
                                        ) : (
                                            <ShieldAlert size={18} className={tone.icon} />
                                        )}
                                    </div>

                                    {marker.step && onJumpToStep && (
                                        <div className="mt-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onJumpToStep(marker.step);
                                                    onToggle?.();
                                                }}
                                                className="rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white"
                                            >
                                                Open {RECEIVING_STEP_META[marker.step]?.title || marker.step}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="space-y-3">
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Dispatch checklist
                        </div>
                        {selectedLineName && (
                            <div className="rounded-[20px] border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-600">Focus line</div>
                                <div className="mt-1 font-semibold">{selectedLineName}</div>
                            </div>
                        )}
                        {reviewChecklist.map((entry) => (
                            <div
                                key={entry.id}
                                className={clsx(
                                    'flex items-start gap-3 rounded-[20px] border px-4 py-3 text-sm',
                                    entry.state === 'ready'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : entry.state === 'blocked'
                                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                                            : 'border-slate-200 bg-slate-50 text-slate-600'
                                )}
                            >
                                {entry.state === 'blocked' ? (
                                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                ) : (
                                    <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                    <div className="font-semibold">{entry.label}</div>
                                    <div className="mt-1 text-[10px] uppercase tracking-[0.18em] opacity-70">
                                        {entry.state}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
};
