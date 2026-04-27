import React, { useRef, useState } from 'react';
import { useSafety } from '../context/SafetyContext';
import { AlertTriangle, Trash2, FileText, CheckCircle, ShieldAlert, Search, Download, Upload } from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useInventory } from '../context/InventoryContext';
import { useVirtualizer } from '@tanstack/react-virtual';
import { SafetyProgramPanel } from './compliance/SafetyProgramPanel';

const WASTE_TYPES = [
    'Halogenated Solvents',
    'Non-Halogenated Solvents',
    'Heavy Metal Solutions',
    'Acidic Waste',
    'Basic Waste',
    'Biohazard/Sharps',
    'Solid Chemical Waste'
];

export const SafetyDashboard = () => {
    const { t } = useTranslation();
    const { compatibilityAlerts, wasteLogs, addWasteLog } = useSafety();
    const [isLoggingWaste, setIsLoggingWaste] = useState(false);
    const [sdsSearch, setSdsSearch] = useState('');
    const [activeTab, setActiveTab] = useState('overview');

    const { items } = useInventory();

    const wasteLogParentRef = useRef(null);
    const wasteLogVirtualizer = useVirtualizer({
        count: wasteLogs.length,
        getScrollElement: () => wasteLogParentRef.current,
        estimateSize: () => 56,
        overscan: 8
    });
    const wasteLogRows = wasteLogVirtualizer.getVirtualItems();
    const wasteLogTotalSize = wasteLogVirtualizer.getTotalSize();
    const wasteLogGrid = '140px minmax(0, 1fr) 140px 140px minmax(0, 2fr)';

    const filteredSdsItems = items.filter(item =>
        (item.name.toLowerCase().includes(sdsSearch.toLowerCase()) ||
            item.category.toLowerCase().includes(sdsSearch.toLowerCase())) &&
        item.category === 'Reagent'
    );

    const handleLogWaste = (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        addWasteLog({
            type: formData.get('type'),
            amount: formData.get('amount') + ' ' + formData.get('unit'),
            user: 'Current User', // Ideally from AuthContext
            notes: formData.get('notes')
        });
        setIsLoggingWaste(false);
    };

    return (
        <div className="animate-fade-in space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-h1 flex items-center gap-3">
                        <ShieldAlert className="text-indigo-600" size={32} />
                        Safety Program
                    </h1>
                    <p className="text-sub mt-2">Manage controlled documents, inspections, chemical hygiene planning, and hazardous waste for practical science sessions.</p>
                </div>
                <button className="btn btn-primary whitespace-nowrap" onClick={() => setIsLoggingWaste(true)}>
                    + {t('safety.log_waste_button')}
                </button>
            </div>

            {/* TAB NAVIGATION */}
            <div className="flex gap-6 border-b border-gray-200 mb-6 overflow-x-auto">
                <button
                    onClick={() => setActiveTab('program')}
                    className={clsx(
                        "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                        activeTab === 'program'
                            ? "border-indigo-600 text-indigo-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    Safety Program
                </button>
                <button
                    onClick={() => setActiveTab('overview')}
                    className={clsx(
                        "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                        activeTab === 'overview'
                            ? "border-indigo-600 text-indigo-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    {t('safety.tabs.overview')}
                </button>
                <button
                    onClick={() => setActiveTab('waste_log')}
                    className={clsx(
                        "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                        activeTab === 'waste_log'
                            ? "border-indigo-600 text-indigo-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    {t('safety.tabs.waste_log')}
                </button>
                <button
                    onClick={() => setActiveTab('sds_library')}
                    className={clsx(
                        "pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                        activeTab === 'sds_library'
                            ? "border-indigo-600 text-indigo-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    {t('safety.tabs.sds_library')}
                </button>
            </div>

            {activeTab === 'program' && (
                <section className="animate-fade-in">
                    <div className="mb-4">
                        <h2 className="text-xl font-bold text-gray-900">Practical Science Safety Program</h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Controlled documents, chemical hygiene planning, inspections, and corrective actions for the practical science service.
                        </p>
                    </div>
                    <SafetyProgramPanel />
                </section>
            )}

            {/* ALERTS SECTION (Overview) */}
            {activeTab === 'overview' && (
                <section className="animate-fade-in">
                    <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <AlertTriangle className={compatibilityAlerts.length > 0 ? "text-red-500" : "text-gray-400"} />
                        {t('safety.alerts_title')} ({compatibilityAlerts.length})
                    </h2>

                    {compatibilityAlerts.length > 0 ? (
                        <div className="grid grid-cols-1 gap-4">
                            {compatibilityAlerts.map(alert => (
                                <div key={alert.id} className="p-4 bg-red-50 border-l-4 border-red-500 rounded-lg flex justify-between items-start">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-bold text-red-700 text-lg">{alert.location}</span>
                                            <span className="badge badge-danger">{t('safety.high_risk')}</span>
                                        </div>
                                        <p className="text-red-800 font-medium">{alert.message}</p>
                                        <p className="text-red-600 text-sm mt-1">{t('safety.incompatible_items')}</p>
                                        <ul className="list-disc list-inside text-red-700 text-sm pl-2">
                                            {alert.items.slice(0, 5).map(item => (
                                                <li key={item}>{item}</li>
                                            ))}
                                            {alert.items.length > 5 && <li>{t('safety.and_more')}</li>}
                                        </ul>
                                    </div>
                                    <div className="text-red-400">
                                        <AlertTriangle size={32} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="card p-8 text-center text-emerald-600 bg-emerald-50 border border-emerald-100 flex flex-col items-center">
                            <CheckCircle size={48} className="mb-2" />
                            <h3 className="font-bold text-lg">{t('safety.all_clear.title')}</h3>
                            <p>{t('safety.all_clear.message')}</p>
                        </div>
                    )}
                </section>
            )}

            {/* WASTE LOGS SECTION */}
            {activeTab === 'waste_log' && (
                <section className="animate-fade-in">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Trash2 className="text-gray-500" />
                            {t('safety.waste_log.title')}
                        </h2>
                        {/* Only show button if not in header? Or duplicate is fine for ease of access */}
                    </div>
                    <div className="card">
                        <div className="table-container p-0">
                            <div className="overflow-x-auto">
                                <div className="min-w-[920px]">
                                    <div
                                        className="grid border-b border-gray-100 bg-gray-50/30"
                                        style={{ gridTemplateColumns: wasteLogGrid }}
                                    >
                                        <div className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.waste_log.date')}</div>
                                        <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.waste_log.waste_stream')}</div>
                                        <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.waste_log.amount')}</div>
                                        <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.waste_log.user')}</div>
                                        <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.waste_log.notes')}</div>
                                    </div>
                                    <div ref={wasteLogParentRef} className="relative max-h-[520px] overflow-y-auto">
                                        <div style={{ height: wasteLogTotalSize, position: 'relative' }}>
                                            {wasteLogRows.map((virtualRow) => {
                                                const log = wasteLogs[virtualRow.index];
                                                if (!log) return null;
                                                return (
                                                    <div
                                                        key={log.id || virtualRow.key}
                                                        data-index={virtualRow.index}
                                                        ref={wasteLogVirtualizer.measureElement}
                                                        className="grid items-center border-b border-gray-50 hover:bg-gray-50/80 transition-colors"
                                                        style={{
                                                            gridTemplateColumns: wasteLogGrid,
                                                            position: 'absolute',
                                                            top: 0,
                                                            transform: `translateY(${virtualRow.start}px)`,
                                                            width: '100%'
                                                        }}
                                                    >
                                                        <div className="p-4 pl-6 font-mono text-gray-600">{log.date || log.log_date || '-'}</div>
                                                        <div className="p-4"><span className="badge badge-neutral">{log.type || log.waste_stream || '-'}</span></div>
                                                        <div className="p-4 font-bold text-gray-700">{log.amount || '-'}</div>
                                                        <div className="p-4 text-sm text-gray-500">{log.user || log.user_name || '-'}</div>
                                                        <div className="p-4 text-sm text-gray-400 italic">{log.notes || '-'}</div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        {wasteLogs.length === 0 && (
                                            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                                {t('safety.waste_log.empty', 'No waste logs recorded.')}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* SDS LIBRARY SECTION */}
            {activeTab === 'sds_library' && (
                <section className="animate-fade-in">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <FileText className="text-gray-500" />
                            {t('safety.sds_library.title')}
                        </h2>
                        <div className="relative w-full md:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                placeholder={t('safety.sds_library.search_placeholder')}
                                className="input pl-10 py-2 text-sm w-full"
                                onChange={(e) => setSdsSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="card overflow-hidden">
                        <div className="table-container p-0 max-h-[600px] overflow-y-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 z-10 bg-gray-50 shadow-sm">
                                    <tr className="border-b border-gray-100">
                                        <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.sds_library.status')}</th>
                                        <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.sds_library.item')}</th>
                                        <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.sds_library.category')}</th>
                                        <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.sds_library.location')}</th>
                                        <th className="p-4 pr-6 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('safety.sds_library.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {filteredSdsItems.map(item => (
                                        <tr key={item.id} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="p-4 pl-6">
                                                {item.sdsUrl ? (
                                                    <div className="flex items-center gap-2 text-emerald-600 text-xs font-bold uppercase tracking-wider">
                                                        <CheckCircle size={16} />
                                                        <span>OK</span>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2 text-red-500 text-xs font-bold uppercase tracking-wider">
                                                        <AlertTriangle size={16} />
                                                        <span>{t('safety.sds_library.missing')}</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 font-bold text-gray-900">{item.name}</td>
                                            <td className="p-4">
                                                <span className="badge badge-neutral">
                                                    {item.category}
                                                </span>
                                            </td>
                                            <td className="p-4 text-sm text-gray-500">{item.preferredStorage}</td>
                                            <td className="p-4 pr-6 text-right">
                                                {item.sdsUrl ? (
                                                    <a
                                                        href={item.sdsUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="btn btn-secondary py-1 px-3 text-xs inline-flex items-center gap-2 h-8"
                                                    >
                                                        <Download size={14} />
                                                        {t('safety.sds_library.view')}
                                                    </a>
                                                ) : (
                                                    <button className="btn btn-outline py-1 px-3 text-xs inline-flex items-center gap-2 h-8 border-dashed text-gray-400 hover:text-indigo-600 hover:border-indigo-600">
                                                        <Upload size={14} />
                                                        {t('safety.sds_library.upload')}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredSdsItems.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="p-8 text-center text-gray-400">
                                                {sdsSearch ? `No items found matching "${sdsSearch}"` : "No Reagents found."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            )}



            {/* WASTE MODAL */}
            {isLoggingWaste && (
                <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
                    <div className="card w-full max-w-md shadow-2xl m-0 overflow-hidden">
                        <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
                            <h3 className="text-lg font-semibold text-gray-900">{t('safety.modal.title')}</h3>
                        </div>
                        <form onSubmit={handleLogWaste} className="p-6 flex flex-col gap-6">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('safety.modal.waste_type')}</label>
                                <select name="type" className="input" required>
                                    <option value="">{t('safety.modal.select_stream')}</option>
                                    {WASTE_TYPES.map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('safety.modal.amount')}</label>
                                    <input name="amount" type="number" step="0.1" required className="input" placeholder="0.0" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('safety.modal.unit')}</label>
                                    <select name="unit" className="input">
                                        <option value="L">Litres (L)</option>
                                        <option value="mL">Millilitres (mL)</option>
                                        <option value="kg">Kilograms (kg)</option>
                                        <option value="g">Grams (g)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('safety.modal.notes')}</label>
                                <textarea name="notes" className="input min-h-[80px]" placeholder={t('safety.modal.notes_placeholder')}></textarea>
                            </div>

                            <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsLoggingWaste(false)} className="btn btn-secondary">{t('safety.modal.cancel')}</button>
                                <button type="submit" className="btn btn-primary">{t('safety.modal.submit')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
