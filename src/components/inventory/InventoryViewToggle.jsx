import React from 'react';
import clsx from 'clsx';
import { LayoutGrid, Columns } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useInventoryView } from '../../context/InventoryViewContext';

export const InventoryViewToggle = ({ className = '' }) => {
    const { t } = useTranslation();
    const { viewMode, setViewMode } = useInventoryView();

    return (
        <div className={clsx('flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-1 shadow-sm', className)}>
            <button
                type="button"
                onClick={() => setViewMode('workbench')}
                className={clsx(
                    'flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors',
                    viewMode === 'workbench'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                )}
            >
                <Columns size={14} />
                {t('inventory.workbench_mode', { defaultValue: 'Workbench' })}
            </button>
            <button
                type="button"
                onClick={() => setViewMode('classic')}
                className={clsx(
                    'flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors',
                    viewMode === 'classic'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                )}
            >
                <LayoutGrid size={14} />
                {t('inventory.list_mode', { defaultValue: 'List' })}
            </button>
        </div>
    );
};
