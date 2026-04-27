import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const QuickAccessContext = createContext();

const STORAGE_KEY = 'ambar.quickAccess.v1';
const RECENT_LIMIT = 6;

const defaultState = {
    pinnedItems: [],
    pinnedLocations: [],
    recentItems: [],
    recentLocations: []
};

const readStorage = () => {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState;
        const parsed = JSON.parse(raw);
        return {
            pinnedItems: Array.isArray(parsed.pinnedItems) ? parsed.pinnedItems : [],
            pinnedLocations: Array.isArray(parsed.pinnedLocations) ? parsed.pinnedLocations : [],
            recentItems: Array.isArray(parsed.recentItems) ? parsed.recentItems : [],
            recentLocations: Array.isArray(parsed.recentLocations) ? parsed.recentLocations : []
        };
    } catch (error) {
        return defaultState;
    }
};

const writeStorage = (nextState) => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (error) {
    }
};

const withRecent = (list, id) => {
    if (!id) return list;
    const next = [id, ...list.filter((entry) => entry !== id)];
    return next.slice(0, RECENT_LIMIT);
};

const withToggle = (list, id) => {
    if (!id) return list;
    return list.includes(id)
        ? list.filter((entry) => entry !== id)
        : [id, ...list];
};

export const QuickAccessProvider = ({ children }) => {
    const [state, setState] = useState(() => readStorage());

    const updateState = useCallback((updater) => {
        setState((prev) => {
            const next = updater(prev);
            writeStorage(next);
            return next;
        });
    }, []);

    const addRecent = useCallback((type, id) => {
        updateState((prev) => {
            if (type === 'item') {
                return { ...prev, recentItems: withRecent(prev.recentItems, id) };
            }
            if (type === 'location') {
                return { ...prev, recentLocations: withRecent(prev.recentLocations, id) };
            }
            return prev;
        });
    }, [updateState]);

    const togglePinned = useCallback((type, id) => {
        updateState((prev) => {
            if (type === 'item') {
                return { ...prev, pinnedItems: withToggle(prev.pinnedItems, id) };
            }
            if (type === 'location') {
                return { ...prev, pinnedLocations: withToggle(prev.pinnedLocations, id) };
            }
            return prev;
        });
    }, [updateState]);

    const isPinned = useCallback((type, id) => {
        if (type === 'item') return state.pinnedItems.includes(id);
        if (type === 'location') return state.pinnedLocations.includes(id);
        return false;
    }, [state.pinnedItems, state.pinnedLocations]);

    const value = useMemo(() => ({
        pinnedItems: state.pinnedItems,
        pinnedLocations: state.pinnedLocations,
        recentItems: state.recentItems,
        recentLocations: state.recentLocations,
        addRecent,
        togglePinned,
        isPinned
    }), [state, addRecent, togglePinned, isPinned]);

    return (
        <QuickAccessContext.Provider value={value}>
            {children}
        </QuickAccessContext.Provider>
    );
};

export const useQuickAccess = () => {
    const context = useContext(QuickAccessContext);
    if (!context) {
        throw new Error('useQuickAccess must be used within a QuickAccessProvider');
    }
    return context;
};
