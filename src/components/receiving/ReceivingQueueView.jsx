import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import {
    Copy,
    MoreHorizontal,
    PackagePlus,
    Search,
    Trash2
} from 'lucide-react';
import { RECEIVING_INBOX_FILTERS } from '../../lib/receiving/receivingPresentation';

const statusStyles = {
    neutral: 'border-slate-200 bg-white text-slate-700',
    info: 'border-sky-200 bg-sky-50 text-sky-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    complete: 'border-slate-900 bg-slate-900 text-white',
    danger: 'border-rose-200 bg-rose-50 text-rose-700'
};

const getStatusStyle = (tone) => statusStyles[tone] || statusStyles.neutral;

export const ReceivingQueueView = ({
    errorMessage,
    shipmentCards,
    selectedShipmentId,
    onSelectShipment,
    inboxFilter,
    onFilterChange,
    searchTerm,
    onSearchChange,
    onCreateShipment,
    onOpenShipment,
    onDuplicateShipment,
    onDeleteShipment,
    isMutating
}) => {
    const [openMenuId, setOpenMenuId] = useState(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!openMenuId) return undefined;

        const handlePointerDown = (event) => {
            if (menuRef.current?.contains(event.target)) return;
            setOpenMenuId(null);
        };

        document.addEventListener('mousedown', handlePointerDown);
        return () => document.removeEventListener('mousedown', handlePointerDown);
    }, [openMenuId]);

    return (
        <div className="h-full space-y-4">
            {errorMessage && (
                <div className="rounded-[26px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {errorMessage}
                </div>
            )}

            <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[34px] border border-emerald-100 bg-[linear-gradient(180deg,rgba(244,255,251,0.98),rgba(255,255,255,1))] shadow-[0_30px_80px_rgba(15,23,42,0.08)]">
            <div className="border-b border-emerald-100 px-6 py-6">
                <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                    <div className="max-w-2xl">
                        <div className="text-[11px] font-bold uppercase tracking-[0.28em] text-emerald-500">
                            Receiving
                        </div>
                        <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
                            Start or resume incoming shipments.
                        </h2>
                        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
                            Open a shipment, continue receiving, or jump straight to the work that still needs attention.
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 md:flex-row md:items-center">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={(event) => onSearchChange(event.target.value)}
                                placeholder="Search supplier or shipment"
                                className="input min-w-[280px] !pl-10"
                            />
                        </div>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={onCreateShipment}
                            disabled={isMutating}
                        >
                            <PackagePlus size={14} /> New shipment
                        </button>
                    </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                    {RECEIVING_INBOX_FILTERS.map((filter) => (
                        <button
                            key={filter.id}
                            type="button"
                            onClick={() => onFilterChange(filter.id)}
                            className={clsx(
                                'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                                inboxFilter === filter.id
                                    ? 'border-sky-700 bg-sky-700 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            )}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {shipmentCards.length === 0 ? (
                    <div className="flex h-full items-center justify-center rounded-[28px] border border-dashed border-slate-200 bg-white/60 px-8 py-16 text-sm text-slate-500">
                        No shipments match this view.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {shipmentCards.map((shipment) => {
                            const isSelected = shipment.id === selectedShipmentId;

                            return (
                                <motion.div
                                    key={shipment.id}
                                    layout
                                    whileHover={{ y: -2 }}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                        setOpenMenuId(null);
                                        onSelectShipment(shipment.id);
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            setOpenMenuId(null);
                                            onSelectShipment(shipment.id);
                                        }
                                    }}
                                    className={clsx(
                                        'relative w-full overflow-hidden rounded-[28px] border px-5 py-5 text-left transition-colors focus:outline-none',
                                        isSelected
                                            ? 'border-sky-200 bg-sky-50/70 shadow-[0_20px_40px_rgba(14,116,144,0.12)]'
                                            : 'border-white bg-white/90 hover:border-slate-200'
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                                {shipment.laneLabel}
                                            </div>
                                            <div className="mt-2 truncate text-lg font-black text-slate-950">
                                                {shipment.supplierName}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-500">
                                                {shipment.supportLine}
                                            </div>
                                            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
                                                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                                                    {shipment.statusLabel}
                                                </span>
                                                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                                                    {shipment.lineCount} lines
                                                </span>
                                                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                                                    {shipment.unitCount} units
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-start gap-2" ref={openMenuId === shipment.id ? menuRef : null}>
                                            <button
                                                type="button"
                                                className="btn btn-primary"
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    onOpenShipment?.(shipment.id);
                                                }}
                                                disabled={isMutating}
                                            >
                                                {shipment.status === 'ready_to_receive' ? 'Receive now' : 'Open'}
                                            </button>
                                            <div className="relative">
                                                <button
                                                    type="button"
                                                    aria-label={`More actions for ${shipment.title}`}
                                                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/88 text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setOpenMenuId((current) => current === shipment.id ? null : shipment.id);
                                                    }}
                                                    disabled={isMutating}
                                                >
                                                    <MoreHorizontal size={16} />
                                                </button>
                                                {openMenuId === shipment.id ? (
                                                    <div className="absolute right-0 top-11 z-20 w-44 overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_18px_40px_rgba(15,23,42,0.12)]">
                                                        <button
                                                            type="button"
                                                            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                setOpenMenuId(null);
                                                                onDuplicateShipment?.(shipment.id);
                                                            }}
                                                            disabled={isMutating}
                                                        >
                                                            <Copy size={14} /> Duplicate shipment
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-3 text-left text-sm text-rose-700 transition-colors hover:bg-rose-50"
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                setOpenMenuId(null);
                                                                onDeleteShipment?.(shipment.id);
                                                            }}
                                                            disabled={isMutating}
                                                        >
                                                            <Trash2 size={14} /> Remove
                                                        </button>
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
        </div>
    );
};
