import React from 'react';
import clsx from 'clsx';
import { ArrowRightLeft, Beaker, Printer, SlidersHorizontal, Trash2 } from 'lucide-react';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';
import { formatQuantity } from '../utils/formatQuantity';

export const LotDetailDrawer = ({
    isOpen,
    lot,
    item,
    locationName,
    canManageStock = false,
    onClose,
    onMove,
    onAdjust,
    onConsume,
    onWaste,
    onPrintLabel
}) => {
    if (!isOpen || !lot) return null;

    const isLotTrashed = Boolean(lot.deleted_at);
    const isLotActive = lot.lifecycle_status === 'active' && !isLotTrashed;
    const isLotArchived = lot.lifecycle_status === 'archived';
    const isLotDisposed = lot.lifecycle_status === 'disposed';

    const statusLabel = isLotTrashed
        ? 'Trashed'
        : isLotDisposed
            ? `Disposed${lot.disposition ? ` (${lot.disposition})` : ''}`
            : isLotArchived
                ? 'Archived'
                : 'Active';
    const statusTone = (isLotDisposed || isLotTrashed) ? 'badge-danger' : 'badge-neutral';

    const primaryAction = canManageStock && isLotActive && (
        <button className="btn btn-primary" onClick={onMove}>
            <ArrowRightLeft size={16} /> Move
        </button>
    );

    const secondaryActions = canManageStock && isLotActive ? [
        <button key="adjust" className="btn btn-secondary" onClick={onAdjust}>
            <SlidersHorizontal size={16} /> Adjust
        </button>,
        <button key="consume" className="btn btn-secondary" onClick={onConsume}>
            <Beaker size={16} /> Consume
        </button>,
        <button key="waste" className="btn btn-secondary" onClick={onWaste}>
            <Trash2 size={16} /> Waste
        </button>,
        <button key="label" className="btn btn-secondary" onClick={onPrintLabel}>
            <Printer size={16} /> Print Label
        </button>
    ] : [];

    const actionBar = (
        <ActionBar
            primaryAction={primaryAction}
            secondaryActions={secondaryActions}
            sticky
        />
    );

    return (
        <DetailDrawer
            isOpen={isOpen}
            onClose={onClose}
            title="Container details"
            subtitle={lot.internal_id || lot.lot_number || lot.id}
            size="lg"
            contentClassName="pb-24"
            actions={actionBar}
            testId="lot-detail-drawer"
        >
            <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Quantity</div>
                        <div className="text-2xl font-mono text-gray-900 font-semibold mt-2">
                            {formatQuantity(lot.quantity, lot.unit || item?.unit)}
                            <span className="text-sm font-medium text-gray-500 ml-2">{lot.unit || item?.unit}</span>
                        </div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Status</div>
                        <div className="mt-2">
                            <span className={clsx('badge', statusTone)}>{statusLabel}</span>
                        </div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Location</div>
                        <div className="mt-2 text-lg font-medium text-gray-800">{locationName || 'Unknown'}</div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Expiry</div>
                        <div className="mt-2 text-lg font-medium text-gray-800">{lot.expiry_at || 'N/A'}</div>
                    </div>
                </div>

                <div className="card p-4 space-y-2">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Identifiers</div>
                    <div className="text-sm text-gray-700">Container ID: <span className="font-mono">{lot.internal_id || 'N/A'}</span></div>
                    <div className="text-sm text-gray-700">Supplier lot: <span className="font-mono">{lot.lot_number || 'N/A'}</span></div>
                    {lot.concentration && (
                        <div className="text-sm text-gray-700">Concentration: <span className="font-semibold">{lot.concentration}</span></div>
                    )}
                    {lot.received_at && (
                        <div className="text-sm text-gray-700">Received: <span className="font-semibold">{lot.received_at}</span></div>
                    )}
                </div>
            </div>
        </DetailDrawer>
    );
};
