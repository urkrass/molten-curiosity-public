import React, { useState } from 'react';
import { X } from 'lucide-react';

const DEFAULT_FORM = {
    contractorName: '',
    pickupDate: '',
    receiptReference: '',
    certificateReference: '',
    routeNotes: '',
    closureNotes: ''
};

export const WasteCloseoutModal = ({ isOpen, container, onClose, onConfirm, isSubmitting = false }) => {
    const [form, setForm] = useState(DEFAULT_FORM);

    React.useEffect(() => {
        if (!isOpen) {
            setForm(DEFAULT_FORM);
            return;
        }

        setForm({
            contractorName: container?.disposalRecord?.contractorName || '',
            pickupDate: container?.disposalRecord?.pickupDate ? String(container.disposalRecord.pickupDate).slice(0, 10) : '',
            receiptReference: container?.disposalRecord?.receiptReference || '',
            certificateReference: container?.disposalRecord?.certificateReference || '',
            routeNotes: container?.disposalRecord?.route_notes || '',
            closureNotes: container?.closure_notes || ''
        });
    }, [container, isOpen]);

    if (!isOpen || !container) return null;

    const handleChange = (key, value) => {
        setForm((current) => ({ ...current, [key]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        await onConfirm?.(form);
    };

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-gray-950/45 p-4 backdrop-blur-sm">
            <div className="w-full max-w-2xl overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.22)]">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
                    <div>
                        <h3 className="text-lg font-bold text-slate-950">Close waste container</h3>
                        <p className="mt-1 text-sm text-slate-500">{container.label} requires disposal evidence before closure.</p>
                    </div>
                    <button onClick={onClose} className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white hover:text-slate-700">
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 p-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Contractor</label>
                            <input
                                required
                                className="input"
                                value={form.contractorName}
                                onChange={(event) => handleChange('contractorName', event.target.value)}
                                placeholder="Transporter or disposal contractor"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Pickup date</label>
                            <input
                                required
                                type="date"
                                className="input"
                                value={form.pickupDate}
                                onChange={(event) => handleChange('pickupDate', event.target.value)}
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Receipt reference</label>
                            <input
                                className="input"
                                value={form.receiptReference}
                                onChange={(event) => handleChange('receiptReference', event.target.value)}
                                placeholder="Manifest, receipt, or handoff number"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Certificate reference</label>
                            <input
                                className="input"
                                value={form.certificateReference}
                                onChange={(event) => handleChange('certificateReference', event.target.value)}
                                placeholder="Treatment or disposal certificate"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Route notes</label>
                        <textarea
                            className="input min-h-[88px]"
                            value={form.routeNotes}
                            onChange={(event) => handleChange('routeNotes', event.target.value)}
                            placeholder="Pickup route, receiving facility, or treatment detail"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Closure notes</label>
                        <textarea
                            className="input min-h-[88px]"
                            value={form.closureNotes}
                            onChange={(event) => handleChange('closureNotes', event.target.value)}
                            placeholder="Final confirmation, exceptions, or sign-off notes"
                        />
                    </div>

                    <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                            {isSubmitting ? 'Closing...' : 'Close with evidence'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
