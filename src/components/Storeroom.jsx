import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import { useLocationStateQuery, LOCATION_STATE_KEYS } from '../hooks/queries/useLocationStateQuery';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, Thermometer, Box, ShieldCheck, ShieldAlert, Clock, TrendingDown } from 'lucide-react';
import { BorderBeam } from './ui/BorderBeam';
import { supabase } from '../lib/supabase';
import { subscribeToLotsSummary } from '../lib/realtime/subscribeToLotsSummary';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from './3d/ErrorBoundary';
// Fully lazy load 3D components to isolate failures
const StoreroomScene = React.lazy(() => import('./3d/StoreroomScene').then(module => ({ default: module.StoreroomScene })));

export const Storeroom = () => {
    const { locations } = useInventory();
    const { data: locationStates = [] } = useLocationStateQuery();
    const [searchParams] = useSearchParams();
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    const locationStateById = React.useMemo(() => {
        return new Map(locationStates.map((state) => [state.locationId, state]));
    }, [locationStates]);

    const getLocationIcon = (type) => {
        switch (type.toLowerCase()) {
            case 'fridge': return Thermometer;
            case 'safety cabinet': return Archive; // Using Archive for cabinet
            case 'cupboard': return Box;
            default: return Archive;
        }
    };

    // Persist view mode preference
    const [viewMode, setViewMode] = React.useState(() => {
        return localStorage.getItem('storeroomViewMode') || 'grid';
    });

    const forcedView = searchParams.get('view');

    React.useEffect(() => {
        if (forcedView === '3d' && viewMode !== '3d') {
            setViewMode('3d');
        }
    }, [forcedView, viewMode]);

    React.useEffect(() => {
        localStorage.setItem('storeroomViewMode', viewMode);
    }, [viewMode]);
    const [isEditMode, setIsEditMode] = React.useState(false);
    const { hasAnyRole } = useAuth();

    React.useEffect(() => {
        const unsubscribe = subscribeToLotsSummary(() => {
            queryClient.invalidateQueries({ queryKey: LOCATION_STATE_KEYS.all });
        });

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [queryClient]);

    // ... (existing helper functions)

    const handleLayoutUpdate = async (id, newData) => {
        const { error } = await supabase
            .from('locations')
            .update(newData)
            .eq('id', id);

        if (error) {
            console.error('Failed to update layout:', error);
        } else {
            // Optimistic update or refetch would be nice, but realtime subscription in context handles it?
            // InventoryContext subscription listens to 'inventory' table, not 'locations'.
            // We might need to manually invalidate queries or trust a reload for now if realtime isn't set up for locations.
        }
    };

    const isAdmin = hasAnyRole(['master_admin', 'admin', 'lab_tech']);

    return (
        <div className="animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-h1">{t('storeroom.title')}</h1>
                    <p className="text-sub">{t('storeroom.subtitle')}</p>
                </div>

                <div className="flex items-center gap-3 bg-white p-1 rounded-lg border border-gray-200 shadow-sm">
                    <button
                        onClick={() => setViewMode('grid')}
                        className={`btn btn-sm ${viewMode === 'grid' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <Box size={18} /> Grid
                    </button>
                    <button
                        onClick={() => setViewMode('3d')}
                        className={`btn btn-sm ${viewMode === '3d' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <Box size={18} className="rotate-45" /> 3D View
                    </button>

                    {viewMode === '3d' && isAdmin && (
                        <>
                            <div className="w-px h-6 bg-gray-200 mx-1"></div>
                            <button
                                onClick={() => setIsEditMode(!isEditMode)}
                                className={`btn btn-sm ${isEditMode ? 'bg-amber-50 text-amber-600 border-amber-200' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                {isEditMode ? 'Save Layout' : 'Edit Layout'}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {viewMode === '3d' ? (
                <div className="h-[600px] bg-gray-50 rounded-xl border border-gray-200">
                    <ErrorBoundary>
                        <React.Suspense fallback={
                            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                                <span>Loading 3D Engine...</span>
                            </div>
                        }>
                            <StoreroomScene isEditMode={isEditMode} onLayoutUpdate={handleLayoutUpdate} />
                        </React.Suspense>
                    </ErrorBoundary>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {locations.map((location, idx) => {
                        const state = locationStateById.get(location.id);
                        const lotCount = state?.lotCount ?? 0;
                        const itemCount = state?.itemCount ?? 0;
                        const totalStock = state?.totalQuantity ?? 0;
                        const hazardGroups = state?.hazardGroups ?? [];
                        const conflicts = state?.conflicts ?? [];
                        const hasConflicts = conflicts.length > 0;
                        const expiredCount = state?.expiredLotCount ?? 0;
                        const expiringCount = state?.expiringLotCount ?? 0;
                        const lowStockCount = state?.lowStockItemCount ?? 0;
                        const Icon = getLocationIcon(location.type);

                        return (
                            <Link
                                key={location.id}
                                to={`/storeroom/${location.id}`}
                                className="card m-0 hover:border-indigo-500 hover:shadow-md transition-all group p-8 flex flex-col items-center text-center h-full justify-center gap-4 text-decoration-none relative overflow-hidden"
                            >
                                <BorderBeam size={200} duration={10 + idx * 2} delay={idx * 2} colorFrom={hasConflicts ? "#ef4444" : "#818cf8"} colorTo={hasConflicts ? "#f87171" : "#c084fc"} />

                                <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
                                    {hasConflicts ? (
                                        <div className="text-red-600 bg-red-50 p-2 rounded-full border border-red-100 animate-pulse shadow-sm" title={t('storeroom.safety_issue_detected', { count: conflicts.length })}>
                                            <ShieldAlert size={18} />
                                        </div>
                                    ) : (
                                        <div className="text-emerald-500 bg-emerald-50 p-2 rounded-full border border-emerald-100 opacity-50 group-hover:opacity-100 transition-opacity" title={t('storeroom.safety_passed')}>
                                            <ShieldCheck size={18} />
                                        </div>
                                    )}

                                    {expiredCount > 0 && (
                                        <span className="badge badge-danger flex items-center gap-1">
                                            <Clock size={12} />
                                            {t('storeroom.expired_badge', { count: expiredCount })}
                                        </span>
                                    )}

                                    {expiringCount > 0 && (
                                        <span className="badge badge-warning flex items-center gap-1">
                                            <Clock size={12} />
                                            {t('storeroom.expiring_badge', { count: expiringCount })}
                                        </span>
                                    )}

                                    {lowStockCount > 0 && (
                                        <span className="badge badge-warning flex items-center gap-1">
                                            <TrendingDown size={12} />
                                            {t('storeroom.low_stock_badge', { count: lowStockCount })}
                                        </span>
                                    )}
                                </div>

                                <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors mb-2 z-10">
                                    <Icon size={32} />
                                </div>

                                <div className="z-10">
                                    <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                                        {location.name}
                                    </h3>
                                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
                                        {t(`category.${location.type.toLowerCase()}`)}
                                    </p>
                                    <p className="text-xs text-gray-400 mt-2">
                                        {t('storeroom.contents_summary', { items: itemCount, lots: lotCount })}
                                    </p>
                                </div>

                                <div className="flex gap-4 mt-2 z-10">
                                    <div className="text-center">
                                        <div className="text-lg font-bold text-gray-700">{lotCount}</div>
                                        <div className="text-xs text-gray-400">{t('storeroom.lots')}</div>
                                    </div>
                                    <div className="w-px bg-gray-200"></div>
                                    <div className="text-center">
                                        <div className="text-lg font-bold text-gray-700">{Math.round(totalStock)}</div>
                                        <div className="text-xs text-gray-400">{t('storeroom.total_qty')}</div>
                                    </div>
                                </div>

                                {hazardGroups.length > 0 && (
                                    <div className="flex flex-wrap justify-center gap-1 mt-1 z-10">
                                        {hazardGroups.slice(0, 3).map(tag => (
                                            <span key={tag} className="badge badge-neutral text-[10px] uppercase">
                                                {tag}
                                            </span>
                                        ))}
                                        {hazardGroups.length > 3 && (
                                            <span className="badge badge-neutral text-[10px] uppercase">
                                                +{hazardGroups.length - 3}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </Link>
                        )
                    })}
                </div>
            )}
        </div>
    );
};
