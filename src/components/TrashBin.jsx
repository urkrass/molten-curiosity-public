import React, { useState } from 'react';
import { useTrashQuery, useTrashMutations } from '../hooks/queries/useTrashQuery';
import { useTrashedLotsQuery } from '../hooks/queries/useLotsQuery';
import { useToast } from '../context/ToastContext';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { Trash2, RotateCcw, AlertTriangle, Calendar } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import clsx from 'clsx';
import { formatQuantity } from '../utils/formatQuantity';
import { ReasonModal } from './ReasonModal';

export const TrashBin = () => {
    const { user, authReady } = useAuth();
    const canQuery = authReady && Boolean(user?.id);
    const { data: trashedItems = [], isLoading: itemsLoading } = useTrashQuery({ enabled: canQuery });
    const { data: trashedLots = [], isLoading: lotsLoading } = useTrashedLotsQuery({ enabled: canQuery });
    const { restore, permanentDelete, emptyTrash } = useTrashMutations();
    const { success, error: showError } = useToast();
    const { logActivity, restoreLot, permanentlyDeleteLot } = useInventory();
    const [confirmEmpty, setConfirmEmpty] = useState(false);
    const [reasonDialog, setReasonDialog] = useState(null);

    const isLoading = !canQuery || itemsLoading || lotsLoading;

    const openReasonDialog = (action, payload, defaultReason) => {
        setReasonDialog({ action, payload, defaultReason });
    };

    const handleReasonConfirm = async (payloadValue) => {
        const { action, payload } = reasonDialog;
        const reason = typeof payloadValue === 'string' ? payloadValue : payloadValue?.reason;

        try {
            if (action === 'item_delete') {
                await permanentDelete.mutateAsync(payload.id);
                await logActivity({
                    action: 'Permanently Deleted',
                    entityType: 'item',
                    entityId: payload.id,
                    itemName: payload.name,
                    details: 'Permanently deleted',
                    reason
                });
                success(`Permanently deleted ${payload.name}`);
            }

            if (action === 'item_empty') {
                const count = trashedItems.length;
                await emptyTrash.mutateAsync();
                await logActivity({
                    action: 'Emptied Trash',
                    entityType: 'item',
                    itemName: `${count} items`,
                    details: 'Permanently deleted all trash',
                    reason
                });
                success(`Emptied trash (${count} items deleted)`);
                setConfirmEmpty(false);
            }

            if (action === 'lot_delete') {
                await permanentlyDeleteLot(payload.id, reason);
                success(`Permanently deleted lot ${payload.internal_id || payload.lot_number || payload.id}`);
            }
        } catch (err) {
            console.error(err);
            showError('Failed to complete action');
        } finally {
            setReasonDialog(null);
        }
    };

    const handleRestore = async (item) => {
        try {
            await restore.mutateAsync(item.id);
            await logActivity({
                action: 'Restored',
                entityType: 'item',
                entityId: item.id,
                itemName: item.name,
                details: 'Restored from trash',
                reason: 'Inventory correction'
            });
            success(`Restored ${item.name} to inventory`);
        } catch (err) {
            console.error(err);
            showError('Failed to restore item');
        }
    };

    const handlePermanentDelete = (item) => {
        openReasonDialog('item_delete', item, 'Inventory correction');
    };

    const handleEmptyTrash = async () => {
        if (!confirmEmpty) {
            setConfirmEmpty(true);
            setTimeout(() => setConfirmEmpty(false), 5000);
            return;
        }

        openReasonDialog('item_empty', null, 'Inventory correction');
    };

    const handleRestoreLot = async (lot) => {
        try {
            await restoreLot(lot.id, 'Inventory correction');
            success(`Restored lot ${lot.internal_id || lot.lot_number || lot.id}`);
        } catch (err) {
            console.error(err);
            showError('Failed to restore lot');
        }
    };

    if (isLoading) {
        return (
            <div className="animate-fade-in pb-20">
                <div className="flex items-center justify-center h-64">
                    <div className="text-gray-400">Loading...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-in pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-h1 flex items-center gap-3">
                        <Trash2 className="text-gray-600" size={32} />
                        Trash Bin
                    </h1>
                    <p className="text-sub mt-2">Restore or permanently delete items</p>
                </div>
                {trashedItems.length > 0 && (
                    <button
                        onClick={handleEmptyTrash}
                        className={clsx(
                            "btn gap-2 whitespace-nowrap",
                            confirmEmpty
                                ? "btn-danger animate-pulse"
                                : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 hover:border-red-300"
                        )}
                    >
                        <Trash2 size={16} />
                        {confirmEmpty ? `Confirm: Empty Items (${trashedItems.length})` : 'Empty Item Trash'}
                    </button>
                )}
            </div>

            {trashedItems.length === 0 && trashedLots.length === 0 ? (
                <div className="card text-center py-16">
                    <Trash2 size={64} className="mx-auto text-gray-300 mb-4" />
                    <p className="text-xl font-semibold text-gray-400">Trash is empty</p>
                    <p className="text-sm text-gray-400 mt-2">Deleted items will appear here</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {trashedItems.length > 0 && (
                        <div className="card p-0 overflow-hidden">
                            <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-gray-900">Trashed Items</h3>
                                <span className="badge badge-neutral">{trashedItems.length} items</span>
                            </div>
                            <div className="table-container p-0 min-h-[200px]">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-gray-100 bg-gray-50/30">
                                            <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[35%]">Name</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Location</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Deleted On</th>
                                            <th className="p-4 pr-6 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[180px]">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {trashedItems.map(item => (
                                            <tr key={item.id} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="p-4 pl-6">
                                                    <div className="font-semibold text-gray-700">{item.name}</div>
                                                </td>
                                                <td className="p-4">
                                                    <span className="badge badge-neutral">{item.category || 'Reagent'}</span>
                                                </td>
                                                <td className="p-4 text-gray-600 text-sm">{item.location || 'Unknown'}</td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-2 text-sm text-gray-500">
                                                        <Calendar size={14} />
                                                        {format(parseISO(item.deleted_at), 'MMM d, yyyy HH:mm')}
                                                    </div>
                                                </td>
                                                <td className="p-4 pr-6">
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => handleRestore(item)}
                                                            className="btn btn-sm bg-green-50 text-green-700 border-green-200 hover:bg-green-100 hover:border-green-300 gap-1.5"
                                                            title="Restore item"
                                                        >
                                                            <RotateCcw size={14} />
                                                            Restore
                                                        </button>
                                                        <button
                                                            onClick={() => handlePermanentDelete(item)}
                                                            className="btn btn-sm bg-red-50 text-red-700 border-red-200 hover:bg-red-100 hover:border-red-300 gap-1.5"
                                                            title="Delete forever"
                                                        >
                                                            <Trash2 size={14} />
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {trashedLots.length > 0 && (
                        <div className="card p-0 overflow-hidden">
                            <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-gray-900">Trashed Lots</h3>
                                <span className="badge badge-neutral">{trashedLots.length} lots</span>
                            </div>
                            <div className="table-container p-0 min-h-[200px]">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-gray-100 bg-gray-50/30">
                                            <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Item</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Lot</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Location</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Quantity</th>
                                            <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Deleted On</th>
                                            <th className="p-4 pr-6 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[180px]">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {trashedLots.map(lot => (
                                            <tr key={lot.id} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="p-4 pl-6">
                                                    <div className="font-semibold text-gray-700">{lot.itemName || 'Unknown item'}</div>
                                                </td>
                                                <td className="p-4 text-sm text-gray-600 font-mono">{lot.internal_id || lot.lot_number || lot.id}</td>
                                                <td className="p-4 text-gray-600 text-sm">{lot.locationName || 'Unknown'}</td>
                                                <td className="p-4 text-gray-700 text-sm">{formatQuantity(lot.quantity, lot.unit)} {lot.unit || ''}</td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-2 text-sm text-gray-500">
                                                        <Calendar size={14} />
                                                        {lot.deleted_at ? format(parseISO(lot.deleted_at), 'MMM d, yyyy HH:mm') : '—'}
                                                    </div>
                                                </td>
                                                <td className="p-4 pr-6">
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => handleRestoreLot(lot)}
                                                            className="btn btn-sm bg-green-50 text-green-700 border-green-200 hover:bg-green-100 hover:border-green-300 gap-1.5"
                                                            title="Restore lot"
                                                        >
                                                            <RotateCcw size={14} />
                                                            Restore
                                                        </button>
                                                        <button
                                                            onClick={() => openReasonDialog('lot_delete', lot, 'Inventory correction')}
                                                            className="btn btn-sm bg-red-50 text-red-700 border-red-200 hover:bg-red-100 hover:border-red-300 gap-1.5"
                                                            title="Delete forever"
                                                        >
                                                            <Trash2 size={14} />
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {confirmEmpty && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                    <AlertTriangle className="text-red-600 shrink-0 mt-0.5" size={20} />
                    <div className="text-sm">
                        <p className="font-semibold text-red-900">Are you sure?</p>
                        <p className="text-red-700 mt-1">
                            Click "Empty Item Trash" again to permanently delete all {trashedItems.length} items. This action cannot be undone.
                        </p>
                    </div>
                </div>
            )}

            <ReasonModal
                isOpen={!!reasonDialog}
                title="Select a reason"
                description="This reason will be recorded in the activity log."
                defaultReason={reasonDialog?.defaultReason}
                onCancel={() => {
                    setReasonDialog(null);
                    setConfirmEmpty(false);
                }}
                onConfirm={handleReasonConfirm}
                confirmLabel="Confirm"
            />
        </div>
    );
};
