import React from 'react';
import clsx from 'clsx';
import { MapPin, Beaker, Calendar, FileWarning, FileCheck, FileClock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { format, parseISO, differenceInDays, differenceInYears } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { formatQuantity } from '../../utils/formatQuantity';

const tones = {
    neutral: 'bg-white text-gray-700 border-gray-200',
    muted: 'bg-gray-50 text-gray-400 border-gray-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    info: 'bg-indigo-50 text-indigo-700 border-indigo-200'
};

export const RowChip = ({ tone = 'neutral', icon: Icon, className, children, title }) => (
    <span
        title={title}
        className={clsx(
            'inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold border',
            tones[tone] || tones.neutral,
            className
        )}
    >
        {Icon ? <Icon size={12} className="opacity-80" /> : null}
        {children}
    </span>
);

export const LocationChip = ({ location }) => {
    const label = location || 'Unknown';
    return (
        <span className="text-sm text-gray-700" title={label}>
            {label}
        </span>
    );
};

export const QuantityChip = ({ quantity, unit }) => {
    const value = formatQuantity(quantity, unit);
    return (
        <span className="text-base font-bold text-indigo-800 bg-indigo-100 px-2.5 py-1.5 rounded-md" title={`${value} ${unit || ''}`.trim()}>
            <span className="font-mono">{value}</span>
            {unit && <span className="text-sm ml-1.5 font-semibold opacity-90">{unit}</span>}
        </span>
    );
};

export const ExpiryChip = ({ expiryDate }) => {
    const { t } = useTranslation();

    if (!expiryDate) {
        return (
            <span className="text-sm text-gray-400">
                {t('inventory.expiry.none', { defaultValue: 'No expiry' })}
            </span>
        );
    }

    const parsed = parseISO(expiryDate);
    const daysToExpiry = differenceInDays(parsed, new Date());
    const colorClass = daysToExpiry < 0
        ? 'text-rose-800 font-bold'
        : daysToExpiry <= 30
            ? 'text-amber-800 font-semibold'
            : 'text-gray-800';
    const label = format(parsed, 'MMM d, yyyy');
    const title = daysToExpiry < 0
        ? t('inventory.expiry.expired', { defaultValue: 'Expired' })
        : t('inventory.expiry.label', { defaultValue: 'Expiry' });

    return (
        <span className={`text-base font-semibold ${colorClass}`} title={title}>
            {label}
        </span>
    );
};

export const SdsChip = ({ sdsList = [], className }) => {
    const { t } = useTranslation();

    let status = 'missing';
    if (sdsList && sdsList.length > 0) {
        const newest = sdsList.reduce((latest, current) => {
            if (!current.revision_date) return latest;
            return (!latest || new Date(current.revision_date) > new Date(latest.revision_date))
                ? current
                : latest;
        }, null);
        if (newest?.revision_date) {
            const years = differenceInYears(new Date(), parseISO(newest.revision_date));
            status = years >= 5 ? 'outdated' : 'present';
        }
    }

    const config = {
        missing: {
            tone: 'danger',
            label: '✕',
            title: t('sds.missing', { defaultValue: 'Missing SDS' })
        },
        outdated: {
            tone: 'danger',
            label: '✕',
            title: t('sds.outdated', { defaultValue: 'Outdated SDS' })
        },
        present: {
            tone: 'success',
            label: '✓',
            title: t('sds.present', { defaultValue: 'SDS present' })
        }
    };

    const current = config[status];

    return (
        <span
            title={current.title}
            className={clsx(
                'inline-flex items-center justify-center text-xl font-bold leading-none',
                current.tone === 'success' ? 'text-emerald-600' : 'text-rose-500',
                className
            )}
        >
            {current.label}
        </span>
    );
};

export const ConflictChip = ({ hasConflict, showClear = true, className }) => {
    const { t } = useTranslation();

    if (!hasConflict && !showClear) {
        return null;
    }

    return hasConflict ? (
        <RowChip
            tone="danger"
            title={t('inventory.conflict.present', { defaultValue: 'Conflicts present' })}
            className={className}
        >
            {t('inventory.conflict.label', { defaultValue: 'Conflicts' })}
        </RowChip>
    ) : (
        <RowChip
            tone="success"
            title={t('inventory.conflict.clear', { defaultValue: 'No conflicts' })}
            className={className}
        >
            {t('inventory.conflict.clear_label', { defaultValue: 'Clear' })}
        </RowChip>
    );
};
