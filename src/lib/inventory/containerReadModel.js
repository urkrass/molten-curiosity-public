const INACTIVE_CONTAINER_STATUSES = new Set(['closed', 'declared_waste', 'broken', 'lost']);

const toNumber = (value) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
};

const normalizeNestedItem = (item = null) => {
    if (!item) return null;
    const hazardGroups = Array.isArray(item.hazard_groups) ? item.hazard_groups : [];
    return {
        ...item,
        hazard_groups: hazardGroups,
        hazardTags: Array.isArray(item.hazardTags) ? item.hazardTags : hazardGroups
    };
};

const buildFillState = (currentQuantity, originalQuantity) => {
    if (!originalQuantity || originalQuantity <= 0) {
        return { fillRatio: 0, fillState: 'unknown' };
    }

    const fillRatio = Math.max(0, Math.min(1, currentQuantity / originalQuantity));

    if (fillRatio >= 0.8) return { fillRatio, fillState: 'full' };
    if (fillRatio >= 0.4) return { fillRatio, fillState: 'partial' };
    if (fillRatio >= 0.1) return { fillRatio, fillState: 'low' };
    return { fillRatio, fillState: 'near_empty' };
};

export const isActiveContainerRecord = (container) => {
    if (!container) return false;
    if (container.deleted_at) return false;
    if (container.lifecycle_status !== 'active') return false;
    if (INACTIVE_CONTAINER_STATUSES.has(String(container.container_status || container.status || '').toLowerCase())) {
        return false;
    }
    return toNumber(container.current_quantity ?? container.currentQuantity ?? container.quantity) > 0;
};

export const normalizeContainerReadModel = (row = {}) => {
    const lot = row.lot || {};
    const item = normalizeNestedItem(row.item);
    const location = row.location || null;
    const currentQuantity = toNumber(row.current_quantity ?? lot.quantity);
    const originalQuantity = toNumber(row.original_quantity ?? lot.initial_quantity ?? currentQuantity);
    const lifecycleStatus = lot.lifecycle_status || 'active';
    const internalId = row.internal_id || lot.internal_id || null;
    const lotId = row.lotId || lot.id || row.lot_id || null;
    const locationId = row.location_id || lot.location_id || location?.id || null;
    const containerStatus = row.status || 'stored';
    const labelState = row.label_state || 'verified';
    const { fillRatio, fillState } = buildFillState(currentQuantity, originalQuantity);
    const containerId = row.containerId || row.id;

    return {
        ...row,
        id: lotId || row.id,
        lotId,
        containerId,
        item_id: row.item_id || lot.item_id || item?.id || null,
        itemId: row.item_id || lot.item_id || item?.id || null,
        location_id: locationId,
        locationId,
        quantity: currentQuantity,
        current_quantity: currentQuantity,
        currentQuantity,
        original_quantity: originalQuantity,
        originalQuantity,
        unit: row.unit || lot.unit || item?.unit || null,
        lot_number: lot.lot_number || null,
        lotNumber: lot.lot_number || null,
        internal_id: internalId,
        internalId,
        container_label: internalId || lot.lot_number || row.id,
        containerLabel: internalId || lot.lot_number || row.id,
        expiry_at: lot.expiry_at || null,
        expiryAt: lot.expiry_at || null,
        received_at: lot.received_at || null,
        receivedAt: lot.received_at || null,
        concentration: lot.concentration || null,
        acceptance_status: lot.acceptance_status || null,
        acceptanceStatus: lot.acceptance_status || null,
        lifecycle_status: lifecycleStatus,
        lotLifecycleStatus: lifecycleStatus,
        deleted_at: lot.deleted_at || null,
        deletedAt: lot.deleted_at || null,
        disposition: lot.disposition || null,
        container_status: containerStatus,
        containerStatus,
        label_state: labelState,
        labelState,
        locationName: location?.name || 'Unknown',
        itemName: item?.name || 'Unknown material',
        item,
        location,
        lot,
        fill_ratio: fillRatio,
        fillRatio,
        fill_state: fillState,
        fillState,
        isActiveContainer: false
    };
};

export const filterContainersForView = (containers = [], {
    lifecycleStatus,
    includeArchived = false,
    includeDisposed = false,
    includeTrashed = false,
    onlyTrashed = false
} = {}) => {
    const normalized = containers.map((entry) => {
        const row = normalizeContainerReadModel(entry);
        return {
            ...row,
            isActiveContainer: isActiveContainerRecord(row)
        };
    });

    const statuses = lifecycleStatus
        ? (Array.isArray(lifecycleStatus) ? lifecycleStatus : [lifecycleStatus])
        : ['active', ...(includeArchived ? ['archived'] : []), ...(includeDisposed ? ['disposed'] : [])];

    return normalized.filter((container) => {
        if (onlyTrashed) {
            return Boolean(container.deleted_at);
        }

        if (!includeTrashed && container.deleted_at) {
            return false;
        }

        if (container.lifecycle_status === 'active') {
            return statuses.includes('active') && container.isActiveContainer;
        }

        return statuses.includes(container.lifecycle_status);
    });
};

export const buildItemInventorySummary = (item, containers = []) => {
    const activeContainers = containers.filter((container) => container.itemId === item.id && isActiveContainerRecord(container));
    const totalQuantity = activeContainers.reduce((sum, container) => sum + toNumber(container.quantity), 0);
    const locationMap = new Map();

    activeContainers.forEach((container) => {
        if (container.locationId) {
            locationMap.set(container.locationId, container.locationName || 'Unknown');
        }
    });

    const expiries = activeContainers
        .map((container) => container.expiryAt)
        .filter(Boolean)
        .sort((left, right) => new Date(left) - new Date(right));

    const activeLocationNames = Array.from(locationMap.values());
    const activeLocationIds = Array.from(locationMap.keys());
    const activeContainerCount = activeContainers.length;
    const locationCount = activeLocationNames.length;
    const preferredStorageLabel = item.location || item.location?.name || 'Unassigned';
    const exactLocationLabel = locationCount === 1 ? activeLocationNames[0] : null;

    return {
        ...item,
        quantity: totalQuantity,
        expiry_date: expiries[0] || null,
        low_stock: Number(item.min_stock || 0) > 0 && totalQuantity < Number(item.min_stock || 0),
        activeContainerCount,
        locationCount,
        activeLocationIds,
        activeLocationNames,
        nextExpiryAt: expiries[0] || null,
        preferredStorageLabel,
        exactLocationLabel,
        locationSpreadLabel: locationCount === 0
            ? 'No active containers'
            : locationCount === 1
                ? activeLocationNames[0]
                : `${locationCount} locations`
    };
};

export const decorateItemsWithContainerSummaries = (items = [], containers = []) => {
    return items.map((item) => buildItemInventorySummary(item, containers));
};

export const paginateRows = (rows = [], page = 1, pageSize = 100) => {
    const safePage = Number.isFinite(page) && page > 0 ? page : 1;
    const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 100;
    const from = (safePage - 1) * safePageSize;
    const to = from + safePageSize;

    return {
        data: rows.slice(from, to),
        count: rows.length,
        page: safePage,
        pageSize: safePageSize
    };
};
