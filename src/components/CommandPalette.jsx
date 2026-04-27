import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
    AlertTriangle,
    Archive,
    ArrowRightLeft,
    Beaker,
    ClipboardList,
    FileText,
    MapPin,
    PackagePlus,
    Pin,
    Printer,
    Search,
    Trash2
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useWaste } from '../context/WasteContext';
import { useQuickAccess } from '../context/QuickAccessContext';
import { useLotsSearchQuery } from '../hooks/queries/useLotsQuery';
import { useContainersSearchQuery } from '../hooks/queries/useContainersQuery';
import { useSdsByItemIds } from '../hooks/queries/useSDSQuery';
import { useTranslation } from 'react-i18next';

const buildContextLabel = ({ context, items, locations, bins }) => {
    if (!context) return null;
    if (context.type === 'item') {
        const item = items.find((entry) => entry.id === context.itemId);
        return item?.name || context.itemId || 'Item';
    }
    if (context.type === 'location') {
        const location = locations.find((entry) => entry.id === context.locationId);
        return location?.name || context.locationId || 'Location';
    }
    if (context.type === 'container') {
        const bin = bins.find((entry) => entry.id === context.containerId);
        return context.containerLabel || context.lotLabel || bin?.label || context.containerId || 'Container';
    }
    if (context.type === 'lot') {
        return context.lotLabel || context.lotId || 'Lot';
    }
    return null;
};

