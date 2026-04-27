import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle } from 'lucide-react';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';

const REASON_OPTIONS = [
    { value: 'stocktake', label: 'After stocktake' },
    { value: 'damaged_label', label: 'Relabeled / recounted' },
    { value: 'spill', label: 'Spill or breakage' },
    { value: 'other', label: 'Other' }
];

export const AdjustQuantityDrawer = ({
    isOpen,
    lot,
    item,
    onCancel,
    onConfirm,
    isSubmitting
}) => {
    const [observedQuantity, setObservedQuantity] = useState('');
    const [reasonCode, setReasonCode] = useState('stocktake');
    const [notes, setNotes] = useState('');
    const [investigationRequired, setInvestigationRequired] = useState(false);

    useEffect(() => {
        if (!isOpen || !lot) return;
        setObservedQuantity(String(Number(lot.quantity || 0)));
        setReasonCode('stocktake');
        setNotes('');
        setInvestigationRequired(false);
    }, [isOpen, lot]);

    const currentQuantity = Number(lot?.quantity || 0);
    const nextQuantity = Number(observedQuantity || 0);
    const delta = useMemo(() => nextQuantity - currentQuantity, [currentQuantity, nextQuantity]);
    const requiresNotes = reasonCode === 'other' || investigationRequired;
    const canSubmit = !isSubmitting
        && Number.isFinite(nextQuantity)
        && nextQuantity >= 0
        && (!requiresNotes || notes.trim().length > 0);

    if (!isOpen || !lot) return null;

    const actionBar = (
        <ActionBar
            primaryAction={(
                <button
                    className="btn btn-primary"
                    disabled={!canSubmit}
                    onClick={() => onConfirm({
                        observedQuantity: nextQuantity,
                        reasonCode,
                        notes,
                        investigationRequired
                    })}
                    data-testid="adjust-lot-confirm"
                >
                    {isSubmitting ? 'Saving...' : 'Adjust quantity'}
                </button>
            )}
            secondaryActions={[
                <button
                    key="cancel"
                    className="btn btn-secondary"
                    onClick={onCancel}
                    data-testid="adjust-lot-cancel"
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
            title="Adjust Container"
            subtitle={`${item?.name || lot.itemName} · ${lot.internal_id || lot.lot_number || lot.id}`}
            size="lg"
            contentClassName="pb-24"
            actions={actionBar}
            testId="adjust-lot-drawer"
        >
            <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Observed quantity</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="input"
                            value={observedQuantity}
                            onChange={(event) => setObservedQuantity(event.target.value)}
                            data-testid="adjust-lot-quantity"
                        />
                        <div className="text-xs text-gray-400 mt-1">Recorded: {currentQuantity} {lot.unit || item?.unit || ''}</div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Reason code</label>
                        <select
                            className="input"
                            value={reasonCode}
                            onChange={(event) => setReasonCode(event.target.value)}
                            data-testid="adjust-lot-reason"
                        >
                            {REASON_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                        type="checkbox"
                        checked={investigationRequired}
                        onChange={(event) => setInvestigationRequired(event.target.checked)}
                        className="w-4 h-4"
                    />
                    Flag for investigation
                </label>

                <div className={clsx(
                    'rounded-xl border p-4',
                    nextQuantity === 0 ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50'
                )}>
                    <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
                        <span>Change</span>
                        <span className={clsx(delta < 0 ? 'text-rose-700' : delta > 0 ? 'text-emerald-700' : 'text-gray-700')}>
                            {delta > 0 ? '+' : ''}{delta} {lot.unit || item?.unit || ''}
                        </span>
                    </div>
                    {nextQuantity === 0 && (
                        <div className="mt-3 flex items-start gap-2 text-xs font-semibold text-amber-800">
                            <AlertTriangle size={14} className="mt-0.5" />
                            This container will close automatically because the adjusted quantity is zero.
                        </div>
                    )}
                </div>

                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">
                        Notes {requiresNotes ? '(required)' : '(optional)'}
                    </label>
                    <textarea
                        className="input min-h-[120px]"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder={requiresNotes ? 'Explain what was found and why the correction is needed' : 'Optional notes'}
                        data-testid="adjust-lot-notes"
                    />
                </div>
            </div>
        </DetailDrawer>
    );
};
