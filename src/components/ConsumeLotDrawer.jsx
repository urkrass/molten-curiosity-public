import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle } from 'lucide-react';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';

const REASON_OPTIONS = [
    { value: 'prep', label: 'Prep' },
    { value: 'class', label: 'Class' },
    { value: 'experiment', label: 'Experiment' },
    { value: 'other', label: 'Other' }
];

const LAST_REASON_KEY = 'inventory.consume.last_reason';

export const ConsumeLotDrawer = ({
    isOpen,
    lot,
    item,
    lotOptions = [],
    selectedLotId = null,
    onSelectLot,
    onCancel,
    onConfirm,
    isSubmitting
}) => {
    const [quantity, setQuantity] = useState('');
    const [reasonCode, setReasonCode] = useState('prep');
    const [sessionLabel, setSessionLabel] = useState('');
    const [notes, setNotes] = useState('');
    const [preset, setPreset] = useState('part');

    useEffect(() => {
        if (!isOpen) return;
        const savedReason = window.localStorage.getItem(LAST_REASON_KEY);
        setQuantity('');
        setReasonCode(savedReason && REASON_OPTIONS.some((entry) => entry.value === savedReason) ? savedReason : 'prep');
        setSessionLabel('');
        setNotes('');
        setPreset('part');
    }, [isOpen, lot?.id]);

    useEffect(() => {
        if (!isOpen) return;
        window.localStorage.setItem(LAST_REASON_KEY, reasonCode);
    }, [isOpen, reasonCode]);

    const currentQuantity = Number(lot?.quantity || 0);
    const nextQuantity = useMemo(() => {
        const q = Number(quantity || 0);
        if (!q) return currentQuantity;
        return Math.max(0, currentQuantity - q);
    }, [quantity, currentQuantity]);

    const requiresNotes = reasonCode === 'other';
    const isOver = Number(quantity || 0) > currentQuantity;
    const willEmpty = Number(quantity || 0) > 0 && nextQuantity === 0;
    const canSubmit = !isSubmitting
        && Number(quantity || 0) > 0
        && !isOver
        && (!requiresNotes || notes.trim().length > 0);

    if (!isOpen || !lot) return null;

    const actionBar = (
        <ActionBar
            primaryAction={(
                <button
                    className="btn btn-primary"
                    disabled={!canSubmit}
                    onClick={() => onConfirm({ quantity, reasonCode, sessionLabel, notes })}
                    data-testid="consume-lot-confirm"
                >
                    {isSubmitting ? 'Saving...' : preset === 'all' ? 'Use all' : 'Use'}
                </button>
            )}
            secondaryActions={[
                <button
                    key="cancel"
                    className="btn btn-secondary"
                    onClick={onCancel}
                    data-testid="consume-lot-cancel"
                >
                    Cancel
                </button>
            ]}
            sticky
        />
    );

    return (
        <DetailDrawer
            isOpen={isOpen}
            onClose={onCancel}
            title="Use Container"
            subtitle={`${item?.name || lot.itemName} · ${lot.internal_id || lot.lot_number || lot.id}`}
            size="lg"
            contentClassName="pb-24"
            actions={actionBar}
            testId="consume-lot-drawer"
        >
            <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={clsx('btn btn-secondary btn-sm', preset === 'part' && 'bg-indigo-50 border-indigo-200 text-indigo-700')}
                        onClick={() => {
                            setPreset('part');
                            if (Number(quantity || 0) === currentQuantity) {
                                setQuantity('');
                            }
                        }}
                    >
                        Use part
                    </button>
                    <button
                        type="button"
                        className={clsx('btn btn-secondary btn-sm', preset === 'all' && 'bg-indigo-50 border-indigo-200 text-indigo-700')}
                        onClick={() => {
                            setPreset('all');
                            setQuantity(String(currentQuantity));
                        }}
                    >
                        Use all
                    </button>
                </div>

                {lotOptions.length > 1 && typeof onSelectLot === 'function' && (
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Container</label>
                        <select
                            className="input"
                            value={selectedLotId || lot?.id || ''}
                            onChange={(event) => onSelectLot(event.target.value)}
                        >
                            {lotOptions.map((entry) => {
                                const label = entry.internal_id || entry.lot_number || entry.id;
                                const unitLabel = entry.unit || entry.item?.unit || item?.unit || '';
                                const qtyLabel = Number(entry.quantity || 0);
                                return (
                                    <option key={entry.id} value={entry.id}>
                                        {`${entry.item?.name || item?.name || 'Container'} - ${label} - ${qtyLabel} ${unitLabel}`}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Quantity to use</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            className={clsx('input', isOver && 'border-red-300')}
                            value={quantity}
                            onChange={(event) => setQuantity(event.target.value)}
                            data-testid="consume-lot-quantity"
                        />
                        <div className="text-xs text-gray-400 mt-1">Available: {currentQuantity} {lot.unit || item?.unit || ''}</div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Reason code</label>
                        <select
                            className="input"
                            value={reasonCode}
                            onChange={(event) => setReasonCode(event.target.value)}
                            data-testid="consume-lot-reason"
                        >
                            {REASON_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Session label (optional)</label>
                        <input
                            className="input"
                            placeholder="Class Period 2"
                            value={sessionLabel}
                            onChange={(event) => setSessionLabel(event.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Notes {requiresNotes ? '(required)' : '(optional)'}</label>
                        <input
                            className="input"
                            placeholder={requiresNotes ? 'Describe usage' : 'Optional notes'}
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            data-testid="consume-lot-notes"
                        />
                    </div>
                </div>

                <div className={clsx('rounded-xl border p-4', willEmpty ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50')}>
                    <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
                        <span>Remaining after use</span>
                        <span>{nextQuantity} {lot.unit || item?.unit || ''}</span>
                    </div>
                    {willEmpty && (
                        <div className="mt-3 text-xs font-semibold text-amber-800">
                            This container will close automatically when the remainder reaches zero.
                        </div>
                    )}
                </div>

                {isOver && (
                    <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                        <AlertTriangle size={16} className="mt-0.5" />
                        Usage amount exceeds available quantity.
                    </div>
                )}
            </div>
        </DetailDrawer>
    );
};
