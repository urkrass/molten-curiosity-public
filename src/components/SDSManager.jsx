import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSDS, useSDSMutations } from '../hooks/queries/useSDSQuery';
import { useAuth } from '../context/AuthContext';
import { SDSStatusBadge } from './common/SDSStatusBadge';
import { format } from 'date-fns';

export const SDSManager = ({ itemId, itemName, onClose }) => {
    const { t } = useTranslation();
    const { data: sdsList, isLoading } = useSDS(itemId);
    const { addSDS, deleteSDS } = useSDSMutations(itemId);
    const { hasRole } = useAuth();

    // Permission check: operational roles can edit
    const canEdit = hasRole(['master_admin', 'admin', 'lab_tech']);

    const [isAdding, setIsAdding] = useState(false);
    const [newUrl, setNewUrl] = useState('');
    const [newDate, setNewDate] = useState('');
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!newUrl || !newDate) {
            setError(t('common.required_fields') || 'All fields are required');
            return;
        }

        try {
            await addSDS.mutateAsync({
                url: newUrl,
                revision_date: newDate,
                itemName
            });
            setIsAdding(false);
            setNewUrl('');
            setNewDate('');
        } catch (err) {
            setError(err.message);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm(t('common.confirm_delete') || 'Are you sure?')) {
            try {
                await deleteSDS.mutateAsync({ id, itemName });
            } catch (err) {
                alert(err.message);
            }
        }
    };

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 overflow-hidden flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center p-6 border-b border-gray-200">
                    <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold text-gray-900">
                            {t('sds.manage_title') || 'Safety Data Sheets'}
                        </h2>
                        {!isLoading && <SDSStatusBadge sdsList={sdsList} />}
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {isLoading ? (
                        <div className="flex justify-center p-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* List Existing */}
                            <div className="space-y-3">
                                {sdsList?.length === 0 ? (
                                    <p className="text-gray-500 italic text-center py-4 bg-gray-50 rounded-lg">
                                        {t('sds.no_docs') || 'No Safety Data Sheets found.'}
                                    </p>
                                ) : (
                                    sdsList?.map(doc => (
                                        <div key={doc.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100 hover:border-gray-200 transition-colors">
                                            <div className="flex-1 min-w-0">
                                                <a
                                                    href={doc.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-indigo-600 font-medium hover:underline truncate block flex items-center gap-2"
                                                >
                                                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                    </svg>
                                                    {doc.url}
                                                </a>
                                                <div className="text-sm text-gray-500 mt-1 flex gap-4">
                                                    <span>
                                                        <span className="font-medium">Revised:</span> {format(new Date(doc.revision_date), 'MMM d, yyyy')}
                                                    </span>
                                                    <span className="text-xs bg-gray-200 px-1.5 py-0.5 rounded text-gray-600">
                                                        {new Date(doc.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </div>
                                            {canEdit && (
                                                <button
                                                    onClick={() => handleDelete(doc.id)}
                                                    className="ml-4 text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50"
                                                    title={t('common.delete')}
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Add New Form */}
                            {canEdit && (
                                <div className="border-t pt-6 mt-6">
                                    {!isAdding ? (
                                        <button
                                            onClick={() => setIsAdding(true)}
                                            className="w-full py-2 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-indigo-500 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                            </svg>
                                            {t('sds.add_new') || 'Add SDS Link'}
                                        </button>
                                    ) : (
                                        <form onSubmit={handleSubmit} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                            <h3 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wider">
                                                {t('sds.add_new') || 'Add New SDS'}
                                            </h3>

                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        SDS URL
                                                    </label>
                                                    <input
                                                        type="url"
                                                        required
                                                        value={newUrl}
                                                        onChange={(e) => setNewUrl(e.target.value)}
                                                        placeholder="https://example.com/sds/chemical.pdf"
                                                        className="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Revision Date
                                                    </label>
                                                    <input
                                                        type="date"
                                                        required
                                                        value={newDate}
                                                        onChange={(e) => setNewDate(e.target.value)}
                                                        max={new Date().toISOString().split('T')[0]}
                                                        className="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                                    />
                                                    <p className="mt-1 text-xs text-gray-500">
                                                        Date on the SDS document. Used to determine if outdated (&gt;5 years).
                                                    </p>
                                                </div>

                                                {error && (
                                                    <div className="text-red-600 text-sm bg-red-50 p-2 rounded">
                                                        {error}
                                                    </div>
                                                )}

                                                <div className="flex justify-end gap-3 pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsAdding(false)}
                                                        className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                                    >
                                                        {t('common.cancel') || 'Cancel'}
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        disabled={addSDS.isPending}
                                                        className="px-3 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50"
                                                    >
                                                        {addSDS.isPending ? 'Saving...' : (t('common.save') || 'Save Link')}
                                                    </button>
                                                </div>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="bg-gray-50 px-6 py-4 flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                    >
                        {t('common.close') || 'Close'}
                    </button>
                </div>
            </div>
        </div>
    );
};
