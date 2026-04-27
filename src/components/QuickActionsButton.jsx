import React from 'react';
import clsx from 'clsx';
import { Zap } from 'lucide-react';
import { useCommandPalette } from '../context/CommandPaletteContext';

export const QuickActionsButton = ({
    context,
    variant = 'icon',
    className,
    label = 'Quick actions'
}) => {
    const { openPalette } = useCommandPalette();

    const baseClasses = variant === 'button'
        ? 'btn btn-secondary gap-2'
        : 'p-2 rounded-md border border-gray-200 text-gray-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 transition-colors';

    return (
        <button
            type="button"
            className={clsx(baseClasses, className)}
            onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                openPalette({ context });
            }}
            aria-label={label}
            title={label}
        >
            <Zap size={16} />
            {variant === 'button' && <span>{label}</span>}
        </button>
    );
};
