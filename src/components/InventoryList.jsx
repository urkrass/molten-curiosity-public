import React, { useState, useRef, useEffect, useMemo } from 'react';
import clsx from 'clsx';
import { useInventory } from '../context/InventoryContext';
import { useAuth } from '../context/AuthContext';
import { usePagedItemsQuery, QUERY_KEYS } from '../hooks/queries/useItemsQuery';
import { useToast } from '../context/ToastContext';
import { CategoryTabs } from './CategoryTabs';
import { Search, MoreHorizontal, Filter, Trash2, Clock, Archive, RotateCcw } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Pagination, Select, SelectItem } from '@nextui-org/react';
import { GHS_LABELS } from '../data/ghsData';
import { useTranslation } from 'react-i18next';
import { ReasonModal } from './ReasonModal';
import { useSdsByItemIds } from '../hooks/queries/useSDSQuery';
import { useLocationStateQuery } from '../hooks/queries/useLocationStateQuery';
import { useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { subscribeToInventory } from '../lib/realtime/subscribeToInventory';
import { QuickActionsButton } from './QuickActionsButton';
import { AddItemModal } from './inventory/AddItemModal';
import { InventoryViewToggle } from './inventory/InventoryViewToggle';
import { ConflictChip, ExpiryChip, LocationChip, QuantityChip, RowChip, SdsChip } from './inventory/RowChips';

const ALLOWED_FILTERS = ['all', 'low_stock', 'expired', 'archived', 'disposed'];

export const InventoryList = () => {
    const { user, authReady } = useAuth();
    const { deleteItem, archiveItem, restoreArchivedItem, disposeItem } = useInventory();
    const { success, error } = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const searchParamsString = useMemo(() => searchParams.toString(), [searchParams]);

    // Initialize state from URL params
    const DEFAULT_PAGE_SIZE = 100;
    const initialCategory = searchParams.get('category') || 'all';
    const initialFilter = searchParams.get('filter') || 'all'; // 'all', 'low_stock', 'expired'
    const initialPage = Number(searchParams.get('page') || 1);
    const initialPageSize = Number(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);
    // Legacy support for lowStock param
    const legacyLowStock = searchParams.get('lowStock') === 'true';

    const [activeCategory, setActiveCategory] = useState(initialCategory);
    const [filterMode, setFilterMode] = useState(
        legacyLowStock ? 'low_stock' : (ALLOWED_FILTERS.includes(initialFilter) ? initialFilter : 'all')
    );
    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
    const [page, setPage] = useState(Number.isNaN(initialPage) || initialPage < 1 ? 1 : initialPage);
    const [pageSize, setPageSize] = useState(
        Number.isNaN(initialPageSize) || initialPageSize < 1 ? DEFAULT_PAGE_SIZE : initialPageSize
    );

    const effectiveFilter = ALLOWED_FILTERS.includes(filterMode) ? filterMode : 'all';

    const { data: pagedItems, isLoading: itemsLoading, isFetching } = usePagedItemsQuery({
        page,
        pageSize,
        searchTerm,
        category: activeCategory,
        filter: effectiveFilter
    });

    const normalizedSearch = useMemo(() => String(searchTerm || '').trim(), [searchTerm]);
    const pagedQueryKey = useMemo(() => (
        QUERY_KEYS.pagedItems({
            page,
            pageSize,
            searchTerm: normalizedSearch,
            category: activeCategory,
            filter: effectiveFilter
        })
    ), [page, pageSize, normalizedSearch, activeCategory, effectiveFilter]);

    const items = pagedItems?.data ?? [];
    const itemIds = useMemo(() => items.map((item) => item.id), [items]);
    const { data: sdsByItem = {} } = useSdsByItemIds(itemIds);
    const { data: locationStates = [] } = useLocationStateQuery({});
    const conflictLocationSet = useMemo(() => (
        new Set(locationStates.filter((state) => state.hasConflicts).map((state) => state.locationId))
    ), [locationStates]);
    const totalCount = pagedItems?.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const pageStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
    const pageEnd = totalCount === 0 ? 0 : Math.min(page * pageSize, totalCount);

    // Menu State
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [reasonDialog, setReasonDialog] = useState(null);
    const [ghsPopup, setGhsPopup] = useState({ id: null, x: 0, y: 0 });
    const [tableScrollbarWidth, setTableScrollbarWidth] = useState(0);
    const menuRef = useRef(null);
    const ghsRef = useRef(null);
    const tableRef = useRef(null);

    const rowVirtualizer = useVirtualizer({
        count: items.length,
        getScrollElement: () => tableRef.current,
        estimateSize: () => 80,
        overscan: 10
    });

    const virtualRows = rowVirtualizer.getVirtualItems();
    const totalSize = rowVirtualizer.getTotalSize();
    const gridTemplate = 'minmax(140px, 1.5fr) 40px minmax(80px, 0.8fr) 80px minmax(100px, 1fr) 70px 100px 110px 80px';

    // Close menu/popup when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) setActiveMenuId(null);

            // Check if click is outside GHS popup AND not on a GHS button
            if (ghsRef.current && !ghsRef.current.contains(event.target)) {
                // Don't close if clicking on a GHS button (let the button's onClick handle it)
                const isGhsButton = event.target.closest('.ghs-toggle-btn');
                if (!isGhsButton) {
                    setGhsPopup({ id: null, x: 0, y: 0 });
                }
            }
        };
        if (activeMenuId || ghsPopup.id) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [activeMenuId, ghsPopup.id]);

    useEffect(() => {
        const unsubscribe = subscribeToInventory(() => {
            queryClient.invalidateQueries({ queryKey: pagedQueryKey });
        });

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [queryClient, pagedQueryKey]);

    useEffect(() => {
        const element = tableRef.current;
        if (!element) return;

        const updateScrollbarWidth = () => {
            const width = Math.max(0, element.offsetWidth - element.clientWidth);
            setTableScrollbarWidth(width);
        };

        updateScrollbarWidth();

        const resizeObserver = new ResizeObserver(updateScrollbarWidth);
        resizeObserver.observe(element);
        window.addEventListener('resize', updateScrollbarWidth);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener('resize', updateScrollbarWidth);
        };
    }, [items.length]);

    // Sync URL
    const updateFilters = (cat, search, filter, nextPage = page, nextPageSize = pageSize) => {
        const params = new URLSearchParams();
        if (cat !== 'all') params.set('category', cat);
        if (search) params.set('search', search);
        if (filter !== 'all') params.set('filter', filter);
        if (nextPage > 1) params.set('page', String(nextPage));
        if (nextPageSize !== DEFAULT_PAGE_SIZE) params.set('pageSize', String(nextPageSize));
        setSearchParams(params);
    };

    const handleCategoryChange = (cat) => {
        setActiveCategory(cat);
        setPage(1);
        updateFilters(cat, searchTerm, filterMode, 1, pageSize);
    };

    const handleSearchChange = (term) => {
        setSearchTerm(term);
        setPage(1);
        updateFilters(activeCategory, term, filterMode, 1, pageSize);
        // Debouncing URL update could be added here, but simple set for now
    };

    const handleFilterChange = (mode) => {
        const newMode = filterMode === mode ? 'all' : mode;
        setFilterMode(newMode);
        setPage(1);
        updateFilters(activeCategory, searchTerm, newMode, 1, pageSize);
    };

    const openReasonDialog = (action, item, defaultReason) => {
        setReasonDialog({ action, item, defaultReason });
    };

    const handleReasonConfirm = async (payload) => {
        const { action, item } = reasonDialog;
        const reason = typeof payload === 'string' ? payload : payload?.reason;

        try {
            if (action === 'trash') {
                await deleteItem(item.id, reason);
                success(t('inventory.delete_success', { name: item.name }));
            }

            if (action === 'archive') {
                await archiveItem(item.id, reason);
                success(t('inventory.archive_success', { name: item.name, defaultValue: `Archived ${item.name}` }));
            }

            if (action === 'dispose') {
                await disposeItem(item.id, reason);
                success(t('inventory.dispose_success', { name: item.name, defaultValue: `Disposed ${item.name}` }));
            }
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setReasonDialog(null);
            setActiveMenuId(null);
        }
    };

    const handleRestoreItem = async (item) => {
        try {
            await restoreArchivedItem(item.id, 'Inventory correction');
            success(t('inventory.restore_success', { name: item.name, defaultValue: `Restored ${item.name}` }));
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setActiveMenuId(null);
        }
    };

    const handlePageChange = (nextPage) => {
        const target = Math.min(Math.max(nextPage, 1), totalPages);
        setPage(target);
        updateFilters(activeCategory, searchTerm, filterMode, target, pageSize);
    };

    const handlePageSizeChange = (value) => {
        const nextSize = Number(value);
        if (!Number.isFinite(nextSize) || nextSize < 1) return;
        setPageSize(nextSize);
        setPage(1);
        updateFilters(activeCategory, searchTerm, filterMode, 1, nextSize);
    };

    useEffect(() => {
        const paramPage = Number(searchParams.get('page') || 1);
        const paramPageSize = Number(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);
        const paramFilter = searchParams.get('filter') || 'all';
        const safeFilter = ALLOWED_FILTERS.includes(paramFilter) ? paramFilter : 'all';
        const safePage = Number.isNaN(paramPage) || paramPage < 1 ? 1 : paramPage;
        const safePageSize = Number.isNaN(paramPageSize) || paramPageSize < 1 ? DEFAULT_PAGE_SIZE : paramPageSize;
        if (safeFilter !== filterMode) {
            setFilterMode(safeFilter);
        }
        if (safePage !== page) {
            setPage(safePage);
        }
        if (safePageSize !== pageSize) {
            setPageSize(safePageSize);
        }
    }, [searchParams, page, pageSize, filterMode]);

    useEffect(() => {
        if (page > totalPages && totalPages > 0) {
            setPage(totalPages);
            updateFilters(activeCategory, searchTerm, filterMode, totalPages, pageSize);
        }
    }, [page, totalPages, activeCategory, searchTerm, filterMode, pageSize]);

    const renderPaginationBar = (id, position) => (
        <div
            className={clsx(
                'flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 py-4 bg-gray-50/40',
                position === 'top' ? 'border-b border-gray-100' : 'border-t border-gray-100'
            )}
            id={id}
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

    const [isAddingItem, setIsAddingItem] = useState(false);

    // Helper: GHS Popup
    const renderGhsPopup = () => {
        if (!ghsPopup.id) return null;
        const item = items.find(i => i.id === ghsPopup.id);
        if (!item) return null;

        return (
            <div
                ref={ghsRef}
                style={{ top: ghsPopup.y, left: ghsPopup.x }}
                className="absolute z-30 ml-4 bg-white p-4 rounded-xl shadow-xl shadow-gray-200/50 border border-gray-100 w-72 animate-in fade-in zoom-in-95 duration-100 text-left -translate-y-1/2"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="absolute top-1/2 right-full -mr-1.5 w-3 h-3 bg-white border-l border-b border-gray-100 rotate-45 -translate-y-1/2"></div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3 border-b border-gray-50 pb-2">{t('inventory.modal.ghs_hazards_friendly', 'Safety Labels')}</h4>
                <div className="flex flex-wrap gap-2">
                    {item.ghs && item.ghs.map(id => {
                        const label = GHS_LABELS.find(l => l.id === id);
                        return label ? (
                            <div key={id} className="w-12 h-12 relative group/ghs" title={label.name}>
                                <img src={label.image} alt={label.name} className="w-full h-full object-contain" />
                                <div className="absolute opacity-0 group-hover/ghs:opacity-100 bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-[10px] rounded whitespace-nowrap pointer-events-none transition-opacity shadow-sm z-[110]">
                                    {label.name}
                                </div>
                            </div>
                        ) : null;
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="animate-fade-in pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-h1">{t('inventory.title')}</h1>
                    <p className="text-sub mt-2">{t('inventory.subtitle')}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <InventoryViewToggle />
                    <button
                        className={clsx("btn gap-2", filterMode === 'low_stock' ? "btn-primary bg-amber-500 hover:bg-amber-600 border-amber-500" : "btn-secondary")}
                        onClick={() => handleFilterChange('low_stock')}
                    >
                        <Filter size={16} /> {t('inventory.low_stock')}
                    </button>
                    <button
                        className={clsx("btn gap-2", filterMode === 'expired' ? "btn-primary bg-rose-500 hover:bg-rose-600 border-rose-500" : "btn-secondary")}
                        onClick={() => handleFilterChange('expired')}
                    >
                        <Clock size={16} /> {t('inventory.expired', 'Expired')}
                    </button>
                    <button
                        className={clsx("btn gap-2", filterMode === 'archived' ? "btn-primary bg-slate-500 hover:bg-slate-600 border-slate-500" : "btn-secondary")}
                        onClick={() => handleFilterChange('archived')}
                    >
                        <Archive size={16} /> {t('inventory.archived', 'Archived')}
                    </button>
                    <button
                        className={clsx("btn gap-2", filterMode === 'disposed' ? "btn-primary bg-gray-700 hover:bg-gray-800 border-gray-700" : "btn-secondary")}
                        onClick={() => handleFilterChange('disposed')}
                    >
                        <Trash2 size={16} /> {t('inventory.disposed', 'Disposed')}
                    </button>
                    <button className="btn btn-primary whitespace-nowrap" onClick={() => setIsAddingItem(true)} data-testid="inventory-add-item">
                        + {t('inventory.add_item')}
                    </button>
                </div>
            </div>

            <div className="card mb-6 overflow-visible">
                <div className="card-header border-b border-gray-100 bg-gray-50/50 p-6 flex items-center justify-between">
                    <CategoryTabs activeCategory={activeCategory} onCategoryChange={handleCategoryChange} />
                    <div className="relative">
                        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder={t('inventory.search_placeholder')}
                            value={searchTerm}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            className="input !pl-10 w-64 bg-white"
                            data-testid="inventory-search"
                        />
                    </div>
                </div>

                {renderPaginationBar('inventory-pagination-top', 'top')}
                <div className="table-container p-0 overflow-visible min-h-[300px] relative">
                    {(isFetching && items.length > 0) && (
                        <div className="absolute inset-0 z-50">
                            {/* Static Blur Layer */}
                            <div className="absolute inset-0 backdrop-blur-sm"></div>
                            {/* Pulsating Color Layer */}
                            <div className="absolute inset-0 bg-indigo-500/10 animate-pulse"></div>
                        </div>
                    )}
                    <div className="overflow-x-auto">
                        <div className="min-w-full">
                            <div
                                className="grid border-b border-gray-100 bg-gray-50/30"
                                style={{
                                    gridTemplateColumns: gridTemplate,
                                    width: `calc(100% - ${tableScrollbarWidth}px)`
                                }}
                            >
                                <div className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.table.name')}</div>
                                <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">GHS</div>
                                <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.table.category')}</div>
                                <div className="p-4 pr-8 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.table.stock')}</div>
                                <div className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.table.location')}</div>
                                <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">SDS</div>
                                <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Expiry</div>
                                <div className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('inventory.table.status')}</div>
                                <div className="p-4"></div>
                            </div>

                            <div ref={tableRef} className="relative h-[65vh] overflow-y-auto" data-testid="inventory-list">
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
                                        const isMenuOpen = activeMenuId === item.id;
                                        const hasGhs = item.ghs && item.ghs.length > 0;
                                        const isGhsOpen = ghsPopup.id === item.id;
                                        const sdsList = sdsByItem[item.id] || [];

                                        const hasConflict = conflictLocationSet.has(item.location_id);
                                        const itemDetailTarget = {
                                            pathname: `/inventory/catalog/${item.id}`,
                                            search: searchParamsString ? `?${searchParamsString}` : ''
                                        };

                                        return (
                                            <div
                                                key={item.id}
                                                data-index={virtualRow.index}
                                                ref={rowVirtualizer.measureElement}
                                                role="link"
                                                tabIndex={0}
                                                aria-label={`View details: ${item.name}`}
                                                data-testid="inventory-item-link"
                                                onClick={() => navigate(itemDetailTarget)}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter' || event.key === ' ') {
                                                        event.preventDefault();
                                                        navigate(itemDetailTarget);
                                                    }
                                                }}
                                                className={clsx(
                                                    'grid items-center border-b border-gray-50 group relative transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-inset',
                                                    isGhsOpen ? 'bg-gray-50' : 'hover:bg-gray-50/80'
                                                )}
                                                style={{
                                                    gridTemplateColumns: gridTemplate,
                                                    position: 'absolute',
                                                    top: 0,
                                                    transform: `translateY(${virtualRow.start}px)`,
                                                    width: '100%'
                                                }}
                                            >
                                                <div className="p-4 pl-6 relative z-20">
                                                    <div className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors pointer-events-none">
                                                        {item.name}
                                                    </div>
                                                </div>
                                                <div className="p-4 text-center relative z-30">
                                                    {hasGhs && (
                                                        <div className="relative isolate inline-block">
                                                            <button
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    if (isGhsOpen) {
                                                                        setGhsPopup({ id: null, x: 0, y: 0 });
                                                                    } else {
                                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                                        const headerHeight = 80;
                                                                        const viewportY = rect.top + (rect.height / 2);
                                                                        const constrainedViewportY = Math.max(viewportY, headerHeight);

                                                                        setGhsPopup({
                                                                            id: item.id,
                                                                            x: rect.right + window.scrollX,
                                                                            y: constrainedViewportY + window.scrollY
                                                                        });
                                                                    }
                                                                }}
                                                                className={clsx(
                                                                    'ghs-toggle-btn w-6 h-6 rounded-full border transition-all',
                                                                    isGhsOpen ? 'border-indigo-600 bg-indigo-50 scale-110' : 'border-gray-300 bg-transparent hover:border-indigo-400'
                                                                )}
                                                            ></button>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="p-4 relative z-20">
                                                    <span className="badge badge-neutral">{t(`category.${item.category ? item.category.toLowerCase() : 'reagent'}`)}</span>
                                                </div>
                                                <div className="p-4 pr-8 relative z-20">
                                                    <div className="space-y-1">
                                                        <QuantityChip quantity={total} unit={item.unit} />
                                                        <div className="text-xs text-gray-500">
                                                            {item.activeContainerCount || 0} active container{item.activeContainerCount === 1 ? '' : 's'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="p-4 pl-6 relative z-20">
                                                    <div className="space-y-1">
                                                        <LocationChip location={item.preferredStorageLabel || item.location} />
                                                        <div className="text-xs text-gray-500">
                                                            {item.locationCount > 1
                                                                ? `Live stock in ${item.locationCount} locations`
                                                                : item.exactLocationLabel
                                                                    ? `Live stock: ${item.exactLocationLabel}`
                                                                    : 'No active containers'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="p-4 text-center relative z-20">
                                                    <SdsChip sdsList={sdsList} />
                                                </div>
                                                <div className="p-4 text-sm whitespace-nowrap relative z-20">
                                                    <ExpiryChip expiryDate={item.expiry_date} />
                                                </div>
                                                <div className="p-4 relative z-20">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        {isArchived ? (
                                                            <span className="text-sm text-gray-500">{t('inventory.status.archived', { defaultValue: 'Archived' })}</span>
                                                        ) : isDisposed ? (
                                                            <span className="text-sm text-rose-600">{t('inventory.status.disposed', { defaultValue: 'Disposed' })}</span>
                                                        ) : isLowStock ? (
                                                            <span className="text-sm text-amber-600">{t('inventory.status.low_stock', { defaultValue: 'Low stock' })}</span>
                                                        ) : (
                                                            <span className="text-sm text-emerald-600">{t('inventory.status.in_stock', { defaultValue: 'In stock' })}</span>
                                                        )}
                                                        <ConflictChip hasConflict={hasConflict} showClear={false} />
                                                    </div>
                                                </div>
                                                <div className="p-4 text-right pr-6 relative z-20">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <QuickActionsButton
                                                            context={{ type: 'item', itemId: item.id }}
                                                            label={t('command_palette.quick_actions', { defaultValue: 'Quick actions' })}
                                                        />
                                                        <button
                                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setActiveMenuId(isMenuOpen ? null : item.id); }}
                                                            className={clsx('p-1.5 rounded-full hover:bg-gray-200 transition-colors', isMenuOpen ? 'bg-gray-200 text-gray-900' : 'text-gray-400')}
                                                        >
                                                            <MoreHorizontal size={16} />
                                                        </button>
                                                    </div>
                                                    {isMenuOpen && (
                                                        <div
                                                            ref={menuRef}
                                                            className="absolute right-full top-0 mt-[-0.5rem] mr-2 w-52 bg-white rounded-lg shadow-xl border border-gray-100 py-1 z-[100] animate-in fade-in zoom-in-95 duration-100 origin-top-right"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            {item.status !== 'archived' && item.status !== 'disposed' && (
                                                                <button
                                                                    onClick={() => openReasonDialog('archive', item, 'Inventory correction')}
                                                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                                >
                                                                    <Archive size={14} /> {t('actions.archive', 'Archive')}
                                                                </button>
                                                            )}
                                                            {(item.status === 'archived' || item.status === 'disposed') && (
                                                                <button
                                                                    onClick={() => handleRestoreItem(item)}
                                                                    className="w-full text-left px-4 py-2 text-sm text-emerald-600 hover:bg-emerald-50 flex items-center gap-2"
                                                                >
                                                                    <RotateCcw size={14} /> {t('actions.restore', 'Restore')}
                                                                </button>
                                                            )}
                                                            {item.status !== 'disposed' && (
                                                                <button
                                                                    onClick={() => openReasonDialog('dispose', item, 'Expired')}
                                                                    className="w-full text-left px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2"
                                                                >
                                                                    <Trash2 size={14} /> {t('actions.dispose', 'Dispose')}
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => openReasonDialog('trash', item, 'Inventory correction')}
                                                                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                                            >
                                                                <Trash2 size={14} /> {t('common.delete')}
                                                            </button>
                                                        </div>
                                                    )}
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
                                        {t('common.loading', 'Loading...')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
                {renderPaginationBar('inventory-pagination-bottom', 'bottom')}
            </div>

            {renderGhsPopup()}

            <ReasonModal
                isOpen={!!reasonDialog}
                title={t('inventory.reason_title', { defaultValue: 'Select a reason' })}
                description={t('inventory.reason_description', { defaultValue: 'This reason will be recorded in the activity log.' })}
                defaultReason={reasonDialog?.defaultReason}
                onCancel={() => {
                    setReasonDialog(null);
                    setActiveMenuId(null);
                }}
                onConfirm={handleReasonConfirm}
                confirmLabel={t('common.confirm', { defaultValue: 'Confirm' })}
            />

            <AddItemModal isOpen={isAddingItem} onClose={() => setIsAddingItem(false)} />
        </div >
    );
};
