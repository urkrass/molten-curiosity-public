import { useEffect, useMemo } from 'react';
import { ArrowRightLeft, Beaker, ExternalLink, Printer, SlidersHorizontal, Trash2, X } from 'lucide-react';
import RadialOrbitalTimeline from '@/components/ui/radial-orbital-timeline';

const getFillMeta = (lot) => {
    const quantity = Number(lot?.quantity || 0);
    const initialQuantity = Number(lot?.original_quantity || lot?.initial_quantity || quantity || 0);
    if (!initialQuantity || initialQuantity <= 0) {
        return { ratio: 0, label: 'Unknown', color: '#94a3b8' };
    }

    const ratio = Math.max(0, Math.min(1, quantity / initialQuantity));
    if (ratio >= 0.8) return { ratio, label: 'Full', color: '#0ea5e9' };
    if (ratio >= 0.4) return { ratio, label: 'Medium', color: '#22c55e' };
    if (ratio >= 0.1) return { ratio, label: 'Low', color: '#f59e0b' };
    return { ratio, label: 'Near empty', color: '#ef4444' };
};

export const LotActionOverlay = ({
    isOpen,
    lot,
    onClose,
    onConsume,
    onMove,
    onAdjust,
    onWaste,
    onPrint,
    onView
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const onEsc = (event) => {
            if (event.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
    }, [isOpen, onClose]);

    const fillMeta = useMemo(() => getFillMeta(lot), [lot]);
    const fillPct = Math.round(fillMeta.ratio * 100);
    const lotLabel = lot?.internal_id || lot?.lot_number || lot?.id;

    if (!isOpen || !lot) return null;

    const makeContent = (description, actionLabel, actionFn) => (
        <div className="space-y-3 text-white">
            <p className="text-xs text-white/80">{description}</p>
            <div className="flex justify-end pt-1">
                <button
                    type="button"
                    className="rounded-md border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
                    onClick={(event) => {
                        event.stopPropagation();
                        actionFn?.(lot);
                    }}
                >
                    {actionLabel}
                </button>
            </div>
        </div>
    );

    const timelineData = [
        {
            id: 1,
            title: 'Use',
            date: 'Container action',
            category: 'inventory',
            icon: Beaker,
            relatedIds: [2, 3, 4],
            status: 'in-progress',
            energy: fillPct,
            content: makeContent('Log routine use from this container with the guided form.', 'Open use form', onConsume)
        },
        {
            id: 2,
            title: 'Move',
            date: 'Container action',
            category: 'inventory',
            icon: ArrowRightLeft,
            relatedIds: [1, 3, 4],
            status: 'pending',
            energy: fillPct,
            content: makeContent('Move this container with the same safety checks used everywhere else.', 'Open move form', onMove)
        },
        {
            id: 3,
            title: 'Adjust',
            date: 'Container action',
            category: 'inventory',
            icon: SlidersHorizontal,
            relatedIds: [1, 2, 4],
            status: 'pending',
            energy: fillPct,
            content: makeContent('Record a counted quantity with a reason code and audit trail.', 'Open adjust form', onAdjust)
        },
        {
            id: 4,
            title: 'Waste',
            date: 'Container action',
            category: 'inventory',
            icon: Trash2,
            relatedIds: [1, 2, 3],
            status: 'pending',
            energy: fillPct,
            content: makeContent('Send material to waste and record the waste entry atomically.', 'Open waste form', onWaste)
        },
        {
            id: 5,
            title: 'Print',
            date: 'Label',
            category: 'utility',
            icon: Printer,
            relatedIds: [6],
            status: 'completed',
            energy: fillPct,
            content: makeContent('Print or reprint the current container label.', 'Print label', onPrint)
        },
        {
            id: 6,
            title: 'Item',
            date: 'Navigate',
            category: 'utility',
            icon: ExternalLink,
            relatedIds: [5],
            status: 'completed',
            energy: fillPct,
            content: makeContent('Open the full item record for this container.', 'Open item', onView)
        }
    ];

    return (
        <div className="fixed inset-0 z-[80]" onClick={onClose}>
            <button
                type="button"
                className="absolute right-5 top-5 z-[90] h-10 w-10 rounded-full border border-white/30 bg-black/50 text-white transition-colors hover:bg-black/70"
                onClick={onClose}
                aria-label="Close container actions"
            >
                <X size={18} className="mx-auto" />
            </button>
            <div className="absolute inset-0" onClick={(event) => event.stopPropagation()}>
                <RadialOrbitalTimeline
                    timelineData={timelineData}
                    scale={1.8}
                    energyLabel="Container remaining"
                    containerClassName="w-full h-screen flex flex-col items-center justify-center bg-slate-900/55 backdrop-blur-md overflow-hidden"
                    centerContent={(
                        <div className="w-[28rem] rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-xl">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{fillMeta.label}</span>
                                <span className="text-xs font-semibold text-slate-600">{fillPct}%</span>
                            </div>
                            <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div className="h-full" style={{ width: `${fillPct}%`, backgroundColor: fillMeta.color }} />
                            </div>
                            <div className="mt-3 text-lg font-semibold text-slate-900 truncate">{lot.item?.name || 'Container'}</div>
                            <div className="mt-1 text-xs text-slate-500 font-mono truncate">{lotLabel}</div>
                            <div className="mt-2 text-xs text-slate-500">
                                Available {Number(lot.quantity || 0)} {lot.unit || lot.item?.unit || ''}
                            </div>
                        </div>
                    )}
                />
            </div>
        </div>
    );
};
