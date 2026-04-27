import React, { useState, useEffect, useRef } from 'react';
import { useInventory } from '../context/InventoryContext';
import { useWaste } from '../context/WasteContext';
import { Search, AlertTriangle, ArrowRight, CheckCircle, Archive } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';

export const ScanStation = () => {
    const { t } = useTranslation();
    const { items } = useInventory();
    const { addWasteEntry, suggestBin } = useWaste();

    const [scanQuery, setScanQuery] = useState('');
    const [scannedItem, setScannedItem] = useState(null);
    const [suggestedBin, setSuggestedBin] = useState(null);
    const [disposalQuantity, setDisposalQuantity] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const inputRef = useRef(null);

    // Auto-focus input for "Kiosk Mode" feel
    useEffect(() => {
        if (inputRef.current && !scannedItem) {
            inputRef.current.focus();
        }
    }, [scannedItem]);

    const handleScan = (e) => {
        e.preventDefault();
        // Mock lookup: Match name or ID
        const found = items.find(i =>
            i.name.toLowerCase().includes(scanQuery.toLowerCase()) ||
            i.id === scanQuery
        );

        if (found) {
            setScannedItem(found);
            const bin = suggestBin(found.hazardTags);
            setSuggestedBin(bin);
            setDisposalQuantity(''); // Reset
        } else {
            alert('Item not found in inventory database.');
        }
    };

    const handleDispose = () => {
        if (!scannedItem || !suggestedBin || !disposalQuantity) return;

        addWasteEntry({
            containerId: suggestedBin.id,
            itemName: scannedItem.name,
            hazardGroups: (scannedItem.hazardTags || []).map(tag => String(tag).toLowerCase()),
            quantity: disposalQuantity,
            unit: scannedItem.unit,
            entrySource: 'standalone',
            notes: 'Scan station entry'
        });

        setSuccessMsg(`Disposed ${disposalQuantity}${scannedItem.unit} of ${scannedItem.name} into ${suggestedBin.label}`);

        // Reset after delay
        setTimeout(() => {
            setSuccessMsg('');
            setScannedItem(null);
            setSuggestedBin(null);
            setScanQuery('');
        }, 3000);
    };

    const handleReset = () => {
        setScannedItem(null);
        setSuggestedBin(null);
        setScanQuery('');
    };

    return (
        <div className="max-w-4xl mx-auto p-6 animate-fade-in">
            <div className="mb-8 flex items-center gap-4">
                <div className="p-3 bg-indigo-100 rounded-lg text-indigo-600">
                    <Search size={32} />
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Waste Scan Station</h1>
                    <p className="text-gray-500">Scan chemical containers to identify proper disposal stream.</p>
                </div>
            </div>

            {/* MAIN INTERFACE */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                {/* LEFT: SCANNER / ITEM DETAIL */}
                <div className="space-y-6">
                    {!scannedItem ? (
                        <div className="card p-8 min-h-[400px] flex flex-col items-center justify-center text-center bg-gray-50 border-dashed border-2 border-gray-300">
                            <form onSubmit={handleScan} className="w-full max-w-sm">
                                <Search size={64} className="mx-auto mb-6 text-gray-300 animate-pulse" />
                                <h2 className="text-xl font-bold text-gray-700 mb-2">Ready to Scan</h2>
                                <p className="text-sm text-gray-400 mb-6">Scan barcode or enter item name manually</p>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    className="input text-center text-lg h-12"
                                    placeholder="Waiting for input..."
                                    value={scanQuery}
                                    onChange={(e) => setScanQuery(e.target.value)}
                                />
                                <button type="submit" className="btn btn-primary w-full mt-4">Simulate Scan</button>
                            </form>
                        </div>
                    ) : (
                        <div className="card p-0 overflow-hidden border-indigo-200 shadow-md">
                            <div className="bg-indigo-50 p-6 border-b border-indigo-100">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">Identified Item</div>
                                        <h2 className="text-2xl font-bold text-indigo-900 leading-tight">{scannedItem.name}</h2>
                                    </div>
                                    <Archive className="text-indigo-300" size={40} />
                                </div>
                            </div>
                            <div className="p-6 space-y-4">
                                <div>
                                    <span className="text-xs font-bold text-gray-500 uppercase">Chemical Hazards</span>
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {scannedItem.hazardTags && scannedItem.hazardTags.length > 0 ? (
                                            scannedItem.hazardTags.map(tag => (
                                                <span key={tag} className="badge badge-warning flex items-center gap-1">
                                                    <AlertTriangle size={12} /> {tag}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="badge badge-success">No Hazards</span>
                                        )}
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-gray-100">
                                    <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Amount to Dispose ({scannedItem.unit})</label>
                                    <input
                                        type="number"
                                        autoFocus
                                        className="input text-lg font-mono"
                                        placeholder="0.00"
                                        value={disposalQuantity}
                                        onChange={(e) => setDisposalQuantity(e.target.value)}
                                    />
                                </div>

                                <button onClick={handleReset} className="text-xs text-gray-400 hover:text-gray-600 underline mt-2 block">
                                    Cancel & Scan New Item
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT: SMART BIN SUGGESTION */}
                <div className="space-y-6">
                    {successMsg ? (
                        <div className="h-full flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-300">
                            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mb-4">
                                <CheckCircle size={40} />
                            </div>
                            <h2 className="text-2xl font-bold text-emerald-800">Disposal Recorded</h2>
                            <p className="text-emerald-600 mt-2">{successMsg}</p>
                        </div>
                    ) : scannedItem ? (
                        <div className="h-full flex flex-col">
                            <div className={clsx(
                                "card flex-1 p-6 border-2 transition-all duration-500",
                                suggestedBin ? "border-emerald-400 bg-emerald-50/30" : "border-gray-200 bg-gray-50"
                            )}>
                                <h3 className="text-lg font-bold text-gray-700 mb-6 flex items-center gap-2">
                                    <Archive size={20} /> Smart Bin System
                                </h3>

                                {suggestedBin ? (
                                    <div className="text-center space-y-6 mt-10">
                                        <div className="text-sm text-gray-500 uppercase tracking-widest">Recommended Disposal</div>
                                        <div className="text-4xl font-black text-emerald-600 animate-bounce">{suggestedBin.label}</div>

                                        <div className="inline-block px-4 py-2 bg-white rounded-lg border border-emerald-200 shadow-sm text-sm text-emerald-700">
                                            Located at: <strong>{suggestedBin.locationName}</strong>
                                        </div>

                                        <div className="pt-10">
                                            <button
                                                onClick={handleDispose}
                                                disabled={!disposalQuantity}
                                                className="btn btn-primary w-full h-14 text-lg shadow-lg shadow-emerald-200 disabled:opacity-50 disabled:shadow-none"
                                            >
                                                CONFIRM DISPOSAL <ArrowRight className="ml-2" />
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center mt-20 text-gray-400">
                                        <AlertTriangle size={48} className="mx-auto mb-4 opacity-50" />
                                        <h4 className="text-lg font-bold">No Matching Bin</h4>
                                        <p>System could not identify a specific hazard stream. Please consult Lab Manager.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        // IDLE STATE RIGHT PANEL
                        <div className="h-full opacity-30 flex items-center justify-center p-12 border-2 border-dashed border-gray-200 rounded-xl">
                            <div className="text-center">
                                <Archive size={48} className="mx-auto mb-4 text-gray-400" />
                                <p className="text-gray-400 font-medium">Smart Bin Suggestions will appear here</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
