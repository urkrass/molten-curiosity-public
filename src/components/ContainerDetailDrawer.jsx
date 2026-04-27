import React from 'react';
import clsx from 'clsx';
import { Printer, Plus, Clock } from 'lucide-react';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';
import { formatQuantity } from '../utils/formatQuantity';

const getDaysAccumulating = (startDate) => {
    if (!startDate) return 0;
    const start = new Date(startDate);
    const now = new Date();
    const diffTime = Math.abs(now - start);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getFillTone = (level, capacity) => {
    const percentage = capacity ? (level / capacity) * 100 : 0;
    if (percentage > 90) return 'bg-red-500';
    if (percentage > 70) return 'bg-amber-500';
    return 'bg-emerald-500';
};

export const ContainerDetailDrawer = ({
    isOpen,
    bin,
    onClose,
    onAddEntry,
    onPrintLabel,
    onUpdateStatus,
    onCloseout
}) => {
    if (!isOpen || !bin) return null;

    const capacity = Number(bin.capacity || 0);
    const currentLevel = Number(bin.currentLevel || 0);
    const fillPercent = capacity > 0 ? Math.min(100, Math.round((currentLevel / capacity) * 100)) : 0;
    const fillTone = getFillTone(currentLevel, capacity);
    const days = getDaysAccumulating(bin.accumulationStartDate);
    const hazardGroups = (bin.hazard_groups || []).map((tag) => String(tag).toUpperCase());

    const actionBar = (
        <ActionBar
            primaryAction={(
                <button className="btn btn-primary" onClick={() => onAddEntry?.(bin)}>
                    <Plus size={16} /> Add Entry
                </button>
            )}
            secondaryActions={[
                <button key="label" className="btn btn-secondary" onClick={() => onPrintLabel?.(bin)}>
                    <Printer size={16} /> Print Label
                </button>
            ]}
            sticky
        />
    );

    return (
        <DetailDrawer
            isOpen={isOpen}
            onClose={onClose}
            title={bin.label}
            subtitle={bin.waste_stream || 'Waste container'}
            size="lg"
            contentClassName="pb-24"
            actions={actionBar}
            testId="container-detail-drawer"
        >
            <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Status</div>
                        <div className="mt-2">
                            <span className="badge badge-neutral capitalize">{bin.status}</span>
                        </div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Location</div>
                        <div className="mt-2 text-lg font-medium text-gray-800">{bin.locationName || 'Unknown'}</div>
                    </div>
                </div>

                <div className="card p-4">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Fill Level</div>
                    <div className="mt-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-2">
                            <span>{formatQuantity(currentLevel, 'mL')} / {formatQuantity(capacity, 'mL')} mL</span>
                            <span>{fillPercent}%</span>
                        </div>
                        <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                            <div className={clsx('h-full', fillTone)} style={{ width: `${fillPercent}%` }}></div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Accumulation</div>
                        <div className="mt-2 text-sm text-gray-600 flex items-center gap-2">
                            <Clock size={14} className="text-gray-400" />
                            {bin.accumulationStartDate ? `${bin.accumulationStartDate} (${days} days)` : 'Not started'}
                        </div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Container Type</div>
                        <div className="mt-2 text-sm text-gray-700">{bin.container_type || 'Container'}</div>
                        {bin.responsible_name && (
                            <div className="text-xs text-gray-500 mt-2">Responsible: {bin.responsible_name}</div>
                        )}
                    </div>
                </div>

                <div className="card p-4">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Hazard Groups</div>
                    <div className="flex flex-wrap gap-2 mt-3">
                        {hazardGroups.length > 0 ? (
                            hazardGroups.map((tag) => (
                                <span key={tag} className="badge badge-warning text-[10px] uppercase">{tag}</span>
                            ))
                        ) : (
                            <span className="badge badge-neutral text-[10px] uppercase">None</span>
                        )}
                    </div>
                </div>

                <div className="card p-4">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Contents</div>
                    {bin.contents && bin.contents.length > 0 ? (
                        <ul className="mt-3 space-y-2 text-sm text-gray-600">
                            {bin.contents.slice(0, 8).map((entry) => (
                                <li key={entry.id}>
                                    {entry.item_name} ({formatQuantity(entry.quantity, entry.unit)} {entry.unit || ''})
                                </li>
                            ))}
                            {bin.contents.length > 8 && (
                                <li className="text-xs text-gray-400">+{bin.contents.length - 8} more</li>
                            )}
                        </ul>
                    ) : (
                        <div className="mt-3 text-sm text-gray-400">Empty container</div>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    {bin.status === 'open' && (
                        <button
                            className="btn btn-secondary"
                            onClick={() => onUpdateStatus?.({ containerId: bin.id, status: 'ready_for_pickup' })}
                        >
                            Mark Ready
                        </button>
                    )}
                    {bin.status === 'ready_for_pickup' && (
                        <button
                            className="btn btn-secondary"
                            onClick={() => onUpdateStatus?.({ containerId: bin.id, status: 'picked_up' })}
                        >
                            Mark Picked Up
                        </button>
                    )}
                    {bin.status === 'picked_up' && (
                        <button
                            className="btn btn-secondary"
                            onClick={() => onCloseout?.(bin)}
                        >
                            Close with Evidence
                        </button>
                    )}
                </div>
            </div>
        </DetailDrawer>
    );
};
