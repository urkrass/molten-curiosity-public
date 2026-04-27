import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { differenceInDays, format, isValid, parseISO } from 'date-fns';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import { useItemQuery, QUERY_KEYS } from '../hooks/queries/useItemsQuery';
import { LOTS_QUERY_KEYS } from '../hooks/queries/useLotsQuery';
import { useContainersByItemQuery } from '../hooks/queries/useContainersQuery';
import { useConsumptionQuery } from '../hooks/queries/useConsumptionQuery';
import { useQueryClient } from '@tanstack/react-query';
import { useWaste } from '../context/WasteContext';
import { ArrowLeft, AlertTriangle, Archive, MapPin, FileText, Trash2, RotateCcw, MoreHorizontal, ArrowRightLeft, Beaker, Printer, Pin, Eye, SlidersHorizontal } from 'lucide-react';
import clsx from 'clsx';
import { GHS_LABELS } from '../data/ghsData';
import { useTranslation } from 'react-i18next';
import { formatQuantity } from '../utils/formatQuantity';
import { ReasonModal } from './ReasonModal';
import { MoveLotDrawer } from './MoveLotDrawer';
import { ConsumeLotDrawer } from './ConsumeLotDrawer';
import { WasteEntryDrawer } from './WasteEntryDrawer';
import { AdjustQuantityDrawer } from './AdjustQuantityDrawer';
import { SDSManager } from './SDSManager';
import { SDSStatusBadge } from './common/SDSStatusBadge';
import { subscribeToItem } from '../lib/realtime/subscribeToItem';
import { useSDS } from '../hooks/queries/useSDSQuery';
import { QuickActionsButton } from './QuickActionsButton';
import { LotLabelModal } from './LotLabelModal';
import { useQuickAccess } from '../context/QuickAccessContext';
import { ActionBar } from './ui/ActionBar';
import { ReceivingDrawer } from './receiving/ReceivingDrawer';
import { LotDetailDrawer } from './LotDetailDrawer';
import { useAuth } from '../context/AuthContext';

