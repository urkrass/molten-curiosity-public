import React from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const SIZE_CLASSES = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    full: 'max-w-4xl'
};

// Smooth animation variants
const backdropVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { duration: 0.3, ease: 'easeOut' }
    },
    exit: {
        opacity: 0,
        transition: { duration: 0.2, ease: 'easeIn' }
    }
};

const drawerVariants = {
    hidden: {
        x: '100%',
        opacity: 0
    },
    visible: {
        x: 0,
        opacity: 1,
        transition: {
            type: 'spring',
            damping: 35,
            stiffness: 300,
            mass: 0.6,
            opacity: { duration: 0.2 }
        }
    },
    exit: {
        x: '100%',
        opacity: 0,
        transition: {
            duration: 0.25,
            ease: 'easeIn'
        }
    }
};

export const DetailDrawer = ({
    isOpen = false,
    onClose,
    title,
    subtitle,
    children,
    actions,
    size = 'lg',
    mode = 'overlay',
    showHeader = true,
    showClose = true,
    className,
    panelClassName,
    contentClassName,
    headerClassName,
    headerActions,
    testId
}) => {
    const panel = (
        <div
            className={clsx(
                'bg-white border border-gray-200 shadow-xl flex flex-col h-full',
                mode === 'overlay' ? 'rounded-none sm:rounded-l-2xl' : 'rounded-xl',
                panelClassName
            )}
        >
            {showHeader && (
                <div className={clsx('px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between', headerClassName)}>
                    <div>
                        {title && <div className="text-sm font-semibold text-gray-900">{title}</div>}
                        {subtitle && <div className="text-xs text-gray-500 mt-0.5">{subtitle}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                        {headerActions}
                        {showClose && onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                                aria-label="Close"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>
                </div>
            )}
            <div className={clsx('flex-1 overflow-y-auto p-6', contentClassName)}>
                {children}
            </div>
            {actions}
        </div>
    );

    if (mode === 'panel') {
        return (
            <div className={clsx('w-full', className)} data-testid={testId}>
                {panel}
            </div>
        );
    }

    // Use portal for overlay mode to escape stacking context
    const overlayContent = (
        <AnimatePresence mode="wait">
            {isOpen && (
                <div
                    className={clsx('fixed inset-0 z-50 flex justify-end', className)}
                    data-testid={testId}
                    role="dialog"
                    aria-modal="true"
                >
                    <motion.div
                        variants={backdropVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="absolute inset-0 bg-black/30"
                        onClick={onClose}
                        aria-label={onClose ? "Close" : undefined}
                        role={onClose ? "button" : undefined}
                        tabIndex={onClose ? 0 : undefined}
                    />
                    <motion.div
                        variants={drawerVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className={clsx('relative h-full w-full', SIZE_CLASSES[size] || SIZE_CLASSES.lg)}
                    >
                        {panel}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );

    return createPortal(overlayContent, document.body);
};
