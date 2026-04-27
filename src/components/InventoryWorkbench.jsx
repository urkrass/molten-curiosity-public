import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    Search,
    TrendingDown,
    Clock,
    FileWarning,
    Flame,
    ArrowRightLeft,
    ShieldAlert,
    Archive,
    Trash2,
    Filter
} from 'lucide-react';
import { Pagination, Select, SelectItem } from '@nextui-org/react';
import { useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { usePagedItemsQuery, QUERY_KEYS } from '../hooks/queries/useItemsQuery';
import { useLocationStateQuery } from '../hooks/queries/useLocationStateQuery';
import { useRecentlyMovedItemIds } from '../hooks/queries/useRecentlyMovedItemIds';
import { subscribeToInventory } from '../lib/realtime/subscribeToInventory';
import { CategoryTabs } from './CategoryTabs';
import { QuickActionsButton } from './QuickActionsButton';
import { AddItemModal } from './inventory/AddItemModal';
import { InventoryViewToggle } from './inventory/InventoryViewToggle';
import { ConflictChip, RowChip } from './inventory/RowChips';
import { ItemDetailView } from './ItemDetailView';
import { DetailDrawer } from './ui/DetailDrawer';
import { formatQuantity } from '../utils/formatQuantity';
import { useMediaQuery } from '../hooks/useMediaQuery';

const DEFAULT_PAGE_SIZE = 100;
const RECENT_MOVE_DAYS = 7;
const DENSE_CHIP_CLASS = 'text-[11px] px-2 py-0.5';


const SAVED_VIEWS = [
    {
        id: 'low_stock',
        icon: TrendingDown,
        labelKey: 'inventory.saved_views.low_stock',
        defaultLabel: 'Low stock',
        filter: 'low_stock'
    },
    {
        id: 'expiring_soon',
        icon: Clock,
        labelKey: 'inventory.saved_views.expiring',
        defaultLabel: 'Expiring soon',
        filter: 'expired'
    },
    {
        id: 'missing_sds',
        icon: FileWarning,
        labelKey: 'inventory.saved_views.missing_sds',
        defaultLabel: 'Missing SDS',
        filter: 'missing_sds'
    },
    {
        id: 'hazard_group',
        icon: Flame,
        labelKey: 'inventory.saved_views.hazard_group',
        defaultLabel: 'Hazard group',
        filter: 'all',
        requiresHazard: true
    },
    {
        id: 'recently_moved',
        icon: ArrowRightLeft,
        labelKey: 'inventory.saved_views.recently_moved',
        defaultLabel: 'Recently moved',
        filter: 'recently_moved'
    },
    {
        id: 'conflicts',
        icon: ShieldAlert,
        labelKey: 'inventory.saved_views.conflicts',
        defaultLabel: 'Conflicts present',
        filter: 'conflicts'
    }
];

const FILTER_OPTIONS = [
    { id: 'low_stock', icon: TrendingDown, labelKey: 'inventory.low_stock', defaultLabel: 'Low stock' },
    { id: 'expired', icon: Clock, labelKey: 'inventory.expiring_soon', defaultLabel: 'Expiring soon' },
    { id: 'missing_sds', icon: FileWarning, labelKey: 'inventory.saved_views.missing_sds', defaultLabel: 'Missing SDS' },
    { id: 'recently_moved', icon: ArrowRightLeft, labelKey: 'inventory.saved_views.recently_moved', defaultLabel: 'Recently moved' },
    { id: 'conflicts', icon: ShieldAlert, labelKey: 'inventory.saved_views.conflicts', defaultLabel: 'Conflicts present' },
    { id: 'archived', icon: Archive, labelKey: 'inventory.archived', defaultLabel: 'Archived' },
    { id: 'disposed', icon: Trash2, labelKey: 'inventory.disposed', defaultLabel: 'Disposed' }
];

export const InventoryWorkbench = () => {
    const { t } = useTranslation();
    const isDesktop = useMediaQuery('(min-width: 1536px)');
    const navigate = useNavigate();
    const { itemId } = useParams();
    const { items: allItems } = useInventory();
    const { user, authReady } = useAuth();
    const queryClient = useQueryClient();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialCategory = searchParams.get('category') || 'all';
    const initialFilter = searchParams.get('filter') || 'all';
    const initialPage = Number(searchParams.get('page') || 1);
    const initialPageSize = Number(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);

    const [activeCategory, setActiveCategory] = useState(initialCategory);
    const [filterMode, setFilterMode] = useState(initialFilter);
    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
    const [page, setPage] = useState(Number.isNaN(initialPage) || initialPage < 1 ? 1 : initialPage);
    const [pageSize, setPageSize] = useState(
        Number.isNaN(initialPageSize) || initialPageSize < 1 ? DEFAULT_PAGE_SIZE : initialPageSize
    );
    const [isAddingItem, setIsAddingItem] = useState(false);
    const hasAppliedStoredView = useRef(false);

    const activeView = searchParams.get('view') || '';
    const hazardFilter = searchParams.get('hazard') || '';
    const savedViewKey = useMemo(() => `ambar.inventory.savedView.${user?.id || 'guest'}`, [user?.id]);

    const hazardGroups = useMemo(() => {
        const groups = new Set();
        allItems.forEach((item) => {
            (item.hazardTags || []).forEach((tag) => {
                if (!tag) return;
                groups.add(String(tag).toLowerCase());
            });
        });
        return Array.from(groups).sort();
    }, [allItems]);

    const searchValue = useMemo(() => String(searchTerm || '').trim(), [searchTerm]);

    const isMissingSdsView = filterMode === 'missing_sds';
    const isConflictsView = filterMode === 'conflicts';
    const isRecentlyMovedView = filterMode === 'recently_moved';
    const hazardGroupFilter = activeView === 'hazard_group' ? hazardFilter : '';
    const normalizedHazardGroup = hazardGroupFilter ? String(hazardGroupFilter).trim().toLowerCase() : '';
    const activeViewLabel = useMemo(() => {
        const match = SAVED_VIEWS.find((view) => view.id === activeView);
        if (!match) return activeView;
        return t(match.labelKey, { defaultValue: match.defaultLabel });
    }, [activeView, t]);

    const buildParams = ({
        activeCategory: nextCategory = activeCategory,
        searchTerm: nextSearch = searchTerm,
        filterMode: nextFilter = filterMode,
        activeView: nextView = activeView,
        hazardFilter: nextHazard = hazardFilter,
        page: nextPage = page,
        pageSize: nextPageSize = pageSize
    } = {}) => {
        const params = new URLSearchParams();
        if (nextCategory !== 'all') params.set('category', nextCategory);
        if (nextSearch) params.set('search', nextSearch);
        if (nextFilter && nextFilter !== 'all') params.set('filter', nextFilter);
        if (nextView) params.set('view', nextView);
        if (nextHazard) params.set('hazard', nextHazard);
        if (nextPage > 1) params.set('page', String(nextPage));
        if (nextPageSize !== DEFAULT_PAGE_SIZE) params.set('pageSize', String(nextPageSize));
        return params;
    };

    const { data: locationStates = [] } = useLocationStateQuery({});
    const conflictLocationIds = useMemo(() => (
        locationStates.filter((state) => state.hasConflicts).map((state) => state.locationId)
    ), [locationStates]);

    const { data: recentlyMovedItemIds = [] } = useRecentlyMovedItemIds({
        days: RECENT_MOVE_DAYS,
        enabled: isRecentlyMovedView
    });

    const itemIdsFilter = isRecentlyMovedView ? recentlyMovedItemIds : null;
    const locationIdsFilter = isConflictsView ? conflictLocationIds : null;
    const normalizedItemIds = useMemo(() => (
        Array.isArray(itemIdsFilter) ? Array.from(new Set(itemIdsFilter.filter(Boolean))).sort() : null
    ), [itemIdsFilter]);
    const normalizedLocationIds = useMemo(() => (
        Array.isArray(locationIdsFilter) ? Array.from(new Set(locationIdsFilter.filter(Boolean))).sort() : null
    ), [locationIdsFilter]);

    const { data: pagedItems, isLoading: itemsLoading, isFetching } = usePagedItemsQuery({
        page,
        pageSize,
        searchTerm: searchValue,
        category: activeCategory,
        filter: filterMode,
        hazardGroup: normalizedHazardGroup,
        missingSds: isMissingSdsView,
        itemIds: normalizedItemIds,
        locationIds: normalizedLocationIds,
    });
    const items = pagedItems?.data ?? [];
    const totalCount = pagedItems?.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const pageStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
    const pageEnd = totalCount === 0 ? 0 : Math.min(page * pageSize, totalCount);

    const pagedQueryKey = useMemo(() => (
        QUERY_KEYS.pagedItems({
            page,
            pageSize,
            searchTerm: searchValue,
            category: activeCategory,
            filter: filterMode,
            hazardGroup: normalizedHazardGroup,
            missingSds: isMissingSdsView,
            itemIds: normalizedItemIds,
            locationIds: normalizedLocationIds
        })
    ), [
        page,
        pageSize,
        searchValue,
        activeCategory,
        filterMode,
        normalizedHazardGroup,
        isMissingSdsView,
        normalizedItemIds,
        normalizedLocationIds
    ]);

    useEffect(() => {
        const unsubscribe = subscribeToInventory(() => {
            queryClient.invalidateQueries({ queryKey: pagedQueryKey });
        });

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [queryClient, pagedQueryKey]);

    useEffect(() => {
        const paramCategory = searchParams.get('category') || 'all';
        const paramFilter = searchParams.get('filter') || 'all';
        const paramSearch = searchParams.get('search') || '';
        const paramPage = Number(searchParams.get('page') || 1);
        const paramPageSize = Number(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);

        if (paramCategory !== activeCategory) setActiveCategory(paramCategory);
        if (paramFilter !== filterMode) setFilterMode(paramFilter);
        if (paramSearch !== searchTerm) setSearchTerm(paramSearch);

        const safePage = Number.isNaN(paramPage) || paramPage < 1 ? 1 : paramPage;
        const safePageSize = Number.isNaN(paramPageSize) || paramPageSize < 1 ? DEFAULT_PAGE_SIZE : paramPageSize;

        if (safePage !== page) setPage(safePage);
        if (safePageSize !== pageSize) setPageSize(safePageSize);
    }, [searchParams, activeCategory, filterMode, searchTerm, page, pageSize]);

    useEffect(() => {
        if (page > totalPages && totalPages > 0) {
            setPage(totalPages);
            setSearchParams(buildParams({
                activeCategory,
                searchTerm,
                filterMode,
                activeView,
                hazardFilter,
                page: totalPages,
                pageSize
            }));
        }
    }, [page, totalPages, activeCategory, searchTerm, filterMode, activeView, hazardFilter, pageSize, setSearchParams, buildParams]);



    useEffect(() => {
        if (!activeView) return;
        try {
            window.localStorage.setItem(savedViewKey, JSON.stringify({
                view: activeView,
                hazard: hazardFilter || ''
            }));
        } catch (error) {
        }
    }, [activeView, hazardFilter, savedViewKey]);

    useEffect(() => {
        if (activeView !== 'hazard_group') return;
        if (hazardFilter || hazardGroups.length === 0) return;
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode,
            activeView,
            hazardFilter: hazardGroups[0],
            page: 1,
            pageSize
        }));
    }, [activeView, hazardFilter, hazardGroups, activeCategory, searchTerm, filterMode, pageSize, setSearchParams, buildParams]);

    const tableRef = useRef(null);
    const rowVirtualizer = useVirtualizer({
        count: items.length,
        getScrollElement: () => tableRef.current,
        estimateSize: () => 108,
        overscan: 10
    });

    const virtualRows = rowVirtualizer.getVirtualItems();
    const totalSize = rowVirtualizer.getTotalSize();
    const conflictLocationSet = useMemo(() => new Set(conflictLocationIds), [conflictLocationIds]);

    const handleSearchChange = (term) => {
        setSearchTerm(term);
        setPage(1);
        setSearchParams(buildParams({
            activeCategory,
            searchTerm: term,
            filterMode,
            activeView,
            hazardFilter,
            page: 1,
            pageSize
        }));
    };

    const handleCategoryChange = (cat) => {
        setActiveCategory(cat);
        setPage(1);
        setSearchParams(buildParams({
            activeCategory: cat,
            searchTerm,
            filterMode,
            activeView,
            hazardFilter,
            page: 1,
            pageSize
        }));
    };

    const handleFilterChange = (mode) => {
        const nextMode = filterMode === mode ? 'all' : mode;
        setFilterMode(nextMode);
        setPage(1);
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode: nextMode,
            activeView: '',
            hazardFilter: '',
            page: 1,
            pageSize
        }));
    };

    const handlePageChange = (nextPage) => {
        const target = Math.min(Math.max(nextPage, 1), totalPages);
        setPage(target);
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode,
            activeView,
            hazardFilter,
            page: target,
            pageSize
        }));
    };

    const handlePageSizeChange = (value) => {
        const nextSize = Number(value);
        if (!Number.isFinite(nextSize) || nextSize < 1) return;
        setPageSize(nextSize);
        setPage(1);
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode,
            activeView,
            hazardFilter,
            page: 1,
            pageSize: nextSize
        }));
    };

    const applyView = (viewId) => {
        const viewConfig = SAVED_VIEWS.find((view) => view.id === viewId);
        if (!viewConfig) return;
        const nextHazard = viewConfig.requiresHazard
            ? (hazardFilter || hazardGroups[0] || '')
            : '';
        setFilterMode(viewConfig.filter);
        setPage(1);
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode: viewConfig.filter,
            activeView: viewId,
            hazardFilter: nextHazard,
            page: 1,
            pageSize
        }));
    };

    const handleHazardSelect = (hazard) => {
        const nextHazard = hazard || '';
        setSearchParams(buildParams({
            activeCategory,
            searchTerm,
            filterMode: 'all',
            activeView: 'hazard_group',
            hazardFilter: nextHazard,
            page: 1,
            pageSize
        }));
    };

    const handleRowSelect = (targetId) => {
        navigate({
            pathname: `/inventory/catalog/${targetId}`,
            search: buildParams({
                activeCategory,
                searchTerm,
                filterMode,
                activeView,
                hazardFilter,
                page,
                pageSize
            }).toString()
        });
    };

    const handleRowKeyDown = (event, targetId) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleRowSelect(targetId);
        }
    };

    const handleDrawerClose = () => {
        navigate({
            pathname: '/inventory/catalog',
            search: buildParams({
                activeCategory,
                searchTerm,
                filterMode,
                activeView,
                hazardFilter,
                page,
                pageSize
            }).toString()
        });
    };

    const renderPaginationBar = (position) => (
        <div
            className={clsx(
                'flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-4 bg-gray-50/40',
                position === 'top' ? 'border-b border-gray-100' : 'border-t border-gray-100'
            )}
        >
            <div className="text-xs text-gray-500">
                {t('inventory.pagination.summary', {
                    start: pageStart,
                    end: pageEnd,
                    total: totalCount,
                    defaultValue: 'Showing {{start}}-{{end}} of {{total}} items'
                })}
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <Select
                    aria-label={t('inventory.pagination.page_size', 'Rows per page')}
                    selectedKeys={[String(pageSize)]}
                    onSelectionChange={(keys) => {
                        const [value] = Array.from(keys);
                        handlePageSizeChange(value);
                    }}
                    size="sm"
                    variant="bordered"
                    className="max-w-[140px]"
                >
                    {[25, 50, 100, 200].map(size => (
                        <SelectItem key={String(size)}>
                            {t('inventory.pagination.rows', {
                                count: size,
                                defaultValue: `${size} rows`
                            })}
                        </SelectItem>
                    ))}
                </Select>
                <span className="text-xs text-gray-400">
                    {t('inventory.pagination.page', {
                        page,
                        total: totalPages,
                        defaultValue: 'Page {{page}} of {{total}}'
                    })}
                </span>
                <Pagination
                    total={totalPages}
                    page={page}
                    onChange={handlePageChange}
                    showControls
                    size="sm"
                    radius="md"
                />
            </div>
        </div>
    );

    const hasDrawerOpen = Boolean(itemId);

    return (
        <div className="animate-fade-in pb-20">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-h1">{t('inventory.title')}</h1>
                    <p className="text-sub">{t('inventory.subtitle')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <InventoryViewToggle />
                    <button
                        className="btn btn-primary whitespace-nowrap"
                        onClick={() => setIsAddingItem(true)}
                        data-testid="inventory-add-item"
                    >
                        + {t('inventory.add_item')}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[280px_minmax(0,1fr)_360px] gap-6">
                <div className="card p-4 h-fit">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase text-gray-400 mb-3">
                        <Filter size={12} /> {t('inventory.filters.title', { defaultValue: 'Filters' })}
                    </div>
                    <div className="flex flex-col gap-2">{FILTER_OPTIONS.map((option) => {
                        const isActive = filterMode === option.id;
                        const Icon = option.icon;
                        return (
                            <button
                                key={option.id}
                                type="button"
                                onClick={() => handleFilterChange(option.id)}
                                className={clsx(
                                    'flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-semibold transition-colors',
                                    isActive
                                        ? 'bg-gray-900 text-white border-gray-900'
                                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                                )}
                            >
                                <Icon size={14} />
                                {t(option.labelKey, { defaultValue: option.defaultLabel })}
                            </button>
                        );
                    })}
                    </div>

                    {activeView === 'hazard_group' && (
                        <div className="mt-4">
                            <div className="text-xs font-semibold uppercase text-gray-400 mb-2">{t('inventory.hazard_groups', { defaultValue: 'Hazard groups' })}</div>
                            {hazardGroups.length === 0 ? (
                                <div className="text-xs text-gray-400">{t('inventory.hazard_groups.empty', { defaultValue: 'No hazard groups found.' })}</div>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    {hazardGroups.map((tag) => {
                                        const label = `${tag.charAt(0).toUpperCase()}${tag.slice(1)}`;
                                        const isSelected = hazardFilter === tag;
                                        return (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => handleHazardSelect(tag)}
                                                className={clsx(
                                                    'px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors',
                                                    isSelected
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                                                )}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="card overflow-hidden">
                    <div className="p-5 border-b border-gray-100 bg-gray-50/50">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                            <div className="flex items-center gap-3">
                                <Search size={16} className="text-gray-400" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    placeholder={t('inventory.search_placeholder')}
                                    className="input w-64"
                                />
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                <RowChip tone="neutral">{t('inventory.workbench.mode', { defaultValue: 'Workbench' })}</RowChip>
                                {activeView && (
                                    <RowChip tone="info">{activeViewLabel}</RowChip>
                                )}
                            </div>
                        </div>

                        <div>
                            <CategoryTabs activeCategory={activeCategory} onCategoryChange={handleCategoryChange} />
                        </div>
                    </div>

                    {renderPaginationBar('top')}

                    <div className="relative min-h-[400px]">
                        {(isFetching && items.length > 0) && (
                            <div className="absolute inset-0 z-30">
                                <div className="absolute inset-0 backdrop-blur-sm"></div>
                                <div className="absolute inset-0 bg-indigo-500/10 animate-pulse"></div>
                            </div>
                        )}
                        <div className="border-b border-gray-100 bg-gray-50/30 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                            <div>{t('inventory.table.name')}</div>
                            <div className="text-right">{t('inventory.table.actions', { defaultValue: 'Actions' })}</div>
                        </div>
                        <div ref={tableRef} className="relative h-[65vh] overflow-y-auto">
                            <div style={{ height: totalSize, position: 'relative' }}>
                                {virtualRows.map((virtualRow) => {
                                    const item = items[virtualRow.index];
                                    if (!item) return null;
                                    const total = Number(item.quantity || 0);
                                    const minStock = Number(item.min_stock || 0);
                                    const isLowStock = typeof item.low_stock === 'boolean'
                                        ? item.low_stock
                                        : (minStock > 0 && total < minStock);
                                    const isArchived = item.status === 'archived';
                                    const isDisposed = item.status === 'disposed';
                                    const hasConflict = conflictLocationSet.has(item.location_id);
                                    const quantityLabel = formatQuantity(total, item.unit);
                                    const categoryLabel = t(`category.${item.category ? item.category.toLowerCase() : 'reagent'}`);
                                    const isSelected = String(itemId || '') === String(item.id);

                                    let statusTone = 'success';
                                    let statusLabel = t('inventory.status.in_stock', { defaultValue: 'In stock' });
                                    if (isArchived) {
                                        statusTone = 'muted';
                                        statusLabel = t('inventory.status.archived', { defaultValue: 'Archived' });
                                    } else if (isDisposed) {
                                        statusTone = 'danger';
                                        statusLabel = t('inventory.status.disposed', { defaultValue: 'Disposed' });
                                    } else if (isLowStock) {
                                        statusTone = 'warning';
                                        statusLabel = t('inventory.status.low_stock', { defaultValue: 'Low stock' });
                                    }

                                    return (
                                        <div
                                            key={item.id}
                                            ref={rowVirtualizer.measureElement}
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`${t('inventory.view_details', { defaultValue: 'View details' })}: ${item.name}`}
                                            onClick={() => handleRowSelect(item.id)}
                                            onKeyDown={(event) => handleRowKeyDown(event, item.id)}
                                            className={clsx(
                                                'group border-b border-gray-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200 focus-visible:ring-offset-2',
                                                isSelected ? 'bg-indigo-50/70' : 'hover:bg-gray-50/80'
                                            )}
                                            style={{
                                                position: 'absolute',
                                                top: 0,
                                                transform: `translateY(${virtualRow.start}px)`,
                                                width: '100%'
                                            }}
                                        >
                                            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 px-5 py-4">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <div className="text-base font-semibold text-gray-900 group-hover:text-indigo-700 transition-colors">
                                                            {item.name}
                                                        </div>
                                                        {statusTone === 'success' ? (
                                                            <span
                                                                className="inline-flex items-center"
                                                                title={statusLabel}
                                                                aria-label={statusLabel}
                                                            >
                                                                <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                                                            </span>
                                                        ) : (
                                                            <span className={clsx(
                                                                'text-xs font-medium',
                                                                statusTone === 'warning' ? 'text-amber-600' :
                                                                    statusTone === 'danger' ? 'text-rose-600' :
                                                                        'text-gray-500'
                                                            )}>
                                                                {statusLabel}
                                                            </span>
                                                        )}
                                                        {hasConflict && (
                                                            <ConflictChip hasConflict={hasConflict} showClear={false} className={DENSE_CHIP_CLASS} />
                                                        )}
                                                    </div>
                                                    <div className="mt-0.5 text-[10px] font-medium text-gray-400 italic lowercase">
                                                        {categoryLabel}
                                                    </div>
                                                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500">
                                                        <span>{item.activeContainerCount || 0} active container{item.activeContainerCount === 1 ? '' : 's'}</span>
                                                        <span>Preferred storage: {item.preferredStorageLabel || item.location}</span>
                                                        {item.locationCount > 1 && <span>Live stock in {item.locationCount} locations</span>}
                                                    </div>
                                                </div>
                                                <div className="flex items-start justify-end gap-2">
                                                    <span className="text-base font-bold text-indigo-800 bg-indigo-100 px-2.5 py-1 rounded-md">
                                                        <span className="font-mono">{quantityLabel}</span>
                                                        {item.unit && (
                                                            <span className="text-sm ml-1.5 font-semibold opacity-90">{item.unit}</span>
                                                        )}
                                                    </span>
                                                    <QuickActionsButton
                                                        context={{ type: 'item', itemId: item.id }}
                                                        label={t('command_palette.quick_actions', { defaultValue: 'Quick actions' })}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {!itemsLoading && items.length === 0 && (
                                <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                    {t('inventory.no_items')}
                                </div>
                            )}
                            {itemsLoading && (
                                <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                    {t('common.loading', { defaultValue: 'Loading...' })}
                                </div>
                            )}
                        </div>
                    </div>
                    {renderPaginationBar('bottom')}
                </div>

                {/* Responsive Detail Drawer */}
                {/* On Desktop: Side panel (in-flow) when open */}
                <div className={clsx('xl:block', (hasDrawerOpen && isDesktop) ? 'block' : 'hidden xl:block')}>
                    <div
                        className={clsx(
                            isDesktop
                                ? 'w-full max-w-[400px] 2xl:max-w-[500px] h-full bg-white flex flex-col xl:sticky xl:top-0 border border-gray-200 shadow-sm rounded-lg'
                                : 'hidden'
                        )}
                    >
                        <DetailDrawer
                            isOpen={hasDrawerOpen}
                            mode="panel"
                            title={t('inventory.detail.title', { defaultValue: 'Item details' })}
                            onClose={handleDrawerClose}
                            headerClassName="bg-white"
                            panelClassName="h-full border-none shadow-none rounded-none"
                            contentClassName="h-full"
                        >
                            {itemId ? (
                                <ItemDetailView variant="drawer" />
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                                    <div className="text-sm">{t('inventory.detail.placeholder', { defaultValue: 'Select an item to see details.' })}</div>
                                </div>
                            )}
                        </DetailDrawer>
                    </div>
                </div>

                {/* On Mobile: Overlay (Portal) when open */}
                {!isDesktop && (
                    <DetailDrawer
                        isOpen={hasDrawerOpen}
                        mode="overlay"
                        title={t('inventory.detail.title', { defaultValue: 'Item details' })}
                        onClose={handleDrawerClose}
                        size="lg"
                    >
                        {itemId ? (
                            <ItemDetailView variant="drawer" />
                        ) : null}
                    </DetailDrawer>
                )}
            </div >

            <AddItemModal isOpen={isAddingItem} onClose={() => setIsAddingItem(false)} />
        </div >
    );
};
