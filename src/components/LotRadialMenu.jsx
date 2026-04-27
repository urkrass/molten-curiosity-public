import React from 'react';
import clsx from 'clsx';
import { Beaker, ArrowRightLeft, Trash2, Printer, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ACTION_STYLE = {
    consume: 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500',
    move: 'bg-sky-600 hover:bg-sky-500 text-white border-sky-500',
    waste: 'bg-amber-500 hover:bg-amber-400 text-white border-amber-400',
    print: 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500',
    view: 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
};

const MENU_RADIUS = 146;
const ORBIT_DIAMETER = 380;

const getFillMeta = (lot) => {
    const quantity = Number(lot?.quantity || 0);
    const initialQuantity = Number(lot?.initial_quantity || quantity || 0);

    if (!initialQuantity || initialQuantity <= 0) {
        return {
            ratio: 0,
            label: 'Unknown',
            color: '#94a3b8'
        };
    }

    const ratio = Math.max(0, Math.min(1, quantity / initialQuantity));

    if (ratio >= 0.8) {
        return { ratio, label: 'Full', color: '#0ea5e9' };
    }
    if (ratio >= 0.4) {
        return { ratio, label: 'Medium', color: '#22c55e' };
    }
    if (ratio >= 0.1) {
        return { ratio, label: 'Low', color: '#f59e0b' };
    }
    return { ratio, label: 'Near empty', color: '#ef4444' };
};

export const LotRadialMenu = ({ isOpen, lot, anchor, onClose, onAction }) => {
    React.useEffect(() => {
        if (!isOpen) return;

        const onEsc = (event) => {
            if (event.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
    }, [isOpen, onClose]);

    if (!isOpen || !lot || !anchor) return null;

    const lotLabel = lot.internal_id || lot.lot_number || lot.id;
    const fillMeta = getFillMeta(lot);
    const fillPct = Math.round(fillMeta.ratio * 100);

    const actions = [
        { id: 'consume', label: 'Consume', icon: Beaker, angle: -90 },
        { id: 'move', label: 'Move', icon: ArrowRightLeft, angle: -18 },
        { id: 'waste', label: 'Waste', icon: Trash2, angle: 54 },
        { id: 'print', label: 'Print', icon: Printer, angle: 126 },
        { id: 'view', label: 'View Item', icon: ExternalLink, angle: 198 }
    ];

    return (
        <AnimatePresence>
            <motion.div
                className="fixed inset-0 z-[70] bg-slate-900/18 backdrop-blur-[1px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={onClose}
            >
                <motion.div
                    className="absolute"
                    style={{ left: anchor.x, top: anchor.y }}
                    onClick={(event) => event.stopPropagation()}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                >
                    <div
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
                        style={{ width: ORBIT_DIAMETER, height: ORBIT_DIAMETER }}
                    >
                        <div className="absolute inset-0 rounded-full border border-slate-300/70 bg-white/35 backdrop-blur-[2px] shadow-[0_20px_40px_rgba(15,23,42,0.12)]" />
                        <div className="absolute inset-5 rounded-full border border-slate-200/80" />
                    </div>

                    <motion.div
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-64 rounded-xl border border-slate-200 bg-white/95 shadow-xl p-4"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.06, duration: 0.18 }}
                    >
                        <div className="flex items-center justify-between">
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{fillMeta.label}</div>
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {fillPct}%
                            </span>
                        </div>
                        <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full" style={{ width: `${fillPct}%`, backgroundColor: fillMeta.color }} />
                        </div>
                        <div className="mt-3 text-sm font-semibold text-slate-900 truncate">{lot.item?.name || 'Lot'}</div>
                        <div className="mt-1 text-xs text-slate-500 font-mono truncate">{lotLabel}</div>
                        <div className="mt-3 text-xs text-slate-500">
                            Available {Number(lot.quantity || 0)} {lot.unit || lot.item?.unit || ''}
                        </div>
                    </motion.div>

                    {actions.map((action, idx) => {
                        const radians = (action.angle * Math.PI) / 180;
                        const x = Math.cos(radians) * MENU_RADIUS;
                        const y = Math.sin(radians) * MENU_RADIUS;
                        const Icon = action.icon;

                        return (
                            <motion.button
                                key={action.id}
                                type="button"
                                className={clsx(
                                    'absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border flex items-center justify-center shadow-[0_10px_16px_rgba(15,23,42,0.20)] transition-transform duration-150 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-300',
                                    ACTION_STYLE[action.id]
                                )}
                                style={{ left: x, top: y }}
                                title={action.label}
                                aria-label={action.label}
                                onClick={() => onAction(action.id)}
                                initial={{ opacity: 0, scale: 0.7 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.08 + idx * 0.04, duration: 0.14 }}
                            >
                                <Icon size={16} />
                                <span className="absolute top-[54px] text-[11px] font-medium text-slate-700 bg-white/95 border border-slate-200 rounded-md px-2 py-0.5 shadow-sm whitespace-nowrap">
                                    {action.label}
                                </span>
                            </motion.button>
                        );
                    })}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};
