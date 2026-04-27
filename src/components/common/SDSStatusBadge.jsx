import React from 'react';
import { useTranslation } from 'react-i18next';
import { differenceInYears, parseISO } from 'date-fns';

/**
 * Renders a status badge for SDS "Health"
 * 
 * Logic:
 * - Missing: No SDS records
 * - Outdated: Newest SDS > 5 years old
 * - Present: Newest SDS <= 5 years old
 * 
 * @param {Array} sdsList - Array of SDS records
 * @param {boolean} compact - If true, show only icon/dot
 */
export const SDSStatusBadge = ({ sdsList, compact = false }) => {
    const { t } = useTranslation();

    const getStatus = () => {
        if (!sdsList || sdsList.length === 0) return 'missing';

        // Check date of newest SDS
        // Assuming list is ordered by created_at or we trust revision_date
        // Ideally we check all, but "Status" usually reflects the "Best Available".
        // Let's find the *newest* revision_date.

        const newest = sdsList.reduce((latest, current) => {
            if (!current.revision_date) return latest;
            return (!latest || new Date(current.revision_date) > new Date(latest.revision_date))
                ? current
                : latest;
        }, null);

        if (!newest || !newest.revision_date) return 'missing'; // Or 'present' but unknown? Let's say missing metadata.

        const years = differenceInYears(new Date(), parseISO(newest.revision_date));
        return years >= 5 ? 'outdated' : 'present';
    };

    const status = getStatus();

    const config = {
        missing: {
            color: 'bg-red-100 text-red-800',
            dot: 'bg-red-500',
            label: t('sds.missing') || 'Missing', // Fallback until translations added
            icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
            )
        },
        outdated: {
            color: 'bg-yellow-100 text-yellow-800',
            dot: 'bg-yellow-500',
            label: t('sds.outdated') || 'Outdated',
            icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            )
        },
        present: {
            color: 'bg-green-100 text-green-800',
            dot: 'bg-green-500',
            label: t('sds.present') || 'Present',
            icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            )
        }
    };

    const current = config[status];

    if (compact) {
        return (
            <span title={`SDS: ${current.label}`} className={`flex items-center justify-center w-6 h-6 rounded-full ${current.color} bg-opacity-50`}>
                {current.icon}
            </span>
        );
    }

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${current.color}`}>
            <span className={`w-2 h-2 mr-1.5 rounded-full ${current.dot}`}></span>
            {current.label}
        </span>
    );
};
