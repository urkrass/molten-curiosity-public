import React from 'react';
import clsx from 'clsx';

const VARIANT_CLASSES = {
    footer: 'border-t border-gray-100 bg-gray-50/80',
    header: 'border-b border-gray-100 bg-gray-50/80',
    inline: ''
};

export const ActionBar = ({
    primaryAction,
    secondaryActions = [],
    className,
    align = 'between',
    variant = 'footer',
    sticky = false
}) => {
    const hasSecondary = Array.isArray(secondaryActions) && secondaryActions.length > 0;

    if (!primaryAction && !hasSecondary) return null;

    return (
        <div
            className={clsx(
                'px-4 py-3',
                VARIANT_CLASSES[variant] || VARIANT_CLASSES.footer,
                sticky && 'sticky bottom-0',
                className
            )}
        >
            <div
                className={clsx(
                    'flex flex-wrap items-center gap-3',
                    align === 'end' ? 'justify-end' : 'justify-between'
                )}
            >
                <div className="flex flex-wrap items-center gap-2">
                    {secondaryActions}
                </div>
                {primaryAction && <div>{primaryAction}</div>}
            </div>
        </div>
    );
};
