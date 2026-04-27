import clsx from 'clsx';
import { CheckCircle2 } from 'lucide-react';

const STATUS_ACCENT = {
    complete: 'text-emerald-700',
    blocked: 'text-rose-700',
    ready: 'text-sky-700',
    active: 'text-slate-950',
    needs_input: 'text-slate-500',
    default: 'text-slate-500'
};

const statusAccent = (status) => STATUS_ACCENT[status] || STATUS_ACCENT.default;

export const ReceivingMissionRail = ({ steps, onChange, disabled }) => (
    <nav
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${Math.max(steps.length, 1)}, minmax(0, 1fr))` }}
        data-testid="receiving-mission-rail"
        aria-label="Item setup sections"
    >
        {steps.map((step) => {
            const active = Boolean(step.isCurrent);
            const accent = statusAccent(step.status);

            return (
                <button
                    key={step.id}
                    type="button"
                    onClick={() => onChange(step)}
                    disabled={disabled}
                    className={clsx(
                        'group min-w-0 border-b px-1 pb-2 pt-1 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                        active ? 'border-sky-600 text-slate-950' : 'border-slate-100 text-slate-500 hover:border-slate-300 hover:text-slate-900'
                    )}
                    title={step.title}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <div className={clsx('text-[10px] font-semibold uppercase tracking-[0.18em]', active ? 'text-sky-700' : 'text-slate-400')}>
                                Step {step.stepNumber}
                            </div>
                            <div className={clsx('mt-1 truncate text-[14px] font-semibold leading-5', active ? 'text-slate-950' : accent)}>
                                {step.title}
                            </div>
                            {step.detail ? (
                                <div className="mt-1 truncate text-[11px] font-medium text-slate-400">
                                    {step.detail}
                                </div>
                            ) : null}
                        </div>
                        <div className="shrink-0">
                            {step.status === 'complete' ? (
                                <CheckCircle2 size={16} className="text-emerald-600" />
                            ) : (
                                <span
                                    className={clsx(
                                        'block h-2 w-2 rounded-full',
                                        active
                                            ? 'bg-sky-600'
                                            : step.status === 'blocked'
                                                ? 'bg-rose-500'
                                                : step.status === 'ready'
                                                    ? 'bg-sky-500'
                                                    : 'bg-slate-300'
                                    )}
                                />
                            )}
                        </div>
                    </div>
                    <div className={clsx('mt-3 h-[2px] rounded-full', active ? 'bg-sky-600' : 'bg-transparent group-hover:bg-slate-200')} />
                </button>
            );
        })}
    </nav>
);