export const ItemDetailView = ({ variant = 'page' }) => {
    const { t } = useTranslation();
    const { itemId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const queryClient = useQueryClient();
    const { addRecent, togglePinned, isPinned } = useQuickAccess();
    const { hasAnyRole } = useAuth();

    const {
        getLocationName,
        adjustLotQuantity,
        locations,
        archiveItem,
        restoreArchivedItem,
        disposeItem,
        deleteItem,
        restoreItem,
        archiveLot,
        restoreLotLifecycle,
        disposeLot,
        trashLot,
        restoreLot,
        permanentlyDeleteLot,
        moveLot,
        consumeLot
    } = useInventory();
    const {
        bins = [],
        addWasteFromLot,
        suggestBin,
        suggestWasteDestinations,
        evaluateWasteEntryCompatibility,
        createContainer,
        wasteStreams = [],
        wasteAreas = []
    } = useWaste();
    const canManageStock = hasAnyRole(['master_admin', 'admin', 'lab_tech']);

    const { data: item, isLoading: itemLoading } = useItemQuery(itemId);
    const [lotView, setLotView] = useState('active');
    const [reasonDialog, setReasonDialog] = useState(null);
    const [activeLotMenuId, setActiveLotMenuId] = useState(null);

    const lotFilters = {
        lifecycleStatus: lotView === 'active' ? 'active' : lotView === 'archived' ? 'archived' : lotView === 'disposed' ? 'disposed' : ['active', 'archived', 'disposed'],
        onlyTrashed: lotView === 'trashed'
    };

    const { data: lotsData = [] } = useContainersByItemQuery(itemId, lotFilters);
    const lots = Array.isArray(lotsData) ? lotsData : [];
    const { data: consumptionLogs = [] } = useConsumptionQuery({ itemId, limit: 10 });
    const { data: sdsList } = useSDS(itemId); // Fetch SDS headers for the badge

    const [isReceiving, setIsReceiving] = useState(false);
    const [isManagingSds, setIsManagingSds] = useState(false);
    const [itemMenuOpen, setItemMenuOpen] = useState(false);
    const itemMenuRef = useRef(null);
    const [moveLotDialog, setMoveLotDialog] = useState(null);
    const [isMovingLot, setIsMovingLot] = useState(false);
    const [consumeLotDialog, setConsumeLotDialog] = useState(null);
    const [isConsumingLot, setIsConsumingLot] = useState(false);
    const [adjustLotDialog, setAdjustLotDialog] = useState(null);
    const [isAdjustingLot, setIsAdjustingLot] = useState(false);
    const [wasteEntryDialog, setWasteEntryDialog] = useState(null);
    const [isWasteEntrySubmitting, setIsWasteEntrySubmitting] = useState(false);
    const [wasteEntryError, setWasteEntryError] = useState('');
    const [lotLabelDialog, setLotLabelDialog] = useState(null);
    const [activeLotDetail, setActiveLotDetail] = useState(null);

    const openReasonDialog = (action, payload, defaultReason) => {
        setReasonDialog({ action, payload, defaultReason });
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (itemMenuRef.current && !itemMenuRef.current.contains(event.target)) {
                setItemMenuOpen(false);
            }
        };

        if (itemMenuOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [itemMenuOpen]);

    useEffect(() => {
        if (!itemId) return undefined;
        const unsubscribe = subscribeToItem(itemId, (payload) => {
            queryClient.invalidateQueries({ queryKey: ['lots', 'item', itemId] });
            queryClient.invalidateQueries({ queryKey: ['containers', 'item', itemId] });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.item(itemId) });
            queryClient.invalidateQueries({ queryKey: LOTS_QUERY_KEYS.summary });

            const locationId = payload?.new?.location_id || payload?.old?.location_id;
            if (locationId) {
                queryClient.invalidateQueries({ queryKey: ['lots', 'location', locationId] });
                queryClient.invalidateQueries({ queryKey: ['containers', 'location', locationId] });
            }
        });

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [itemId, queryClient]);

    const handleReasonConfirm = async (payloadValue) => {
        const { action, payload } = reasonDialog;
        const reason = typeof payloadValue === 'string' ? payloadValue : payloadValue?.reason;
        const disposition = typeof payloadValue === 'string' ? payload?.disposition : payloadValue?.disposition;

        try {
            switch (action) {
                case 'item_archive':
                    await archiveItem(item.id, reason);
                    break;
                case 'item_dispose':
                    await disposeItem(item.id, reason);
                    break;
                case 'item_trash':
                    await deleteItem(item.id, reason);
                    break;
                case 'lot_archive':
                    await archiveLot(payload.id, reason);
                    break;
                case 'lot_dispose':
                    await disposeLot(payload.id, disposition, reason);
                    break;
                case 'lot_trash':
                    await trashLot(payload.id, reason);
                    break;
                case 'lot_permanent_delete':
                    await permanentlyDeleteLot(payload.id, reason);
                    break;
                default:
                    break;
            }
        } catch (err) {
            console.error(err);
        } finally {
            setReasonDialog(null);
            setActiveLotMenuId(null);
            setItemMenuOpen(false);
        }
    };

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
            setActiveLotMenuId(null);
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
            setActiveLotMenuId(null);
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
            setActiveLotMenuId(null);
        }
    };

    const handleWasteEntryConfirm = async ({ containerId, itemName, hazardGroups, quantity, unit, notes, trainingAcknowledged }) => {
        if (!wasteEntryDialog?.lot) return;
        setIsWasteEntrySubmitting(true);
        setWasteEntryError('');
        try {
            await addWasteFromLot({
                containerId,
                lotId: wasteEntryDialog.lot.id,
                itemName: item?.name || itemName,
                hazardGroups: hazardGroups?.length
                    ? hazardGroups
                    : (item?.hazardTags || []).map(tag => String(tag).toLowerCase()),
                quantity,
                unit: unit || item?.unit,
                notes,
                acknowledged: trainingAcknowledged
            });
            setWasteEntryDialog(null);
            setActiveLotMenuId(null);
        } catch (err) {
            console.error(err);
            setWasteEntryError(err?.message || 'Waste could not be recorded.');
        } finally {
            setIsWasteEntrySubmitting(false);
        }
    };

    const pickWasteStreamForItem = useCallback(() => {
        const tags = (item?.hazardTags || []).map(tag => String(tag).toLowerCase());
        const byCode = (code) => wasteStreams.find((stream) => stream.code === code);
        if (tags.some(tag => tag.includes('acid') || tag.includes('corrosive'))) return byCode('acid_waste');
        if (tags.some(tag => tag.includes('base'))) return byCode('base_waste');
        if (tags.some(tag => tag.includes('oxidizer'))) return byCode('oxidizer_waste');
        if (tags.some(tag => tag.includes('biohazard'))) return byCode('biohazard');
        if (tags.some(tag => tag.includes('glass') || tag.includes('sharps'))) return byCode('sharps_glass');
        if (tags.some(tag => tag.includes('flammable') || tag.includes('organic'))) return byCode('non_halogenated_organic');
        return wasteStreams[0] || null;
    }, [item?.hazardTags, wasteStreams]);

    const openWasteEntryForLot = useCallback(async (targetLot) => {
        const destination = suggestWasteDestinations?.({ hazardGroups: item?.hazardTags || [] })
            ?.find((entry) => entry.evaluation.ok);
        const suggested = destination?.container || suggestBin(item?.hazardTags || []);
        if (suggested?.id) {
            setWasteEntryError('');
            setWasteEntryDialog({
                lot: targetLot,
                defaultContainerId: suggested.id
            });
            return;
        }

        let createdContainer = null;
        const targetArea = wasteAreas.find((area) => area.areaType === 'local_accumulation' && area.status === 'active')
            || wasteAreas.find((area) => area.status === 'active')
            || null;
        const targetStream = pickWasteStreamForItem();

        if (targetArea && targetStream) {
            try {
                createdContainer = await createContainer({
                    label: `Local waste ${format(new Date(), 'yyyyMMdd-HHmm')}`,
                    containerType: 'carboy',
                    wasteStreamId: targetStream.id,
                    wasteAreaId: targetArea.id,
                    hazardGroups: item?.hazardTags || [],
                    capacity: 5000,
                    responsibleDepartment: 'Science Department',
                    notes: item?.name ? `Created while sending ${item.name} to waste.` : 'Created from stock waste handoff.'
                });
            } catch (err) {
                console.error(err);
            }
        }

        setWasteEntryError('');
        setWasteEntryDialog({
            lot: targetLot,
            defaultContainerId: createdContainer?.id || '',
            createdContainer
        });
    }, [createContainer, item?.hazardTags, item?.name, pickWasteStreamForItem, suggestBin, suggestWasteDestinations, wasteAreas]);

    const openLotDetail = (targetLot) => {
        setActiveLotDetail(targetLot);
        setActiveLotMenuId(null);
    };

    const totalQuantity = Number(item?.quantity || 0);
    const isArchived = item?.status === 'archived';
    const isDisposed = item?.status === 'disposed';
    const isTrashed = Boolean(item?.deleted_at);
    const itemPinned = item ? isPinned('item', item.id) : false;

    const locationId = useMemo(() => {
        if (item?.preferredStorage) return item.preferredStorage;
        const lotLocation = lots.find((lot) => lot?.location_id)?.location_id;
        return lotLocation || null;
    }, [item?.preferredStorage, lots]);

    const wasteEntryContainers = useMemo(() => {
        const createdContainer = wasteEntryDialog?.createdContainer;
        if (!createdContainer || bins.some((bin) => bin.id === createdContainer.id)) return bins;
        return [createdContainer, ...bins];
    }, [bins, wasteEntryDialog?.createdContainer]);

    const locationLabel = useMemo(() => getLocationName(locationId), [getLocationName, locationId]);

    const storeroomLink = useMemo(() => {
        if (!locationId || !item?.id) return null;
        const params = new URLSearchParams({ view: '3d', itemId: String(item.id) });
        return `/storeroom/${locationId}?${params.toString()}`;
    }, [item?.id, locationId]);

    const expiryMeta = useMemo(() => {
        const expiryDate = item?.expiry_date;
        if (!expiryDate) {
            return {
                label: t('inventory.expiry.none', { defaultValue: 'No expiry' }),
                tone: 'muted',
                title: t('inventory.expiry.none', { defaultValue: 'No expiry' })
            };
        }

        const parsed = parseISO(expiryDate);
        if (!isValid(parsed)) {
            return {
                label: t('inventory.expiry.unknown', { defaultValue: 'Unknown expiry' }),
                tone: 'muted',
                title: t('inventory.expiry.unknown', { defaultValue: 'Unknown expiry' })
            };
        }

        const daysToExpiry = differenceInDays(parsed, new Date());
        const tone = daysToExpiry < 0 ? 'danger' : daysToExpiry <= 30 ? 'warning' : 'neutral';
        return {
            label: format(parsed, 'MMM d, yyyy'),
            tone,
            title: daysToExpiry < 0
                ? t('inventory.expiry.expired', { defaultValue: 'Expired' })
                : t('inventory.expiry.label', { defaultValue: 'Expiry' })
        };
    }, [item?.expiry_date, t]);

    const expiryToneClass = {
        danger: 'text-rose-700',
        warning: 'text-amber-700',
        neutral: 'text-gray-800',
        muted: 'text-gray-400'
    }[expiryMeta.tone] || 'text-gray-800';

    const actionBarPrimary = (canManageStock && !isTrashed && !isArchived && !isDisposed) ? (
        <button onClick={() => setIsReceiving(true)} className="btn btn-primary whitespace-nowrap">
            <Archive size={16} /> {t('inventory.detail.receive_stock')}
        </button>
    ) : null;

    const itemMenu = item ? (
        <div className="relative" ref={itemMenuRef} key="item-menu">
            <button
                onClick={() => setItemMenuOpen((prev) => !prev)}
                className={clsx(
                    'btn btn-secondary px-2.5',
                    itemMenuOpen && 'bg-gray-200 text-gray-900'
                )}
            >
                <MoreHorizontal size={16} />
            </button>
            {itemMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-lg shadow-xl border border-gray-100 py-1 z-40 animate-in fade-in zoom-in-95 duration-100 origin-top-right">
                    {isTrashed ? (
                        <button
                            onClick={async () => {
                                await restoreItem(item.id, 'Inventory correction');
                                setItemMenuOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-emerald-600 hover:bg-emerald-50 flex items-center gap-2"
                        >
                            <RotateCcw size={14} /> {t('actions.restore', 'Restore')}
                        </button>
                    ) : (
                        <>
                            {!isArchived && !isDisposed && (
                                <button
                                    onClick={() => openReasonDialog('item_archive', { id: item.id }, 'Inventory correction')}
                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                >
                                    <Archive size={14} /> {t('actions.archive', 'Archive')}
                                </button>
                            )}
                            {(isArchived || isDisposed) && (
                                <button
                                    onClick={async () => {
                                        await restoreArchivedItem(item.id, 'Inventory correction');
                                        setItemMenuOpen(false);
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm text-emerald-600 hover:bg-emerald-50 flex items-center gap-2"
                                >
                                    <RotateCcw size={14} /> {t('actions.restore', 'Restore')}
                                </button>
                            )}
                            {!isDisposed && (
                                <button
                                    onClick={() => openReasonDialog('item_dispose', { id: item.id }, 'Expired')}
                                    className="w-full text-left px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2"
                                >
                                    <Trash2 size={14} /> {t('actions.dispose', 'Dispose')}
                                </button>
                            )}
                            <button
                                onClick={() => openReasonDialog('item_trash', { id: item.id }, 'Inventory correction')}
                                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                                <Trash2 size={14} /> {t('common.delete')}
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    ) : null;

    const actionBarSecondary = [
        item && (
            <QuickActionsButton
                key="quick-actions"
                context={{ type: 'item', itemId: item.id }}
                variant="button"
                label={t('command_palette.quick_actions', { defaultValue: 'Quick actions' })}
            />
        ),
        item && (
            <button
                key="pin"
                type="button"
                className={clsx(
                    'p-2 rounded-md border transition-colors',
                    itemPinned
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-600'
                        : 'border-gray-200 text-gray-400 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50'
                )}
                onClick={() => togglePinned('item', item.id)}
                aria-label={itemPinned ? t('command_palette.unpin', { defaultValue: 'Unpin' }) : t('command_palette.pin', { defaultValue: 'Pin' })}
                title={itemPinned ? t('command_palette.unpin', { defaultValue: 'Unpin' }) : t('command_palette.pin', { defaultValue: 'Pin' })}
            >
                <Pin size={16} />
            </button>
        ),
        itemMenu
    ].filter(Boolean);

    useEffect(() => {
        if (item?.id) {
            addRecent('item', item.id);
        }
    }, [item?.id, addRecent]);

    useEffect(() => {
        setActiveLotDetail(null);
    }, [itemId]);

    useEffect(() => {
        const action = searchParams.get('action');
        if (!action) return;

        const lotIdParam = searchParams.get('lotId');
        if (['move', 'consume', 'waste', 'printLabel', 'adjust'].includes(action) && lotView !== 'active') {
            setLotView('active');
            return;
        }

        const clearParams = () => {
            const next = new URLSearchParams(searchParams);
            next.delete('action');
            next.delete('lotId');
            next.delete('containerId');
            setSearchParams(next, { replace: true });
        };

        if (action === 'receive') {
            if (canManageStock && !isTrashed && !isArchived && !isDisposed) {
                setIsReceiving(true);
                clearParams();
            }
            return;
        }

        if (action === 'sds') {
            setIsManagingSds(true);
            clearParams();
            return;
        }

        const containerIdParam = searchParams.get('containerId');
        const lookup = (containerIdParam || lotIdParam || '').toLowerCase();
        const targetLot = (lotIdParam || containerIdParam)
            ? lots.find((lot) => [lot.id, lot.containerId, lot.internal_id, lot.lot_number].some((value) => String(value || '').toLowerCase() === lookup))
            : lots[0];

        if (!targetLot) return;

        if (action === 'move' && canManageStock) {
            setMoveLotDialog(targetLot);
        }
        if (action === 'consume' && canManageStock) {
            setConsumeLotDialog(targetLot);
        }
        if (action === 'adjust' && canManageStock) {
            setAdjustLotDialog(targetLot);
        }
        if (action === 'waste' && canManageStock) {
            openWasteEntryForLot(targetLot);
        }
        if (action === 'printLabel' && canManageStock) {
            setLotLabelDialog(targetLot);
        }

        clearParams();
    }, [
        canManageStock,
        openWasteEntryForLot,
        isArchived,
        isDisposed,
        isTrashed,
        lotView,
        lots,
        searchParams,
        setSearchParams
    ]);

    const backLinkParams = useMemo(() => {
        const next = new URLSearchParams(searchParams);
        next.delete('action');
        next.delete('lotId');
        next.delete('containerId');
        return next;
    }, [searchParams]);
    const backLink = backLinkParams.toString()
        ? `/inventory/catalog?${backLinkParams.toString()}`
        : '/inventory/catalog';

    if (itemLoading) {
        return <div className="p-8 text-gray-500">{t('common.loading', 'Loading...')}</div>;
    }

    if (!item) {
        return <div className="p-8 text-gray-500">{t('inventory.no_items')}</div>;
    }


    return (
        <div className={clsx('animate-fade-in', variant === 'drawer' && 'pb-10')}>
            {/* Header */}
            <div className={clsx('flex flex-col md:flex-row md:items-center justify-between gap-4', variant === 'drawer' ? 'mb-4' : 'mb-8')}>
                <div className="flex items-center gap-4">
                    {variant !== 'drawer' && (
                        <Link to={backLink} className="btn btn-secondary">
                            <ArrowLeft size={16} />
                        </Link>
                    )}
                    <div>
                        <div className="flex items-center gap-4">
                            <h1 className="text-h2 flex items-center gap-3">
                                {item.name}
                                <span className="badge badge-neutral">{item.category}</span>
                            </h1>
                            {item.ghs && item.ghs.length > 0 && (
                                <div className="flex gap-2">
                                    {item.ghs.map(id => {
                                        const label = GHS_LABELS.find(l => l.id === id);
                                        return label ? (
                                            <div key={id} className="w-10 h-10 relative group cursor-help">
                                                <img src={label.image} alt={t(`ghs.${id}.name`)} className="w-full h-full object-contain drop-shadow-sm hover:scale-110 transition-transform" />
                                                <div className="absolute opacity-0 group-hover:opacity-100 bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded whitespace-nowrap pointer-events-none transition-opacity z-10 shadow-lg">
                                                    {t(`ghs.${id}.name`)}
                                                </div>
                                            </div>
                                        ) : null;
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="text-sub flex items-center gap-2 mt-1 py-1 flex-wrap">
                            <span>ID: {item.id}</span>
                            {item.hazardTags && item.hazardTags.length > 0 && (
                                <>
                                    <span className="text-gray-300">•</span>
                                    {item.hazardTags.map(tag => (
                                        <span key={tag} className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <AlertTriangle size={10} /> {tag}
                                        </span>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <ActionBar
                variant="header"
                className={clsx('mb-6', variant === 'drawer' && 'mt-2')}
                primaryAction={actionBarPrimary}
                secondaryActions={actionBarSecondary}
            />

            {isTrashed && (
                <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4">
                    <div className="text-sm text-amber-900 font-semibold">
                        {t('inventory.detail.trashed_banner', { defaultValue: 'This item is in the trash.' })}
                    </div>
                    <button
                        onClick={async () => restoreItem(item.id, 'Inventory correction')}
                        className="btn btn-secondary"
                    >
                        {t('actions.restore', 'Restore')}
                    </button>
                </div>
            )}

            {!isTrashed && isArchived && (
                <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                    <div className="text-sm text-slate-700 font-semibold">
                        {t('inventory.detail.archived_banner', { defaultValue: 'This item is archived.' })}
                    </div>
                    <button
                        onClick={async () => restoreArchivedItem(item.id, 'Inventory correction')}
                        className="btn btn-secondary"
                    >
                        {t('actions.restore', 'Restore')}
                    </button>
                </div>
            )}

            {!isTrashed && isDisposed && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-4">
                    <div className="text-sm text-rose-700 font-semibold">
                        {t('inventory.detail.disposed_banner', { defaultValue: 'This item is disposed.' })}
                    </div>
                    <button
                        onClick={async () => restoreArchivedItem(item.id, 'Inventory correction')}
                        className="btn btn-secondary"
                    >
                        {t('actions.restore', 'Restore')}
                    </button>
                </div>
            )}

            {/* Info Grid */}
            <div className="grid-4 mb-6">
                <div className="card p-6">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t('inventory.detail.total_stock')}</div>
                    <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-mono text-gray-900 font-semibold">{formatQuantity(totalQuantity, item.unit)}</span>
                        <span className="text-sm font-medium text-gray-500">{item.unit}</span>
                    </div>
                    <div className="mt-3 text-xs text-gray-500">
                        {item.activeContainerCount || 0} active container{item.activeContainerCount === 1 ? '' : 's'}
                    </div>
                </div>

                <div className="card p-6">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Preferred storage</div>
                    {storeroomLink ? (
                        <Link
                            to={storeroomLink}
                            className="group flex items-center gap-2 text-lg text-gray-800 font-medium transition-colors hover:text-indigo-700"
                            title={t('inventory.detail.view_location', { defaultValue: 'Open storeroom location' })}
                            aria-label={t('inventory.detail.view_location', { defaultValue: 'Open storeroom location' })}
                        >
                            <MapPin size={20} className="text-gray-400 group-hover:text-indigo-500 transition-colors" />
                            <span className="underline underline-offset-2 decoration-transparent group-hover:decoration-indigo-300 transition-colors">
                                {item.preferredStorageLabel || locationLabel}
                            </span>
                        </Link>
                    ) : (
                        <div className="flex items-center gap-2 text-lg text-gray-800 font-medium">
                            <MapPin size={20} className="text-gray-400" />
                            {item.preferredStorageLabel || locationLabel}
                        </div>
                    )}
                    <div className="mt-3 text-xs text-gray-500">
                        {item.locationCount > 1
                            ? `Active stock is split across ${item.locationCount} locations.`
                            : item.exactLocationLabel
                                ? `Active stock is currently in ${item.exactLocationLabel}.`
                                : 'No active containers in storage.'}
                    </div>
                </div>

                <div className="card p-6">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t('inventory.detail.table.expiry', { defaultValue: 'Expiry' })}</div>
                    <div className={clsx('text-lg font-semibold', expiryToneClass)} title={expiryMeta.title}>
                        {expiryMeta.label}
                    </div>
                </div>

                <div className="card p-6">
                    <div className="flex justify-between items-start mb-2">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">{t('inventory.detail.documents')}</div>
                        <SDSStatusBadge sdsList={sdsList} />
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2 items-center">
                        <button
                            onClick={() => setIsManagingSds(true)}
                            className="flex items-center gap-2 text-indigo-600 bg-indigo-50 px-3 py-2 rounded-md text-sm font-medium hover:bg-indigo-100 transition-colors border border-indigo-200"
                        >
                            <FileText size={16} /> {t('inventory.detail.manage_sds', 'Manage SDS')}
                        </button>
                    </div>
                </div>
            </div>

            {/* SDS Manager Modal */}
            {isManagingSds && (
                <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
                    <SDSManager
                        itemId={item.id}
                        itemName={item.name}
                        onClose={() => setIsManagingSds(false)}
                    />
                </div>
            )}

            {/* Containers Table */}
            <div className="card">
                <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900">
                            {lotView === 'active' && 'Active containers'}
                            {lotView === 'archived' && 'Archived containers'}
                            {lotView === 'disposed' && 'Closed containers'}
                            {lotView === 'trashed' && 'Trashed containers'}
                        </h3>
                        <span className="text-sm text-gray-500">{lots.length} container{lots.length === 1 ? '' : 's'}</span>
                    </div>
                    <div className="flex gap-6 border-b border-gray-200 -mb-6">
                        {['active', 'archived', 'disposed', 'trashed'].map((view) => (
                            <button
                                key={view}
                                onClick={() => setLotView(view)}
                                className={clsx(
                                    'pb-3 text-sm font-medium transition-all whitespace-nowrap relative',
                                    lotView === view
                                        ? 'text-indigo-600'
                                        : 'text-gray-500 hover:text-gray-900'
                                )}
                            >
                                {view === 'active' && t('inventory.detail.lot_filter_active', 'Active')}
                                {view === 'archived' && t('inventory.detail.lot_filter_archived', 'Archived')}
                                {view === 'disposed' && t('inventory.detail.lot_filter_disposed', 'Disposed')}
                                {view === 'trashed' && t('inventory.detail.lot_filter_trashed', 'Trash')}
                                {lotView === view && (
                                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {lots.length === 0 ? (
                    <div className="p-12 text-center text-gray-400 flex flex-col items-center">
                        <Archive size={40} className="mb-4 opacity-20" />
                        <p className="font-medium">
                            {lotView === 'active'
                                ? t('inventory.detail.no_stock')
                                : 'No containers in this view'}
                        </p>
                        {lotView === 'active' && (
                            <button onClick={() => setIsReceiving(true)} className="mt-4 text-indigo-600 hover:underline">{t('inventory.detail.receive_shipment')}</button>
                        )}
                    </div>
                ) : (
                    <div className="table-container p-0">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100 bg-gray-50/30">
                                    <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Container</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.detail.table.expiry')}</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.detail.table.location')}</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.detail.table.quantity')}</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Fill</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.detail.table.status', 'Status')}</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right pr-6">{t('inventory.detail.table.actions', 'Actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {lots.map(lot => {
                                    const isLotMenuOpen = activeLotMenuId === lot.id;
                                    const isLotTrashed = Boolean(lot.deleted_at);
                                    const isLotActive = lot.lifecycle_status === 'active' && !isLotTrashed;
                                    const isLotArchived = lot.lifecycle_status === 'archived';
                                    const isLotDisposed = lot.lifecycle_status === 'disposed';
                                    const statusLabel = isLotTrashed
                                        ? t('inventory.detail.lot_status_trashed', 'Trashed')
                                        : isLotDisposed
                                            ? `${t('inventory.detail.lot_status_disposed', 'Disposed')}${lot.disposition ? ` (${lot.disposition})` : ''}`
                                            : isLotArchived
                                                ? t('inventory.detail.lot_status_archived', 'Archived')
                                                : t('inventory.detail.lot_status_active', 'Active');

                                    return (
                                        <tr key={`${lot.id}-${lot.containerId || 'container'}`} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="p-4 pl-6">
                                                <div className="font-mono text-indigo-700 font-medium">{lot.internal_id || lot.lot_number || lot.id}</div>
                                                <div className="text-xs text-gray-400 mt-1">Supplier lot: {lot.lot_number || 'N/A'}</div>
                                            </td>
                                            <td className="p-4">
                                                {lot.expiry_at ? (
                                                    <span className={clsx("badge", new Date(lot.expiry_at) < new Date() ? "badge-danger" : "badge-neutral")}>
                                                        {lot.expiry_at} {new Date(lot.expiry_at) < new Date() && t('inventory.detail.exp_suffix')}
                                                    </span>
                                                ) : <span className="text-gray-300">N/A</span>}
                                            </td>
                                            <td className="p-4 text-gray-600 text-sm">{getLocationName(lot.location_id)}</td>
                                            <td className="p-4 font-mono text-lg font-medium">{formatQuantity(lot.quantity, lot.unit || item.unit)}</td>
                                            <td className="p-4 text-sm text-gray-600 capitalize">{String(lot.fillState || 'unknown').replace('_', ' ')}</td>
                                            <td className="p-4">
                                                <span className="badge badge-neutral">{statusLabel}</span>
                                            </td>
                                            <td className="p-4 text-right pr-6">
                                                <div className="flex items-center justify-end gap-2">
                                                    <QuickActionsButton
                                                        context={{
                                                            type: 'container',
                                                            itemId: item.id,
                                                            lotId: lot.id,
                                                            containerId: lot.containerId,
                                                            containerLabel: lot.internal_id || lot.lot_number || lot.id,
                                                            lotLabel: lot.internal_id || lot.lot_number || lot.id
                                                        }}
                                                        label={t('command_palette.quick_actions', { defaultValue: 'Quick actions' })}
                                                    />
                                                    <div className="relative">
                                                        <button
                                                            onClick={() => setActiveLotMenuId(isLotMenuOpen ? null : lot.id)}
                                                            className={clsx(
                                                                'p-1.5 rounded-md hover:bg-gray-100 transition-colors',
                                                                isLotMenuOpen ? 'text-indigo-600 bg-gray-50 ring-2 ring-indigo-100' : 'text-gray-400'
                                                            )}
                                                            data-testid="lot-actions"
                                                        >
                                                            <MoreHorizontal size={16} />
                                                        </button>
                                                        {isLotMenuOpen && (
                                                            <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl ring-1 ring-black/5 z-40 py-1 text-sm font-medium animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                                                                <button
                                                                    onClick={() => openLotDetail(lot)}
                                                                    className="w-full text-left px-4 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700 transition-colors"
                                                                >
                                                                    <Eye size={14} /> View details
                                                                </button>
                                                                <div className="my-1 border-t border-gray-100"></div>
                                                                {isLotTrashed ? (
                                                                    <>
                                                                        <button
                                                                            onClick={() => restoreLot(lot.id, 'Inventory correction')}
                                                                            className="w-full text-left px-4 py-2 hover:bg-emerald-50 flex items-center gap-2 text-emerald-600 transition-colors"
                                                                        >
                                                                            <RotateCcw size={14} /> {t('actions.restore', 'Restore')}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => openReasonDialog('lot_permanent_delete', lot, 'Inventory correction')}
                                                                            className="w-full text-left px-4 py-2 hover:bg-red-50 flex items-center gap-2 text-red-600 transition-colors"
                                                                        >
                                                                            <Trash2 size={14} /> {t('actions.delete_forever', 'Delete Forever')}
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        {isLotActive && (
                                                                            <button
                                                                                onClick={() => openReasonDialog('lot_archive', lot, 'Inventory correction')}
                                                                                className="w-full text-left px-4 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700 transition-colors"
                                                                            >
                                                                                <Archive size={14} /> {t('actions.archive', 'Archive')}
                                                                            </button>
                                                                        )}
                                                                        {canManageStock && isLotActive && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    setAdjustLotDialog(lot);
                                                                                    setActiveLotMenuId(null);
                                                                                }}
                                                                                className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 transition-colors"
                                                                                data-testid="lot-adjust"
                                                                            >
                                                                                <SlidersHorizontal size={14} /> Adjust quantity
                                                                            </button>
                                                                        )}
                                                                        {canManageStock && isLotActive && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    setMoveLotDialog(lot);
                                                                                    setActiveLotMenuId(null);
                                                                                }}
                                                                                className="w-full text-left px-4 py-2 hover:bg-indigo-50 flex items-center gap-2 text-indigo-600 transition-colors"
                                                                                data-testid="lot-move"
                                                                            >
                                                                                <ArrowRightLeft size={14} /> {t('actions.move', 'Move')}
                                                                            </button>
                                                                        )}
                                                                        {canManageStock && isLotActive && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    setConsumeLotDialog(lot);
                                                                                    setActiveLotMenuId(null);
                                                                                }}
                                                                                className="w-full text-left px-4 py-2 hover:bg-emerald-50 flex items-center gap-2 text-emerald-600 transition-colors"
                                                                                data-testid="lot-consume"
                                                                            >
                                                                                <Beaker size={14} /> Consume
                                                                            </button>
                                                                        )}
                                                                        {canManageStock && isLotActive && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    setLotLabelDialog(lot);
                                                                                    setActiveLotMenuId(null);
                                                                                }}
                                                                                className="w-full text-left px-4 py-2 hover:bg-indigo-50 flex items-center gap-2 text-indigo-600 transition-colors"
                                                                            >
                                                                                <Printer size={14} /> Print Label
                                                                            </button>
                                                                        )}
                                                                        {canManageStock && isLotActive && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    openWasteEntryForLot(lot);
                                                                                    setActiveLotMenuId(null);
                                                                                }}
                                                                                className="w-full text-left px-4 py-2 hover:bg-amber-50 flex items-center gap-2 text-amber-700 transition-colors"
                                                                                data-testid="lot-waste"
                                                                            >
                                                                                <Trash2 size={14} /> Send to Waste
                                                                            </button>
                                                                        )}
                                                                        {(isLotArchived || isLotDisposed) && (
                                                                            <button
                                                                                onClick={() => restoreLotLifecycle(lot.id, 'Inventory correction')}
                                                                                className="w-full text-left px-4 py-2 hover:bg-emerald-50 flex items-center gap-2 text-emerald-600 transition-colors"
                                                                            >
                                                                                <RotateCcw size={14} /> {t('actions.restore', 'Restore')}
                                                                            </button>
                                                                        )}
                                                                        {!isLotDisposed && (
                                                                            <button
                                                                                onClick={() => openReasonDialog('lot_dispose', { ...lot, disposition: 'expired' }, 'Expired')}
                                                                                className="w-full text-left px-4 py-2 hover:bg-amber-50 flex items-center gap-2 text-amber-700 transition-colors"
                                                                            >
                                                                                <Trash2 size={14} /> {t('actions.dispose', 'Dispose')}
                                                                            </button>
                                                                        )}
                                                                        <button
                                                                            onClick={() => openReasonDialog('lot_trash', lot, 'Inventory correction')}
                                                                            className="w-full text-left px-4 py-2 hover:bg-red-50 flex items-center gap-2 text-red-600 transition-colors"
                                                                        >
                                                                            <Trash2 size={14} /> {t('common.delete')}
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="card mt-6">
                <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">Usage History</h3>
                        <p className="text-xs text-gray-500">Recent consumption by reason and session.</p>
                    </div>
                    <span className="text-sm text-gray-500">{consumptionLogs.length} entries</span>
                </div>
                {consumptionLogs.length === 0 ? (
                    <div className="p-10 text-center text-gray-400">No usage recorded yet.</div>
                ) : (
                    <div className="table-container p-0">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100 bg-gray-50/30">
                                    <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Quantity</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reason</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Session</th>
                                    <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {consumptionLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50/80">
                                        <td className="p-4 pl-6 text-sm text-gray-600">
                                            {log.created_at ? format(new Date(log.created_at), 'MMM d, yyyy HH:mm') : 'N/A'}
                                        </td>
                                        <td className="p-4 text-sm font-mono text-gray-700">
                                            {log.quantity} {log.unit || item.unit || ''}
                                        </td>
                                        <td className="p-4 text-sm text-gray-600">
                                            <span className="badge badge-neutral uppercase">{log.reason_code}</span>
                                        </td>
                                        <td className="p-4 text-sm text-gray-500">{log.session_label || 'N/A'}</td>
                                        <td className="p-4 text-sm text-gray-500">{log.notes || 'N/A'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <ReceivingDrawer
                isOpen={isReceiving}
                onClose={() => setIsReceiving(false)}
                initialItemId={item?.id}
            />

            <LotDetailDrawer
                isOpen={!!activeLotDetail}
                lot={activeLotDetail}
                item={item}
                locationName={activeLotDetail ? getLocationName(activeLotDetail.location_id) : ''}
                canManageStock={canManageStock}
                onClose={() => setActiveLotDetail(null)}
                onMove={() => {
                    if (!activeLotDetail) return;
                    setMoveLotDialog(activeLotDetail);
                    setActiveLotDetail(null);
                }}
                onAdjust={() => {
                    if (!activeLotDetail) return;
                    setAdjustLotDialog(activeLotDetail);
                    setActiveLotDetail(null);
                }}
                onConsume={() => {
                    if (!activeLotDetail) return;
                    setConsumeLotDialog(activeLotDetail);
                    setActiveLotDetail(null);
                }}
                onWaste={() => {
                    if (!activeLotDetail) return;
                    openWasteEntryForLot(activeLotDetail);
                    setActiveLotDetail(null);
                }}
                onPrintLabel={() => {
                    if (!activeLotDetail) return;
                    setLotLabelDialog(activeLotDetail);
                    setActiveLotDetail(null);
                }}
            />

            <MoveLotDrawer
                isOpen={!!moveLotDialog}
                lot={moveLotDialog}
                item={item}
                locations={locations}
                onCancel={() => setMoveLotDialog(null)}
                onConfirm={handleMoveConfirm}
                isSubmitting={isMovingLot}
                t={t}
            />

            <ConsumeLotDrawer
                isOpen={!!consumeLotDialog}
                lot={consumeLotDialog}
                item={item}
                onCancel={() => setConsumeLotDialog(null)}
                onConfirm={handleConsumeConfirm}
                isSubmitting={isConsumingLot}
            />

            <AdjustQuantityDrawer
                isOpen={!!adjustLotDialog}
                lot={adjustLotDialog}
                item={item}
                onCancel={() => setAdjustLotDialog(null)}
                onConfirm={handleAdjustConfirm}
                isSubmitting={isAdjustingLot}
            />

            <WasteEntryDrawer
                isOpen={!!wasteEntryDialog}
                lot={wasteEntryDialog?.lot}
                item={item}
                containers={wasteEntryContainers}
                defaultContainerId={wasteEntryDialog?.defaultContainerId}
                onCancel={() => {
                    setWasteEntryDialog(null);
                    setWasteEntryError('');
                }}
                onConfirm={handleWasteEntryConfirm}
                evaluateContainerCompatibility={evaluateWasteEntryCompatibility}
                isSubmitting={isWasteEntrySubmitting}
                error={wasteEntryError}
            />

            <LotLabelModal
                isOpen={!!lotLabelDialog}
                lot={lotLabelDialog}
                item={item}
                onClose={() => setLotLabelDialog(null)}
            />

            <ReasonModal
                isOpen={!!reasonDialog}
                title={t('inventory.reason_title', { defaultValue: 'Select a reason' })}
                description={t('inventory.reason_description', { defaultValue: 'This reason will be recorded in the activity log.' })}
                defaultReason={reasonDialog?.defaultReason}
                dispositionOptions={reasonDialog?.action === 'lot_dispose' ? ['consumed', 'expired', 'disposed'] : null}
                defaultDisposition={reasonDialog?.payload?.disposition || 'expired'}
                dispositionLabel={t('inventory.detail.disposition', 'Disposition')}
                onCancel={() => {
                    setReasonDialog(null);
                    setActiveLotMenuId(null);
                    setItemMenuOpen(false);
                }}
                onConfirm={handleReasonConfirm}
                confirmLabel={t('common.confirm', { defaultValue: 'Confirm' })}
            />
        </div>
    );
};
