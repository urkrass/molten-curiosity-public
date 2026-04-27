import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CommandPalette } from '../components/CommandPalette';

const CommandPaletteContext = createContext();

export const CommandPaletteProvider = ({ children }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [context, setContext] = useState(null);
    const [initialQuery, setInitialQuery] = useState('');

    const openPalette = useCallback((options = {}) => {
        setContext(options.context || null);
        setInitialQuery(options.initialQuery || '');
        setIsOpen(true);
    }, []);

    const closePalette = useCallback(() => {
        setIsOpen(false);
        setContext(null);
        setInitialQuery('');
    }, []);

    const clearContext = useCallback(() => {
        setContext(null);
    }, []);

    useEffect(() => {
        const handleKeyDown = (event) => {
            const isMeta = event.metaKey || event.ctrlKey;
            if (!isMeta) return;
            if (event.key.toLowerCase() !== 'k') return;
            event.preventDefault();
            openPalette();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [openPalette]);

    const value = useMemo(() => ({
        openPalette,
        closePalette,
        clearContext
    }), [openPalette, closePalette, clearContext]);

    return (
        <CommandPaletteContext.Provider value={value}>
            {children}
            <CommandPalette
                isOpen={isOpen}
                onClose={closePalette}
                onClearContext={clearContext}
                context={context}
                initialQuery={initialQuery}
            />
        </CommandPaletteContext.Provider>
    );
};

export const useCommandPalette = () => {
    const context = useContext(CommandPaletteContext);
    if (!context) {
        throw new Error('useCommandPalette must be used within a CommandPaletteProvider');
    }
    return context;
};
