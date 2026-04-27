import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';
import clsx from 'clsx'; import { useTraining } from '../context/TrainingContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { OnboardingGuide } from './OnboardingGuide';

export const OnboardingChecklist = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { getChecklistsForAssignedRoles, toggleOnboardingItem, getOnboardingStatus } = useTraining();
    const { success, error } = useToast();
    const [savingItemId, setSavingItemId] = useState(null);

    const checklistSections = getChecklistsForAssignedRoles();
    const { progressPercent, completedRequired, totalRequired } = getOnboardingStatus();

    const handleToggle = async (itemId, completed) => {
        try {
            setSavingItemId(itemId);
            await toggleOnboardingItem(itemId, completed);
            success(completed ? t('onboarding.actions.marked_done') : t('onboarding.actions.marked_undone'));
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setSavingItemId(null);
        }
    };

    if (checklistSections.length === 0) {
        return (
            <div className="animate-fade-in">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div className="space-y-2">
                        <h1 className="text-h1">{t('onboarding.title')}</h1>
                        <p className="text-sub text-lg max-w-2xl">{t('onboarding.subtitle')}</p>
                    </div>
                </div>
                <div className="p-8 text-gray-500 card mb-8">
                    {t('onboarding.no_checklist')}
                </div>
                <OnboardingGuide />
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div className="space-y-2">
                    <h1 className="text-h1">{t('onboarding.title')}</h1>
                    <p className="text-sub text-lg max-w-2xl">{t('onboarding.subtitle')}</p>
                </div>
            </div>

            <div className="card p-6 m-0 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="text-sm font-semibold text-gray-900">
                            {checklistSections.length > 1
                                ? t('onboarding.combined_title', { defaultValue: 'Combined onboarding requirements' })
                                : t(checklistSections[0]?.checklist?.titleKey || 'onboarding.default_title')}
                        </div>
                        <div className="text-xs text-gray-500">{t('onboarding.progress', { completed: completedRequired, total: totalRequired })}</div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-40 h-2 rounded-full bg-gray-100 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${progressPercent}%` }}></div>
                        </div>
                        <span className="text-xs font-semibold text-gray-600">{progressPercent}%</span>
                    </div>
                </div>
            </div>

            <div className="space-y-6">
                {checklistSections.map(({ role, checklist, items }) => (
                    <div key={role} className="card p-0 m-0 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/40 flex items-center justify-between">
                            <div>
                                <div className="text-sm font-semibold text-gray-900">{t(checklist.titleKey || 'onboarding.default_title')}</div>
                                <div className="text-xs text-gray-500 uppercase tracking-wide mt-1">
                                    {t(`roles.${role}`, { defaultValue: role.replace(/_/g, ' ') })}
                                </div>
                            </div>
                            <div className="text-xs text-gray-500">
                                {items.filter((item) => item.completed).length}/{items.length}
                            </div>
                        </div>
                        <div className="table-container p-0">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-gray-100 bg-gray-50/30">
                                        <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('onboarding.table.item')}</th>
                                        <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('onboarding.table.status')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {items.map((item) => {
                                        const titleKey = `onboarding.items.${item.itemKey}.title`;
                                        const descriptionKey = item.descriptionKey || `onboarding.items.${item.itemKey}.description`;
                                        return (
                                            <tr key={item.id} className="hover:bg-gray-50/60">
                                                <td className="p-4 pl-6">
                                                    <div className="font-semibold text-gray-900">
                                                        {t(titleKey)}
                                                        {item.required && (
                                                            <span className="ml-2 badge badge-warning">{t('onboarding.required')}</span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-gray-500 mt-1">{t(descriptionKey)}</div>
                                                </td>
                                                <td className="p-4">
                                                    <button
                                                        className={clsx(
                                                            'btn btn-sm',
                                                            item.completed ? 'btn-primary' : 'btn-secondary'
                                                        )}
                                                        onClick={() => handleToggle(item.id, !item.completed)}
                                                        disabled={savingItemId === item.id}
                                                    >
                                                        {item.completed ? (
                                                            <>
                                                                <CheckCircle2 size={14} className="mr-2" /> {t('onboarding.done')}
                                                            </>
                                                        ) : (
                                                            t('onboarding.mark_done')
                                                        )}
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {items.length === 0 && (
                                        <tr>
                                            <td colSpan={2} className="py-12 text-center text-gray-400">
                                                {t('onboarding.empty')}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-8">
                <OnboardingGuide />
            </div>
        </div>
    );
};