export const CommandPalette = ({ isOpen, onClose, onClearContext, context, initialQuery }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { items, locations } = useInventory();
    const { bins } = useWaste();
    const { pinnedItems, pinnedLocations, recentItems, recentLocations } = useQuickAccess();

    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        setQuery(initialQuery || '');
        setActiveIndex(0);
        requestAnimationFrame(() => {
            if (inputRef.current) inputRef.current.focus();
        });
    }, [isOpen, initialQuery]);

    const normalizedQuery = query.trim().toLowerCase();
    const hasQuery = normalizedQuery.length > 0;

    const { data: lotMatches = [], isFetching: lotsLoading } = useLotsSearchQuery({
        term: normalizedQuery,
        limit: 8
    });
    const { data: containerMatches = [], isFetching: containersLoading } = useContainersSearchQuery({
        term: normalizedQuery,
        limit: 8
    });

    const matchedItems = useMemo(() => {
        if (!hasQuery) return [];
        return items
            .filter((item) => item.name.toLowerCase().includes(normalizedQuery))
            .slice(0, 8);
    }, [items, normalizedQuery, hasQuery]);

    const matchedLocations = useMemo(() => {
        if (!hasQuery) return [];
        return locations
            .filter((location) => location.name.toLowerCase().includes(normalizedQuery))
            .slice(0, 6);
    }, [locations, normalizedQuery, hasQuery]);

    const sdsCandidateIds = useMemo(() => {
        if (!hasQuery) return [];
        return matchedItems.map((item) => item.id).slice(0, 10);
    }, [matchedItems, hasQuery]);

    const { data: sdsByItem = {} } = useSdsByItemIds(sdsCandidateIds);

    const matchedSds = useMemo(() => {
        if (!hasQuery) return [];
        return matchedItems.filter((item) => (sdsByItem[item.id] || []).length > 0).slice(0, 6);
    }, [matchedItems, sdsByItem, hasQuery]);

    const wasteEntries = useMemo(() => (
        bins.flatMap((bin) => (bin.contents || []).map((entry) => ({
            ...entry,
            containerId: bin.id,
            containerLabel: bin.label
        })))
    ), [bins]);

    const matchedWaste = useMemo(() => {
        if (!hasQuery) return [];
        return wasteEntries.filter((entry) => {
            const name = String(entry.item_name || '').toLowerCase();
            const container = String(entry.containerLabel || '').toLowerCase();
            return name.includes(normalizedQuery) || container.includes(normalizedQuery);
        }).slice(0, 6);
    }, [hasQuery, normalizedQuery, wasteEntries]);

    const mergedContainerMatches = useMemo(() => {
        const byKey = new Map();
        [...containerMatches, ...lotMatches].forEach((entry) => {
            const key = entry.containerId || entry.id;
            if (!key || byKey.has(key)) return;
            byKey.set(key, entry);
        });
        return Array.from(byKey.values()).slice(0, 8);
    }, [containerMatches, lotMatches]);

    const hasSearchResults = matchedItems.length
        || matchedLocations.length
        || matchedSds.length
        || matchedWaste.length
        || mergedContainerMatches.length;

    const pinnedItemResults = useMemo(() => (
        pinnedItems.map((id) => items.find((item) => item.id === id)).filter(Boolean)
    ), [items, pinnedItems]);

    const pinnedLocationResults = useMemo(() => (
        pinnedLocations.map((id) => locations.find((loc) => loc.id === id)).filter(Boolean)
    ), [locations, pinnedLocations]);

    const pinnedItemIds = useMemo(() => new Set(pinnedItems), [pinnedItems]);
    const pinnedLocationIds = useMemo(() => new Set(pinnedLocations), [pinnedLocations]);

    const recentItemResults = useMemo(() => (
        recentItems
            .filter((id) => !pinnedItemIds.has(id))
            .map((id) => items.find((item) => item.id === id))
            .filter(Boolean)
    ), [items, recentItems, pinnedItemIds]);

    const recentLocationResults = useMemo(() => (
        recentLocations
            .filter((id) => !pinnedLocationIds.has(id))
            .map((id) => locations.find((loc) => loc.id === id))
            .filter(Boolean)
    ), [locations, recentLocations, pinnedLocationIds]);

    const contextLabel = buildContextLabel({ context, items, locations, bins });
    const contextItemId = context?.itemId || null;
    const contextLotId = context?.lotId || null;
    const contextContainerId = context?.containerId || null;
    const contextLocationId = context?.locationId || null;

    const contextItem = contextItemId ? items.find((item) => item.id === contextItemId) : null;
    const contextLotLabel = context?.lotLabel || contextLotId;
    const contextContainer = contextContainerId ? bins.find((bin) => bin.id === contextContainerId) : null;
    const actionableLotId = contextLotId || null;

    const performNavigate = (path) => {
        navigate(path);
        onClose();
    };

    const actions = useMemo(() => ([
        {
            id: 'action-receive',
            label: t('command_palette.actions.receive', { defaultValue: 'Receive' }),
            description: contextItem ? t('command_palette.actions.receive_desc_item', {
                defaultValue: 'Receive stock for {{name}}',
                name: contextItem.name
            }) : t('command_palette.actions.receive_desc', { defaultValue: 'Receive new stock and print labels' }),
            icon: PackagePlus,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'receive');
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                performNavigate('/receiving');
            }
        },
        {
            id: 'action-move',
            label: t('command_palette.actions.move', { defaultValue: 'Move' }),
            description: contextLotId
                ? t('command_palette.actions.move_desc_lot', { defaultValue: 'Move container {{lot}}', lot: contextLotLabel || '' })
                : t('command_palette.actions.move_desc', { defaultValue: 'Move inventory between locations' }),
            icon: ArrowRightLeft,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'move');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                if (contextLocationId) {
                    const params = new URLSearchParams();
                    params.set('action', 'move');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`/storeroom/${contextLocationId}?${params.toString()}`);
                    return;
                }
                performNavigate('/inventory');
            }
        },
        {
            id: 'action-consume',
            label: t('command_palette.actions.consume', { defaultValue: 'Consume' }),
            description: contextLotId
                ? t('command_palette.actions.consume_desc_lot', { defaultValue: 'Use container {{lot}}', lot: contextLotLabel || '' })
                : t('command_palette.actions.consume_desc', { defaultValue: 'Log usage against a container' }),
            icon: Beaker,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'consume');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                if (contextLocationId) {
                    const params = new URLSearchParams();
                    params.set('action', 'consume');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`/storeroom/${contextLocationId}?${params.toString()}`);
                    return;
                }
                performNavigate('/inventory');
            }
        },
        {
            id: 'action-adjust',
            label: t('command_palette.actions.adjust', { defaultValue: 'Adjust quantity' }),
            description: contextLotId
                ? t('command_palette.actions.adjust_desc_container', { defaultValue: 'Adjust counted quantity for {{lot}}', lot: contextLotLabel || '' })
                : t('command_palette.actions.adjust_desc', { defaultValue: 'Record a stocktake correction' }),
            icon: ClipboardList,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'adjust');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                if (contextLocationId) {
                    const params = new URLSearchParams();
                    params.set('action', 'adjust');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`/storeroom/${contextLocationId}?${params.toString()}`);
                    return;
                }
                performNavigate('/inventory');
            }
        },
        {
            id: 'action-print-label',
            label: t('command_palette.actions.print_label', { defaultValue: 'Print label' }),
            description: contextLotId
                ? t('command_palette.actions.print_label_desc_lot', { defaultValue: 'Reprint label for this container' })
                : t('command_palette.actions.print_label_desc', { defaultValue: 'Print receiving labels' }),
            icon: Printer,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'printLabel');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                if (contextContainerId) {
                    const params = new URLSearchParams();
                    params.set('label', '1');
                    params.set('containerId', contextContainerId);
                    performNavigate(`/waste?${params.toString()}`);
                    return;
                }
                performNavigate('/receiving');
            }
        },
        {
            id: 'action-create-waste',
            label: t('command_palette.actions.create_waste', { defaultValue: 'Create waste' }),
            description: contextContainer
                ? t('command_palette.actions.create_waste_desc_container', {
                    defaultValue: 'Add entry to {{container}}',
                    container: contextContainer.label
                })
                : t('command_palette.actions.create_waste_desc', { defaultValue: 'Log a waste entry' }),
            icon: Trash2,
            onSelect: () => {
                if (contextItemId) {
                    const base = `/inventory/${contextItemId}`;
                    const params = new URLSearchParams();
                    params.set('action', 'waste');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`${base}?${params.toString()}`);
                    return;
                }
                if (contextContainerId) {
                    const params = new URLSearchParams();
                    params.set('entry', '1');
                    params.set('containerId', contextContainerId);
                    performNavigate(`/waste?${params.toString()}`);
                    return;
                }
                if (contextLocationId) {
                    const params = new URLSearchParams();
                    params.set('action', 'waste');
                    if (actionableLotId) params.set('lotId', actionableLotId);
                    if (contextContainerId) params.set('containerId', contextContainerId);
                    performNavigate(`/storeroom/${contextLocationId}?${params.toString()}`);
                    return;
                }
                performNavigate('/waste');
            }
        },
        {
            id: 'action-stocktake',
            label: t('command_palette.actions.stocktake', { defaultValue: 'Stocktake' }),
            description: t('command_palette.actions.stocktake_desc', { defaultValue: 'Open inventory reports' }),
            icon: ClipboardList,
            onSelect: () => performNavigate('/analytics')
        },
        {
            id: 'action-report-incident',
            label: t('command_palette.actions.report_incident', { defaultValue: 'Report incident' }),
            description: t('command_palette.actions.report_incident_desc', { defaultValue: 'Start an incident report' }),
            icon: AlertTriangle,
            onSelect: () => performNavigate('/incidents?create=1')
        }
    ]), [
        actionableLotId,
        contextContainer,
        contextContainerId,
        contextItem,
        contextItemId,
        contextLocationId,
        contextLotId,
        contextLotLabel,
        navigate,
        onClose,
        t
    ]);

    const sections = useMemo(() => {
        const nextSections = [];

        nextSections.push({
            title: t('command_palette.sections.actions', { defaultValue: 'Actions' }),
            items: actions.map((action) => ({
                ...action,
                type: 'action'
            }))
        });

        if (!hasQuery) {
            if (pinnedItemResults.length || pinnedLocationResults.length) {
                nextSections.push({
                    title: t('command_palette.sections.pinned', { defaultValue: 'Pinned' }),
                    items: [
                        ...pinnedItemResults.map((item) => ({
                            id: `pinned-item-${item.id}`,
                            label: item.name,
                            description: item.category || t('command_palette.labels.item', { defaultValue: 'Item' }),
                            icon: Pin,
                            onSelect: () => performNavigate(`/inventory/${item.id}`)
                        })),
                        ...pinnedLocationResults.map((location) => ({
                            id: `pinned-location-${location.id}`,
                            label: location.name,
                            description: t('command_palette.labels.location', { defaultValue: 'Location' }),
                            icon: MapPin,
                            onSelect: () => performNavigate(`/storeroom/${location.id}`)
                        }))
                    ]
                });
            }

            if (recentItemResults.length || recentLocationResults.length) {
                nextSections.push({
                    title: t('command_palette.sections.recent', { defaultValue: 'Recent' }),
                    items: [
                        ...recentItemResults.map((item) => ({
                            id: `recent-item-${item.id}`,
                            label: item.name,
                            description: item.category || t('command_palette.labels.item', { defaultValue: 'Item' }),
                            icon: Archive,
                            onSelect: () => performNavigate(`/inventory/${item.id}`)
                        })),
                        ...recentLocationResults.map((location) => ({
                            id: `recent-location-${location.id}`,
                            label: location.name,
                            description: t('command_palette.labels.location', { defaultValue: 'Location' }),
                            icon: MapPin,
                            onSelect: () => performNavigate(`/storeroom/${location.id}`)
                        }))
                    ]
                });
            }
        }

        if (hasQuery) {
            if (matchedItems.length) {
                nextSections.push({
                    title: t('command_palette.sections.items', { defaultValue: 'Items' }),
                    items: matchedItems.map((item) => ({
                        id: `item-${item.id}`,
                        label: item.name,
                        description: `${item.category || ''}${item.location ? ` · ${item.location}` : ''}`.trim(),
                        icon: Archive,
                        onSelect: () => performNavigate(`/inventory/${item.id}`)
                    }))
                });
            }

            if (mergedContainerMatches.length) {
                nextSections.push({
                    title: t('command_palette.sections.lots', { defaultValue: 'Containers' }),
                    items: mergedContainerMatches.map((lot) => ({
                        id: `lot-${lot.containerId || lot.id}`,
                        label: lot.internal_id || lot.lot_number || lot.id,
                        description: `${lot.itemName || 'Item'}${lot.locationName ? ` · ${lot.locationName}` : ''}`,
                        icon: Archive,
                        onSelect: () => {
                            const targetItemId = lot.item?.id || lot.item_id;
                            if (!targetItemId) {
                                performNavigate('/inventory');
                                return;
                            }
                            const params = new URLSearchParams();
                            params.set('lotId', lot.id);
                            if (lot.containerId) params.set('containerId', lot.containerId);
                            performNavigate(`/inventory/${targetItemId}?${params.toString()}`);
                        }
                    }))
                });
            }

            if (matchedLocations.length) {
                nextSections.push({
                    title: t('command_palette.sections.locations', { defaultValue: 'Locations' }),
                    items: matchedLocations.map((location) => ({
                        id: `location-${location.id}`,
                        label: location.name,
                        description: location.type,
                        icon: MapPin,
                        onSelect: () => performNavigate(`/storeroom/${location.id}`)
                    }))
                });
            }

            if (matchedSds.length) {
                nextSections.push({
                    title: t('command_palette.sections.sds', { defaultValue: 'SDS' }),
                    items: matchedSds.map((item) => ({
                        id: `sds-${item.id}`,
                        label: item.name,
                        description: t('command_palette.labels.sds', { defaultValue: 'Safety data sheet' }),
                        icon: FileText,
                        onSelect: () => performNavigate(`/inventory/${item.id}?action=sds`)
                    }))
                });
            }

            if (matchedWaste.length) {
                nextSections.push({
                    title: t('command_palette.sections.waste', { defaultValue: 'Waste entries' }),
                    items: matchedWaste.map((entry) => ({
                        id: `waste-${entry.id}`,
                        label: entry.item_name || t('command_palette.labels.waste_entry', { defaultValue: 'Waste entry' }),
                        description: `${entry.containerLabel || 'Container'} · ${entry.quantity || ''} ${entry.unit || ''}`.trim(),
                        icon: Trash2,
                        onSelect: () => {
                            const params = new URLSearchParams();
                            params.set('entry', '1');
                            if (entry.containerId) params.set('containerId', entry.containerId);
                            performNavigate(`/waste?${params.toString()}`);
                        }
                    }))
                });
            }
        }

        return nextSections;
    }, [
        actions,
        hasQuery,
        matchedItems,
        matchedLocations,
        matchedSds,
        matchedWaste,
        mergedContainerMatches,
        pinnedItemResults,
        pinnedLocationResults,
        recentItemResults,
        recentLocationResults,
        performNavigate,
        t
    ]);

    const flatItems = useMemo(() => (
        sections.flatMap((section) => section.items)
    ), [sections]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
            }
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                if (!flatItems.length) return;
                setActiveIndex((prev) => Math.min(prev + 1, flatItems.length - 1));
            }
            if (event.key === 'ArrowUp') {
                event.preventDefault();
                if (!flatItems.length) return;
                setActiveIndex((prev) => Math.max(prev - 1, 0));
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                const target = flatItems[activeIndex];
                if (target && !target.disabled) {
                    target.onSelect();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeIndex, flatItems, isOpen, onClose]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-start justify-center p-4 z-[80]"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="p-4 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-gray-100 rounded-lg">
                            <Search size={18} className="text-gray-500" />
                        </div>
                        <input
                            ref={inputRef}
                            className="w-full text-base text-gray-800 placeholder:text-gray-400 focus:outline-none"
                            placeholder={t('command_palette.placeholder', { defaultValue: 'Search items, containers, locations, SDS, waste entries' })}
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                        <kbd className="text-[10px] font-mono bg-gray-100 text-gray-500 px-2 py-1 rounded border border-gray-200">Esc</kbd>
                    </div>
                    {contextLabel && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
                            <span className="uppercase tracking-widest font-bold text-gray-400">
                                {t('command_palette.labels.context', { defaultValue: 'Context' })}
                            </span>
                            <span className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-1 rounded-full">
                                {contextLabel}
                                <button
                                    type="button"
                                    className="text-indigo-500 hover:text-indigo-700"
                                    onClick={onClearContext}
                                >
                                    ×
                                </button>
                            </span>
                        </div>
                    )}
                </div>

                <div className="max-h-[60vh] overflow-y-auto">
                    {sections.map((section, sectionIndex) => (
                        section.items.length > 0 && (
                            <div key={section.title || sectionIndex} className="py-3">
                                {section.title && (
                                    <div className="px-5 text-[11px] font-bold uppercase tracking-widest text-gray-400">
                                        {section.title}
                                    </div>
                                )}
                                <div className="mt-2">
                                    {section.items.map((item, itemIndex) => {
                                        const globalIndex = sections
                                            .slice(0, sectionIndex)
                                            .reduce((sum, current) => sum + current.items.length, 0) + itemIndex;
                                        const Icon = item.icon;
                                        const isActive = globalIndex === activeIndex;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={clsx(
                                                    'w-full px-5 py-3 flex items-center gap-3 text-left transition-colors',
                                                    isActive ? 'bg-indigo-50' : 'hover:bg-gray-50'
                                                )}
                                                onMouseEnter={() => setActiveIndex(globalIndex)}
                                                onClick={() => item.onSelect()}
                                            >
                                                <div className="w-9 h-9 rounded-lg border border-gray-100 bg-white flex items-center justify-center text-gray-500">
                                                    <Icon size={16} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-sm font-semibold text-gray-800 truncate">{item.label}</div>
                                                    <div className="text-xs text-gray-500 truncate">{item.description}</div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )
                    ))}

                    {hasQuery && !lotsLoading && !containersLoading && !hasSearchResults && (
                        <div className="p-8 text-center text-sm text-gray-400">
                            {t('command_palette.empty', { defaultValue: 'No matches found.' })}
                        </div>
                    )}
                </div>

                {(lotsLoading || containersLoading) && (
                    <div className="px-5 py-3 text-xs text-gray-400 border-t border-gray-100">
                        {t('command_palette.searching', { defaultValue: 'Searching containers...' })}
                    </div>
                )}
            </div>
        </div>
    );
};
