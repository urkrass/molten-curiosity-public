import React, { useMemo, useState, useEffect } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';

export const WasteEntryDrawer = ({
    isOpen,
    containers,
    lot,
    item,
    defaultContainerId,
    onCancel,
    onConfirm,
    evaluateContainerCompatibility,
    isSubmitting,
    error
}) => {
    const [containerId, setContainerId] = useState(defaultContainerId || '');
    const [itemName, setItemName] = useState('');
    const [quantity, setQuantity] = useState('');
    const [unit, setUnit] = useState('');
    const [hazards, setHazards] = useState('');
    const [notes, setNotes] = useState('');
    const [trainingAcknowledged, setTrainingAcknowledged] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setContainerId(defaultContainerId || '');
        setItemName(item?.name || lot?.itemName || '');
        setQuantity('');
        setUnit(lot?.unit || item?.unit || '');
        setHazards((item?.hazardTags || []).join(', '));
        setNotes('');
        setTrainingAcknowledged(false);
    }, [isOpen, defaultContainerId, item, lot]);

    const lotQuantity = Number(lot?.quantity || 0);
    const nextQuantity = useMemo(() => {
        const q = Number(quantity || 0);
        if (!q || !lot) return lotQuantity;
        return Math.max(0, lotQuantity - q);
    }, [quantity, lotQuantity, lot]);

    const isOver = lot && Number(quantity || 0) > lotQuantity;
    const requiresName = !lot;
    const currentHazards = useMemo(
        () => hazards.split(',').map(tag => tag.trim()).filter(Boolean),
        [hazards]
    );
    const containerOptions = useMemo(() => containers
        .map((container) => ({
            container,
            evaluation: evaluateContainerCompatibility
                ? evaluateContainerCompatibility(container.id, currentHazards)
                : null
        }))
        .sort((left, right) => {
            const leftOk = left.evaluation ? left.evaluation.ok : left.container.status === 'open';
            const rightOk = right.evaluation ? right.evaluation.ok : right.container.status === 'open';
            if (leftOk !== rightOk) return leftOk ? -1 : 1;
            if (left.container.status !== right.container.status) {
                return left.container.status === 'open' ? -1 : 1;
            }
            return String(left.container.label || '').localeCompare(String(right.container.label || ''));
        }), [containers, currentHazards, evaluateContainerCompatibility]);
    const selectedCompatibility = useMemo(
        () => containerOptions.find((entry) => entry.container.id === containerId)?.evaluation || null,
        [containerId, containerOptions]
    );
    const selectedCompatibilityTone = selectedCompatibility?.ok === false
        ? 'danger'
        : selectedCompatibility?.warnings?.length
            ? 'warning'
            : 'healthy';
    const canSubmit = !isSubmitting
        && containerId
        && Number(quantity || 0) > 0
        && trainingAcknowledged
        && (!requiresName || itemName.trim().length > 0)
        && !isOver
        && (!selectedCompatibility || selectedCompatibility.ok);

    if (!isOpen) return null;

    const actionBar = (
        <ActionBar
            primaryAction={(
                <button
                    className="btn btn-primary"
                    disabled={!canSubmit}
                    onClick={() => onConfirm({
                        containerId,
                        itemName: itemName.trim(),
                        hazardGroups: hazards.split(',').map(tag => tag.trim()).filter(Boolean),
                        quantity,
                        unit,
                        notes,
                        trainingAcknowledged,
                        acknowledged: trainingAcknowledged
                    })}
                    data-testid="waste-entry-confirm"
                >
                    {isSubmitting ? 'Saving...' : 'Send to waste'}
                </button>
            )}
            secondaryActions={[
                <button
                    key="cancel"
                    className="btn btn-secondary"
                    onClick={onCancel}
                    data-testid="waste-entry-cancel"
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
            title="Send to Waste"
            subtitle={lot ? 'From stock container' : 'Standalone entry'}
            size="lg"
            contentClassName="pb-24"
            actions={actionBar}
            testId="waste-entry-drawer"
        >
            <div className="space-y-4" data-testid="waste-entry-drawer-content">
                {lot && (
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setQuantity(String(lotQuantity))}
                        >
                            Send remainder to waste
                        </button>
                    </div>
                )}

                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Waste container</label>
                    <select
                        className="input"
                        value={containerId}
                        onChange={(event) => setContainerId(event.target.value)}
                        data-testid="waste-entry-container"
                    >
                        <option value="">Select container</option>
                        {containerOptions.map(({ container, evaluation }) => {
                            const optionBlocked = evaluation ? !evaluation.ok : container.status !== 'open';
                            const suffix = optionBlocked
                                ? evaluation?.message || container.status
                                : evaluation?.warnings?.[0] || container.status;
                            return (
                                <option key={container.id} value={container.id} disabled={optionBlocked}>
                                    {container.label} ({suffix})
                                </option>
                            );
                        })}
                    </select>
                    {containers.length === 0 && (
                        <div className="mt-2 text-sm text-amber-700">
                            No open waste container is available. Set up a satellite accumulation area before sending stock to waste.
                        </div>
                    )}
                    {selectedCompatibility && (
                        <div
                            className={clsx(
                                'mt-3 flex items-start gap-2 rounded-lg border p-3 text-sm',
                                selectedCompatibilityTone === 'healthy'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : selectedCompatibilityTone === 'warning'
                                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                                    : 'border-red-200 bg-red-50 text-red-700'
                            )}
                        >
                            {selectedCompatibilityTone === 'healthy' ? (
                                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                            ) : (
                                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                            )}
                            <span>{selectedCompatibility.message}</span>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Item name</label>
                        <input
                            className={clsx('input', requiresName && itemName.trim().length === 0 && 'border-amber-300')}
                            value={itemName}
                            onChange={(event) => setItemName(event.target.value)}
                            disabled={!!lot}
                            placeholder={lot ? '' : 'e.g., Acetone waste'}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Hazards</label>
                        <input
                            className="input"
                            value={hazards}
                            onChange={(event) => setHazards(event.target.value)}
                            placeholder="flammable, corrosive"
                            disabled={!!lot && item?.hazardTags?.length > 0}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Quantity</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            className={clsx('input', isOver && 'border-red-300')}
                            value={quantity}
                            onChange={(event) => setQuantity(event.target.value)}
                            data-testid="waste-entry-quantity"
                        />
                        {lot && (
                            <div className="text-xs text-gray-400 mt-1">Available: {lotQuantity} {lot.unit || ''}</div>
                        )}
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Unit</label>
                        <input
                            className="input"
                            value={unit}
                            onChange={(event) => setUnit(event.target.value)}
                            placeholder="mL, g"
                        />
                    </div>
                </div>

                {lot && (
                    <div className={clsx('rounded-xl border p-4', nextQuantity === 0 ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50')}>
                        <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
                            <span>Remaining after waste</span>
                            <span>{nextQuantity} {unit}</span>
                        </div>
                        {nextQuantity === 0 && (
                            <div className="mt-3 text-xs font-semibold text-amber-800">
                                This container will close automatically and the waste entry will be recorded in the same transaction.
                            </div>
                        )}
                    </div>
                )}

                <label className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-700">
                    <input
                        type="checkbox"
                        className="mt-1"
                        checked={trainingAcknowledged}
                        onChange={(event) => setTrainingAcknowledged(event.target.checked)}
                        data-testid="waste-entry-training-ack"
                    />
                    <span>I am authorized for hazardous waste handling and this entry matches the waste stream selected above.</span>
                </label>

                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Notes</label>
                    <input
                        className="input"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Optional notes"
                    />
                </div>

                {isOver && (
                    <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                        <AlertTriangle size={16} className="mt-0.5" />
                        Waste quantity exceeds available quantity.
                    </div>
                )}

                {error && (
                    <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                        <AlertTriangle size={16} className="mt-0.5" />
                        {error}
                    </div>
                )}
            </div>
        </DetailDrawer>
    );
};
