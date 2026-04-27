import React, { createContext, useContext, useMemo } from 'react';
import { checkCompatibility, COMPATIBILITY_MATRIX } from '../data/compatibilityRules.js';
import { useInventory } from './InventoryContext';
import { supabase } from '../lib/supabase';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const SafetyContext = createContext();

export const useSafety = () => {
    const context = useContext(SafetyContext);
    if (!context) {
        throw new Error('useSafety must be used within a SafetyProvider');
    }
    return context;
};

export const SafetyProvider = ({ children }) => {
    const { items, locations } = useInventory();
    const queryClient = useQueryClient();
    const wasteLogLimit = 500;

    // --- WASTE LOGS (Read from DB) ---
    const { data: wasteLogs = [] } = useQuery({
        queryKey: ['safety_waste_logs', wasteLogLimit],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('waste_logs')
                .select('*')
                .order('log_date', { ascending: false })
                .limit(wasteLogLimit);

            if (error) throw error;
            return data;
        },
        initialData: [],
        staleTime: 1000 * 60
    });

    // --- SDS LOGIC (Directly from Inventory Table) ---

    // Helper to get SDS from the already-fetched items list
    const getSds = (itemId) => {
        const item = items.find(i => i.id === itemId);
        return item?.sds_url || null;
    };

    // Mutation to update SDS
    const updateSdsMutation = useMutation({
        mutationFn: async ({ itemId, url }) => {
            const { error } = await supabase
                .from('inventory')
                .update({ sds_url: url })
                .eq('id', itemId);
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['inventory']);
        }
    });

    const setSds = (itemId, url) => {
        updateSdsMutation.mutate({ itemId, url });
    };

    // --- WASTE LOG LOGIC (Add) ---
    // Note: WasteContext creates logs too. We should align.
    const addWasteLogMutation = useMutation({
        mutationFn: async (log) => {
            const { error } = await supabase
                .from('waste_logs')
                .insert([{
                    waste_stream: log.waste_stream || log.name, // Handle different inputs
                    amount: log.amount,
                    unit: log.unit || 'g',
                    container_id: log.container_id,
                    notes: log.description || log.notes,
                    log_date: new Date().toISOString()
                }]);
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['safety_waste_logs']);
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const addWasteLog = (log) => {
        addWasteLogMutation.mutate(log);
    };

    // --- CHEMICAL COMPATIBILITY LOGIC ---
    const compatibilityAlerts = useMemo(() => {
        const alerts = [];

        // Group items by location
        const locationContents = {};
        locations.forEach(loc => {
            locationContents[loc.id] = {
                name: loc.name,
                // Handle snake_case from DB (location_id) vs camelCase from Mock (preferredStorage)
                items: items.filter(i => (i.location_id || i.preferredStorage) === loc.id),
                hazardTags: new Set()
            };
        });

        // Analyze each location
        Object.values(locationContents).forEach(locData => {
            if (locData.items.length === 0) return;

            // Collect all unique GHS codes present in this location
            const presentGhs = new Set();
            const ghsToItems = {};

            locData.items.forEach(item => {
                const codes = item.ghs || []; // Use GHS codes
                codes.forEach(code => {
                    presentGhs.add(code);
                    if (!ghsToItems[code]) ghsToItems[code] = [];
                    ghsToItems[code].push(item.name);
                });
            });

            // Check using helper or direct matrix
            // Using direct iteration for detailed alerts
            presentGhs.forEach(code => {
                const incompatibleWith = COMPATIBILITY_MATRIX[code];
                if (incompatibleWith) {
                    incompatibleWith.forEach(forbiddenCode => {
                        if (presentGhs.has(forbiddenCode)) {
                            // Avoid duplicate alerts (A vs B, B vs A)
                            const pair = [code, forbiddenCode].sort().join(' + ');
                            const alertId = `${locData.name}-${pair}`;

                            if (!alerts.find(a => a.id === alertId)) {
                                alerts.push({
                                    id: alertId,
                                    location: locData.name,
                                    type: 'Incompatible Storage',
                                    severity: 'High',
                                    message: `Contains mutually incompatible Hazards: ${code} AND ${forbiddenCode}`,
                                    details: `Separate these items immediately.`,
                                    tags: [code, forbiddenCode],
                                    items: [
                                        ...(ghsToItems[code] || []),
                                        ...(ghsToItems[forbiddenCode] || [])
                                    ]
                                });
                            }
                        }
                    });
                }
            });
        });

        return alerts;
    }, [items, locations]);

    const value = {
        compatibilityAlerts,
        wasteLogs,
        addWasteLog,
        getSds,
        setSds,
    };

    return (
        <SafetyContext.Provider value={value}>
            {children}
        </SafetyContext.Provider>
    );
};
