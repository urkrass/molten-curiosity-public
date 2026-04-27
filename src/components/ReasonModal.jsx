import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';

const DEFAULT_REASONS = [
    'Inventory correction',
    'Expired',
    'Contaminated',
    'Damaged container',
    'Other'
];

export const ReasonModal = ({
    isOpen,
    title,
    description,
    defaultReason,
    dispositionOptions,
    defaultDisposition,
    dispositionLabel,
    onCancel,
    onConfirm,
    reasons = DEFAULT_REASONS,
    confirmLabel = 'Confirm'
}) => {
    const initialReason = useMemo(() => {
        if (defaultReason && reasons.includes(defaultReason)) return defaultReason;
        return reasons[0];
    }, [defaultReason, reasons]);

    const [selected, setSelected] = useState(initialReason);
    const [customReason, setCustomReason] = useState('');
    const [selectedDisposition, setSelectedDisposition] = useState(defaultDisposition || dispositionOptions?.[0]);

    useEffect(() => {
        if (isOpen) {
            setSelected(initialReason);
            setCustomReason('');
            setSelectedDisposition(defaultDisposition || dispositionOptions?.[0]);
        }
    }, [isOpen, initialReason, defaultDisposition, dispositionOptions]);

    if (!isOpen) return null;

    const isOther = selected === 'Other';
    const customValue = customReason.trim();
    const hasDisposition = !dispositionOptions || !!selectedDisposition;
    const canConfirm = selected && (!isOther || customValue.length > 0) && hasDisposition;
    const finalReason = isOther ? `Other: ${customValue}` : selected;

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
            <div className="card w-full max-w-md shadow-2xl m-0 overflow-hidden">
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
                    <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
                        <X size={16} />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    {description && <p className="text-sm text-gray-500">{description}</p>}
                    <div className="space-y-2">
                        {reasons.map((reason) => (
                            <label
                                key={reason}
                                className={clsx(
                                    'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                                    selected === reason ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:bg-gray-50'
                                )}
                            >
                                <input
                                    type="radio"
                                    name="reason"
                                    value={reason}
                                    checked={selected === reason}
                                    onChange={() => setSelected(reason)}
                                />
                                <span className="text-sm font-medium text-gray-700">{reason}</span>
                            </label>
                        ))}
                    </div>
                    {isOther && (
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Reason</label>
                            <input
                                type="text"
                                value={customReason}
                                onChange={(event) => setCustomReason(event.target.value)}
                                className="input"
                                placeholder="Describe the reason"
                                autoFocus
                            />
                        </div>
                    )}
                    {dispositionOptions && (
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">
                                {dispositionLabel || 'Disposition'}
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {dispositionOptions.map(option => (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => setSelectedDisposition(option)}
                                        className={clsx(
                                            'px-3 py-2 rounded-md border text-xs font-semibold uppercase tracking-wide',
                                            selectedDisposition === option
                                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                                                : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                                        )}
                                    >
                                        {option}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50">
                    <button type="button" onClick={onCancel} className="btn btn-secondary">Cancel</button>
                    <button
                        type="button"
                        onClick={() => onConfirm(dispositionOptions ? { reason: finalReason, disposition: selectedDisposition } : finalReason)}
                        disabled={!canConfirm}
                        className={clsx(
                            'btn btn-primary',
                            !canConfirm && 'opacity-50 cursor-not-allowed'
                        )}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};
