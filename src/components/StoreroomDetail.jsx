import React, { useState, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Search, ShieldAlert, Clock, TrendingDown, Pin } from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { differenceInDays, format, isBefore, parseISO, startOfDay } from 'date-fns';
import { useInventory } from '../context/InventoryContext';
import { useWaste } from '../context/WasteContext';
import { useContainersByLocationPagedQuery, useContainersByLocationQuery } from '../hooks/queries/useContainersQuery';
import { useLocationStateQuery, LOCATION_STATE_KEYS } from '../hooks/queries/useLocationStateQuery';
import { BorderBeam } from './ui/BorderBeam';
import { formatQuantity } from '../utils/formatQuantity';
import { subscribeToLocation } from '../lib/realtime/subscribeToLocation';
import { QuickActionsButton } from './QuickActionsButton';
import { useQuickAccess } from '../context/QuickAccessContext';
import { ActionBar } from './ui/ActionBar';
import { ConsumeLotDrawer } from './ConsumeLotDrawer';
import { MoveLotDrawer } from './MoveLotDrawer';
import { WasteEntryDrawer } from './WasteEntryDrawer';
import { AdjustQuantityDrawer } from './AdjustQuantityDrawer';
import { LotActionOverlay } from './LotActionOverlay';

const isMatch = (value, term) => {
    if (!value || !term) return false;
    return String(value).toLowerCase().includes(term);
};

const buildConflictKey = (conflict) => {
    if (!conflict) return '';
    return [conflict.source, conflict.conflict].sort().join('-');
};

