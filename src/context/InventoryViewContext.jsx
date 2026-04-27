import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useLocation } from 'react-router-dom';

const InventoryViewContext = createContext();

const DEFAULT_VIEW = 'workbench';

const getStorageKey = (userId) => `ambar.inventory.view.${userId || 'guest'}`;

export const InventoryViewProvider = ({ children }) => {
    const { user } = useAuth();
    const location = useLocation();
    const storageKey = useMemo(() => getStorageKey(user?.id), [user?.id]);
    const [viewMode, setViewMode] = useState(DEFAULT_VIEW);

    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const modeParam = searchParams.get('mode');

        if (modeParam === 'workbench' || modeParam === 'classic') {
            setViewMode(modeParam);
            try {
                window.localStorage.setItem(storageKey, modeParam);
            } catch (error) {
            }
            return;
        }

        try {
            const stored = window.localStorage.getItem(storageKey);
            if (stored === 'workbench' || stored === 'classic') {
                setViewMode(stored);
            } else {
                setViewMode(DEFAULT_VIEW);
            }
        } catch (error) {
            setViewMode(DEFAULT_VIEW);
        }
    }, [location.search, storageKey]);

    const updateViewMode = useCallback((nextMode) => {
        const mode = nextMode === 'classic' ? 'classic' : 'workbench';
        setViewMode(mode);
        try {
            window.localStorage.setItem(storageKey, mode);
        } catch (error) {
        }
    }, [storageKey]);

    const value = useMemo(() => ({
        viewMode,
        setViewMode: updateViewMode,
        isWorkbench: viewMode === 'workbench'
    }), [viewMode, updateViewMode]);

    return (
        <InventoryViewContext.Provider value={value}>
            {children}
        </InventoryViewContext.Provider>
    );
};

export const useInventoryView = () => {
    const context = useContext(InventoryViewContext);
    if (!context) {
        throw new Error('useInventoryView must be used within an InventoryViewProvider');
    }
    return context;
};