export const StoreroomDetail = ({ variant = 'page', onClose }) => {
    const { locationId } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { locations, consumeLot, moveLot, adjustLotQuantity } = useInventory();
    const { bins, addWasteFromLot, suggestBin, suggestWasteDestinations, evaluateWasteEntryCompatibility } = useWaste();
    const queryClient = useQueryClient();
    const { t } = useTranslation();
    const { addRecent, togglePinned, isPinned } = useQuickAccess();
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const [moveLotDialog, setMoveLotDialog] = useState(null);
    const [isMovingLot, setIsMovingLot] = useState(false);
    const [consumeLotDialog, setConsumeLotDialog] = useState(null);
    const [isConsumingLot, setIsConsumingLot] = useState(false);
    const [adjustLotDialog, setAdjustLotDialog] = useState(null);
    const [isAdjustingLot, setIsAdjustingLot] = useState(false);
    const [wasteEntryDialog, setWasteEntryDialog] = useState(null);
    const [isWasteEntrySubmitting, setIsWasteEntrySubmitting] = useState(false);
    const [lotPickerAction, setLotPickerAction] = useState(null);
    const [actionOverlayLot, setActionOverlayLot] = useState(null);
    const pageSize = 25;
    const targetItemId = searchParams.get('itemId');

    const handleClose = React.useCallback(() => {
        if (variant === 'drawer' && onClose) {
            onClose();
            return;
        }
        navigate('/storeroom');
    }, [navigate, onClose, variant]);

    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            if (e.key === 'Backspace') {
                handleClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleClose]);

    React.useEffect(() => {
        if (!locationId) return undefined;
        const unsubscribe = subscribeToLocation(locationId, () => {
            queryClient.invalidateQueries({ queryKey: ['lots', 'location', locationId] });
            queryClient.invalidateQueries({ queryKey: ['containers', 'location', locationId] });
            queryClient.invalidateQueries({ queryKey: LOCATION_STATE_KEYS.all });
        });

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [locationId, queryClient]);

    React.useEffect(() => {
        setPage(1);
        setSearchTerm('');
        setActionOverlayLot(null);
    }, [locationId]);

    React.useEffect(() => {
        if (locationId) {
            addRecent('location', locationId);
        }
    }, [locationId, addRecent]);

    React.useEffect(() => {
        setPage(1);
        setActionOverlayLot(null);
    }, [searchTerm]);

    const location = locations.find(l => l.id === locationId);
    const { data: locationStates = [] } = useLocationStateQuery();
    const locationState = locationStates.find(state => state.locationId === locationId);
    const locationPinned = locationId ? isPinned('location', locationId) : false;

    const { data: lotsPage = { data: [], count: 0 } } = useContainersByLocationPagedQuery(locationId, {
        lifecycleStatus: 'active',
        page,
        pageSize
    });

    const { data: allLotsForLocation = [] } = useContainersByLocationQuery(locationId, {
        lifecycleStatus: 'active'
    });

    const lotsData = Array.isArray(lotsPage.data) ? lotsPage.data : [];
    const totalLots = lotsPage.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalLots / pageSize));
    const canPrev = page > 1;
    const canNext = page < totalPages;

    const targetLotIndex = React.useMemo(() => {
        if (!targetItemId || !Array.isArray(allLotsForLocation) || allLotsForLocation.length === 0) return null;
        return allLotsForLocation.findIndex((lot) => String(lot.item?.id) === String(targetItemId));
    }, [allLotsForLocation, targetItemId]);

    const targetPage = targetLotIndex !== null && targetLotIndex >= 0
        ? Math.floor(targetLotIndex / pageSize) + 1
        : null;

    React.useEffect(() => {
        if (targetPage && targetPage !== page) {
            setPage(targetPage);
        }
    }, [page, targetPage]);

    const normalizedSearch = searchTerm.trim().toLowerCase();
    const filteredLots = normalizedSearch
        ? lotsData.filter((lot) => (
            isMatch(lot.item?.name, normalizedSearch)
            || isMatch(lot.containerId, normalizedSearch)
            || isMatch(lot.lot_number, normalizedSearch)
            || isMatch(lot.internal_id, normalizedSearch)
        ))
        : lotsData;

    const consumableLots = React.useMemo(() => {
        return (allLotsForLocation || []).filter((lot) => (
            lot.lifecycle_status === 'active'
            && !lot.deleted_at
            && Number(lot.quantity || 0) > 0
        ));
    }, [allLotsForLocation]);

    const resolveLotByLookup = React.useCallback((lookup) => {
        const needle = String(lookup || '').toLowerCase();
        if (!needle) return null;
        return consumableLots.find((lot) => (
            [lot.id, lot.containerId, lot.internal_id, lot.lot_number].some((value) => String(value || '').toLowerCase() === needle)
        )) || null;
    }, [consumableLots]);

    const openWasteEntryForLot = React.useCallback((targetLot) => {
        const hazardTags = targetLot?.item?.hazardTags
            || targetLot?.item?.hazard_groups
            || [];
        const destination = suggestWasteDestinations?.({ hazardGroups: hazardTags, item: targetLot?.item, lot: targetLot })
            ?.find((entry) => entry.evaluation.ok);
        const suggested = destination?.container || suggestBin(hazardTags);
        setWasteEntryDialog({
            lot: targetLot,
            defaultContainerId: suggested?.id || ''
        });
    }, [suggestBin, suggestWasteDestinations]);

    const openActionForLot = React.useCallback((action, lot) => {
        if (!lot) return;
        if (action === 'consume') {
            setConsumeLotDialog(lot);
            return;
        }
        if (action === 'adjust') {
            setAdjustLotDialog(lot);
            return;
        }
        if (action === 'move') {
            setMoveLotDialog(lot);
            return;
        }
        if (action === 'waste') {
            openWasteEntryForLot(lot);
        }
    }, [openWasteEntryForLot]);

    const handleLotRowClick = React.useCallback((lot) => {
        setActionOverlayLot(lot);
    }, []);

    const handleLotRowKeyDown = React.useCallback((lot, event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        setActionOverlayLot(lot);
    }, []);

    const targetRowRef = useRef(null);

    React.useEffect(() => {
        if (!targetItemId || !targetRowRef.current) return;
        targetRowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, [filteredLots.length, page, searchTerm, targetItemId]);

    React.useEffect(() => {
        const action = searchParams.get('action');
        if (!['consume', 'move', 'waste', 'adjust'].includes(action)) return;

        const clearActionParams = () => {
            const next = new URLSearchParams(searchParams);
            next.delete('action');
            next.delete('lotId');
            next.delete('containerId');
            setSearchParams(next, { replace: true });
        };

        if (!consumableLots.length) {
            clearActionParams();
            return;
        }

        const lotIdParam = searchParams.get('lotId');
        const containerIdParam = searchParams.get('containerId');
        const targetLot = (lotIdParam || containerIdParam) ? resolveLotByLookup(lotIdParam || containerIdParam) : null;

        if (targetLot) {
            openActionForLot(action, targetLot);
            setLotPickerAction(null);
            clearActionParams();
            return;
        }

        if (action === 'consume' && consumableLots.length > 0) {
            openActionForLot(action, consumableLots[0]);
            setLotPickerAction(null);
            clearActionParams();
            return;
        }

        if (consumableLots.length === 1) {
            openActionForLot(action, consumableLots[0]);
            setLotPickerAction(null);
            clearActionParams();
            return;
        }

        setLotPickerAction(action);
        clearActionParams();
    }, [consumableLots, openActionForLot, resolveLotByLookup, searchParams, setSearchParams]);

    const handleMoveConfirm = async ({ targetLocationId, reason, acknowledged, trainingAcknowledged, safetyResult }) => {
        if (!moveLotDialog) return;
        setIsMovingLot(true);
        try {
            await moveLot({
                lotId: moveLotDialog.id,
                targetLocationId,
                reason,
                safetyResult,
                acknowledged,
                trainingAcknowledged
            });
        } catch (err) {
            console.error(err);
        } finally {
            setIsMovingLot(false);
            setMoveLotDialog(null);
        }
    };

    const handleConsumeConfirm = async ({ quantity, reasonCode, sessionLabel, notes, markEmpty }) => {
        if (!consumeLotDialog) return;
        setIsConsumingLot(true);
        try {
            await consumeLot({
                lotId: consumeLotDialog.id,
                quantity,
                reasonCode,
                sessionLabel,
                notes,
                markEmpty
            });
        } catch (err) {
            console.error(err);
        } finally {
            setIsConsumingLot(false);
            setConsumeLotDialog(null);
        }
    };

    const handleAdjustConfirm = async ({ observedQuantity, reasonCode, notes, investigationRequired }) => {
        if (!adjustLotDialog) return;
        setIsAdjustingLot(true);
        try {
            await adjustLotQuantity({
                lotId: adjustLotDialog.id,
                observedQuantity,
                reasonCode,
                notes,
                investigationRequired
            });
        } catch (err) {
            console.error(err);
        } finally {
            setIsAdjustingLot(false);
            setAdjustLotDialog(null);
        }
    };

    const handleWasteEntryConfirm = async ({ containerId, itemName, hazardGroups, quantity, unit, notes, acknowledged }) => {
        if (!wasteEntryDialog?.lot) return;
        setIsWasteEntrySubmitting(true);
        try {
            await addWasteFromLot({
                containerId,
                lotId: wasteEntryDialog.lot.id,
                itemName: wasteEntryDialog.lot.item?.name || itemName,
                hazardGroups: hazardGroups?.length
                    ? hazardGroups
                    : (wasteEntryDialog.lot.item?.hazardTags || wasteEntryDialog.lot.item?.hazard_groups || []),
                quantity,
                unit: unit || wasteEntryDialog.lot.unit || wasteEntryDialog.lot.item?.unit,
                notes,
                acknowledged
            });
        } catch (err) {
            console.error(err);
        } finally {
            setIsWasteEntrySubmitting(false);
            setWasteEntryDialog(null);
        }
    };


    const conflicts = locationState?.conflicts ?? [];
    const conflictCodes = new Set(conflicts.flatMap((conflict) => [conflict.source, conflict.conflict]));
    const hasConflicts = conflicts.length > 0;
    const itemCount = locationState?.itemCount ?? 0;
    const lotCount = locationState?.lotCount ?? 0;
    const expiredCount = locationState?.expiredLotCount ?? 0;
    const expiringCount = locationState?.expiringLotCount ?? 0;
    const lowStockCount = locationState?.lowStockItemCount ?? 0;
    const hazardGroups = locationState?.hazardGroups ?? [];
    const locationBins = bins.filter((bin) => bin.location_id === locationId);
    const today = startOfDay(new Date());

    if (!location) return <div>Location not found</div>;

    return (
        <div className="animate-fade-in">
            <div className="flex flex-row items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        onClick={handleClose}
                        className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors"
                        title="Go Back"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-h1">{location.name}</h1>
                        <p className="text-sub">{t(`category.${location.type.toLowerCase()}`)} • {t('storeroom.items_stored', { count: itemCount })}</p>
                        <div className="flex flex-wrap gap-2 mt-3">
                            <span className="badge badge-neutral">{t('storeroom.lot_count', { count: lotCount })}</span>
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
                        {hazardGroups.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-2">
                                {hazardGroups.map(tag => (
                                    <span key={tag} className="badge badge-neutral text-[10px] uppercase">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {variant !== 'drawer' && (
                        <div className="hidden md:flex items-center gap-2 text-sm text-gray-400 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                            <span className="text-xs font-medium">To Go Back</span>
                            <kbd className="font-mono text-[10px] bg-white border border-gray-200 rounded px-1.5 py-0.5 shadow-sm text-gray-500 font-bold">Backspace ⌫</kbd>
                        </div>
                    )}
                </div>
            </div>

            <ActionBar
                variant="header"
                className="mb-6"
                primaryAction={(
                    <QuickActionsButton
                        context={{ type: 'location', locationId }}
                        variant="button"
                        label={t('command_palette.quick_actions', { defaultValue: 'Quick actions' })}
                    />
                )}
                secondaryActions={[
                    <button
                        key="pin"
                        type="button"
                        className={clsx(
                            'p-2 rounded-full border transition-colors',
                            locationPinned
                                ? 'border-indigo-200 bg-indigo-50 text-indigo-600'
                                : 'border-gray-200 text-gray-400 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50'
                        )}
                        onClick={() => togglePinned('location', locationId)}
                        aria-label={locationPinned ? t('command_palette.unpin', { defaultValue: 'Unpin' }) : t('command_palette.pin', { defaultValue: 'Pin' })}
                        title={locationPinned ? t('command_palette.unpin', { defaultValue: 'Unpin' }) : t('command_palette.pin', { defaultValue: 'Pin' })}
                    >
                        <Pin size={16} />
                    </button>
                ]}
            />

            {hasConflicts && (
                <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-start gap-4 animate-in slide-in-from-top-2 shadow-sm">
                    <div className="p-2 bg-red-100 rounded-full text-red-600 flex-shrink-0">
                        <ShieldAlert size={24} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-red-800">{t('storeroom.conflict_alert.title')}</h3>
                        <p className="text-red-700 mt-1 text-sm leading-relaxed">
                            {t('storeroom.conflict_alert.message')}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {conflicts.map((conflict, idx) => (
                                <span key={`${buildConflictKey(conflict)}-${idx}`} className="badge badge-danger">
                                    {t(`ghs.${conflict.source}.name`, conflict.source)}
                                    {' '}{t('storeroom.conflict_vs')}{' '}
                                    {t(`ghs.${conflict.conflict}.name`, conflict.conflict)}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <div className={clsx("card mb-6 relative", hasConflicts ? "border-red-200" : "border-zinc-200/50")}>
                <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
                    <BorderBeam size={400} duration={15} delay={5} colorFrom={hasConflicts ? "#ef4444" : "#6366f1"} colorTo={hasConflicts ? "#f87171" : "#a855f7"} />
                </div>

                <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between z-10 relative">
                    <div className="text-sm font-bold text-gray-500 uppercase tracking-widest">
                        Active containers
                    </div>
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search items, containers, or supplier lots"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="input !pl-10 w-64 bg-white"
                        />
                    </div>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[35%]">{t('storeroom.lots_table.item')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Container</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.lots_table.qty')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.lots_table.expiry')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Fill</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.lots_table.status')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredLots.map((lot) => {
                                const expiryDate = lot.expiry_at ? startOfDay(parseISO(lot.expiry_at)) : null;
                                const isExpired = expiryDate ? isBefore(expiryDate, today) : false;
                                const daysToExpiry = expiryDate ? differenceInDays(expiryDate, today) : null;
                                const isExpiringSoon = expiryDate ? !isExpired && daysToExpiry <= 30 : false;
                                const isConflicting = lot.item?.ghs?.some(code => conflictCodes.has(code));
                                const lotLabel = lot.internal_id || lot.lot_number || lot.id;
                                const isTargetItem = targetItemId && String(lot.item?.id) === String(targetItemId);
                                const rowTone = isTargetItem
                                    ? 'bg-indigo-50/70 ring-1 ring-indigo-200 border-l-4 border-indigo-400'
                                    : isConflicting
                                        ? 'bg-red-50/40 hover:bg-red-50/70'
                                        : 'hover:bg-gray-50/80';

                                return (
                                    <tr
                                        key={lot.id}
                                        ref={isTargetItem ? targetRowRef : null}
                                        className={clsx("group transition-colors cursor-pointer", rowTone)}
                                        onClick={(event) => handleLotRowClick(lot, event)}
                                        onKeyDown={(event) => handleLotRowKeyDown(lot, event)}
                                        role="button"
                                        tabIndex={0}
                                    >
                                        <td className="p-4 pl-6">
                                            <div className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors">
                                                {lot.item?.name || t('storeroom.unknown_item')}
                                            </div>
                                            <div className="text-xs text-gray-400 mt-1">
                                                {t('storeroom.item_id_label', { id: lot.item?.id || '-' })}
                                            </div>
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm font-mono">
                                            <div>{lotLabel}</div>
                                            <div className="text-xs text-gray-400 mt-1">Supplier lot: {lot.lot_number || 'N/A'}</div>
                                        </td>
                                        <td className="p-4 font-mono text-gray-700 font-medium text-base">
                                            {formatQuantity(lot.quantity, lot.unit || lot.item?.unit)} <span className="text-gray-400 text-xs ml-1">{lot.unit || lot.item?.unit || ''}</span>
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            {expiryDate ? (
                                                <span className={clsx(
                                                    "badge",
                                                    isExpired ? "badge-danger" : isExpiringSoon ? "badge-warning" : "badge-neutral"
                                                )}>
                                                    {format(expiryDate, 'MMM d, yyyy')}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm capitalize">
                                            {String(lot.fillState || 'unknown').replace('_', ' ')}
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            <span className="badge badge-neutral capitalize">{lot.lifecycle_status || 'active'}</span>
                                        </td>
                                    </tr>
                                );
                            })}

                            {filteredLots.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-16 text-center text-gray-400">
                                        {searchTerm ? 'No matching containers' : 'No active containers in this location'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="px-6 py-4 border-t border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="text-xs text-gray-500">
                        {t('storeroom.lots_pagination', {
                            from: totalLots === 0 ? 0 : ((page - 1) * pageSize) + 1,
                            to: Math.min(page * pageSize, totalLots),
                            total: totalLots
                        })}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                            disabled={!canPrev}
                        >
                            {t('common.previous')}
                        </button>
                        <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                            disabled={!canNext}
                        >
                            {t('common.next')}
                        </button>
                    </div>
                </div>
            </div>

            <div className="card relative">
                <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between">
                    <div className="text-sm font-bold text-gray-500 uppercase tracking-widest">
                        {t('storeroom.waste_containers_title')}
                    </div>
                    <span className="badge badge-neutral">{locationBins.length}</span>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.container')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.stream')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.status')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.fill')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.accumulation')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('storeroom.waste_table.contents')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {locationBins.map((bin) => {
                                const capacity = Number(bin.capacity || 0);
                                const currentLevel = Number(bin.currentLevel || 0);
                                const fillPercent = capacity > 0 ? Math.min(100, Math.round((currentLevel / capacity) * 100)) : 0;
                                const fillTone = fillPercent > 90 ? 'bg-red-500' : fillPercent > 70 ? 'bg-amber-500' : 'bg-emerald-500';

                                return (
                                    <tr key={bin.id} className="hover:bg-gray-50/80">
                                        <td className="p-4 pl-6">
                                            <div className="font-semibold text-gray-900">{bin.label}</div>
                                            <div className="text-xs text-gray-400 mt-1">{bin.container_type || '-'}</div>
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">{bin.waste_stream || '-'}</td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            <span className="badge badge-neutral capitalize">{bin.status}</span>
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            <div className="flex items-center gap-2">
                                                <div className="w-24 h-2 rounded-full bg-gray-100 overflow-hidden">
                                                    <div className={clsx('h-full', fillTone)} style={{ width: `${fillPercent}%` }}></div>
                                                </div>
                                                <span className="text-xs text-gray-500">{fillPercent}%</span>
                                            </div>
                                            <div className="text-xs text-gray-400 mt-1">{Math.round(currentLevel)} mL</div>
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            {bin.accumulationStartDate ? format(parseISO(bin.accumulationStartDate), 'MMM d, yyyy') : '-'}
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            {bin.contents?.length || 0}
                                        </td>
                                    </tr>
                                );
                            })}

                            {locationBins.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-16 text-center text-gray-400">
                                        {t('storeroom.no_waste_containers')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {lotPickerAction && (
                <div className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-2xl bg-white rounded-xl border border-gray-200 shadow-xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-semibold text-gray-900">
                                    {lotPickerAction === 'move' && 'Select container to move'}
                                    {lotPickerAction === 'consume' && 'Select container to use'}
                                    {lotPickerAction === 'adjust' && 'Select container to adjust'}
                                    {lotPickerAction === 'waste' && 'Select container for waste'}
                                </h3>
                                <p className="text-sm text-gray-500 mt-1">Choose the physical container to continue.</p>
                            </div>
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setLotPickerAction(null)}
                            >
                                Close
                            </button>
                        </div>
                        <div className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">
                            {consumableLots.map((lot) => {
                                const lotLabel = lot.internal_id || lot.lot_number || lot.id;
                                return (
                                    <button
                                        key={lot.id}
                                        type="button"
                                        className="w-full px-5 py-3 text-left hover:bg-gray-50 transition-colors flex items-center justify-between gap-4"
                                        onClick={() => {
                                            openActionForLot(lotPickerAction, lot);
                                            setLotPickerAction(null);
                                        }}
                                    >
                                        <div>
                                            <div className="text-sm font-semibold text-gray-900">{lot.item?.name || t('storeroom.unknown_item')}</div>
                                            <div className="text-xs text-gray-500 mt-1 font-mono">{lotLabel}</div>
                                        </div>
                                        <div className="text-sm font-semibold text-gray-700">
                                            {formatQuantity(lot.quantity, lot.unit || lot.item?.unit)} {lot.unit || lot.item?.unit || ''}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <LotActionOverlay
                isOpen={!!actionOverlayLot}
                lot={actionOverlayLot}
                onClose={() => setActionOverlayLot(null)}
                onConsume={(selectedLot) => {
                    setConsumeLotDialog(selectedLot);
                    setActionOverlayLot(null);
                }}
                onMove={(selectedLot) => {
                    setMoveLotDialog(selectedLot);
                    setActionOverlayLot(null);
                }}
                onAdjust={(selectedLot) => {
                    setAdjustLotDialog(selectedLot);
                    setActionOverlayLot(null);
                }}
                onWaste={(selectedLot) => {
                    openWasteEntryForLot(selectedLot);
                    setActionOverlayLot(null);
                }}
                onPrint={(selectedLot) => {
                    const targetItemId = selectedLot?.item?.id || selectedLot?.item_id;
                    if (!targetItemId) return;
                    const params = new URLSearchParams();
                    params.set('action', 'printLabel');
                    params.set('lotId', selectedLot.id);
                    if (selectedLot.containerId) params.set('containerId', selectedLot.containerId);
                    navigate(`/inventory/${targetItemId}?${params.toString()}`);
                }}
                onView={(selectedLot) => {
                    const targetItemId = selectedLot?.item?.id || selectedLot?.item_id;
                    if (!targetItemId) return;
                    navigate(`/inventory/${targetItemId}`);
                }}
            />

            <ConsumeLotDrawer
                isOpen={!!consumeLotDialog}
                lot={consumeLotDialog}
                item={consumeLotDialog?.item || null}
                lotOptions={consumableLots}
                selectedLotId={consumeLotDialog?.id || null}
                onSelectLot={(lotId) => {
                    const nextLot = consumableLots.find((entry) => String(entry.id) === String(lotId));
                    if (nextLot) setConsumeLotDialog(nextLot);
                }}
                onCancel={() => setConsumeLotDialog(null)}
                onConfirm={handleConsumeConfirm}
                isSubmitting={isConsumingLot}
            />

            <MoveLotDrawer
                isOpen={!!moveLotDialog}
                lot={moveLotDialog}
                item={moveLotDialog?.item || null}
                locations={locations}
                onCancel={() => setMoveLotDialog(null)}
                onConfirm={handleMoveConfirm}
                isSubmitting={isMovingLot}
                t={t}
            />

            <AdjustQuantityDrawer
                isOpen={!!adjustLotDialog}
                lot={adjustLotDialog}
                item={adjustLotDialog?.item || null}
                onCancel={() => setAdjustLotDialog(null)}
                onConfirm={handleAdjustConfirm}
                isSubmitting={isAdjustingLot}
            />

            <WasteEntryDrawer
                isOpen={!!wasteEntryDialog}
                containers={bins}
                lot={wasteEntryDialog?.lot || null}
                item={wasteEntryDialog?.lot?.item || null}
                defaultContainerId={wasteEntryDialog?.defaultContainerId || ''}
                onCancel={() => setWasteEntryDialog(null)}
                onConfirm={handleWasteEntryConfirm}
                evaluateContainerCompatibility={evaluateWasteEntryCompatibility}
                isSubmitting={isWasteEntrySubmitting}
            />
        </div>
    );
};
