const ACTIVE_WASTE_STATUSES = new Set(['open', 'ready_for_pickup', 'picked_up']);
const ACTIVE_STORAGE_STATUSES = new Set(['stored', 'labeled']);
const ACTIVE_USE_STATUSES = new Set(['issued', 'returned']);
const INCOMING_CONTAINER_STATUSES = new Set(['received', 'quarantined']);

const normalizeStatus = (value) => String(value || '').trim().toLowerCase();

const byMostRecent = (left, right) => {
    const leftTime = new Date(left.updated_at || left.created_at || 0).getTime();
    const rightTime = new Date(right.updated_at || right.created_at || 0).getTime();
    return rightTime - leftTime;
};

const countSeverity = (findings = [], severity) => findings.filter((finding) => finding.severity === severity).length;

const groupFindings = (findings = []) => {
    const byContainerId = new Map();
    const byWasteContainerId = new Map();

    findings.forEach((finding) => {
        if (finding.container_id) {
            if (!byContainerId.has(finding.container_id)) {
                byContainerId.set(finding.container_id, []);
            }
            byContainerId.get(finding.container_id).push(finding);
        }

        if (finding.waste_container_id) {
            if (!byWasteContainerId.has(finding.waste_container_id)) {
                byWasteContainerId.set(finding.waste_container_id, []);
            }
            byWasteContainerId.get(finding.waste_container_id).push(finding);
        }
    });

    return { byContainerId, byWasteContainerId };
};

const uniqueById = (rows = []) => {
    const seen = new Set();
    return rows.filter((row) => {
        if (!row?.id || seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
    });
};

export const deriveMaterialsBoards = ({
    items = [],
    lots = [],
    materialContainers = [],
    wasteContainers = [],
    storageFindings = [],
    wasteDisposalRecords = []
} = {}) => {
    const { byContainerId, byWasteContainerId } = groupFindings(storageFindings.filter((finding) => finding.status !== 'resolved'));
    const disposalByContainerId = new Map(wasteDisposalRecords.map((record) => [record.waste_container_id, record]));

    const containersWithFindings = materialContainers.map((container) => ({
        ...container,
        findings: byContainerId.get(container.id) || []
    }));

    const wasteWithFindings = wasteContainers.map((container) => ({
        ...container,
        findings: byWasteContainerId.get(container.id) || [],
        disposalRecord: disposalByContainerId.get(container.id) || null
    }));

    const incomingLots = lots.filter((lot) => {
        const acceptanceStatus = normalizeStatus(lot.acceptance_status);
        if (acceptanceStatus === 'received' || acceptanceStatus === 'quarantined') {
            return true;
        }

        return containersWithFindings.some((container) => (
            container.lot_id === lot.id && INCOMING_CONTAINER_STATUSES.has(normalizeStatus(container.status))
        ));
    }).sort(byMostRecent);

    const inStorage = containersWithFindings.filter((container) => (
        ACTIVE_STORAGE_STATUSES.has(normalizeStatus(container.status))
    )).sort(byMostRecent);

    const inUse = containersWithFindings.filter((container) => (
        ACTIVE_USE_STATUSES.has(normalizeStatus(container.status)) || Boolean(container.session_id)
    )).sort(byMostRecent);

    const wastePending = wasteWithFindings.filter((container) => (
        ACTIVE_WASTE_STATUSES.has(normalizeStatus(container.status))
    )).sort(byMostRecent);

    const closed = uniqueById([
        ...containersWithFindings.filter((container) => (
            ['declared_waste', 'closed', 'broken', 'lost'].includes(normalizeStatus(container.status))
        )),
        ...wasteWithFindings.filter((container) => normalizeStatus(container.status) === 'closed')
    ]).sort(byMostRecent);

    const itemsWithSds = items.filter((item) => Boolean(String(item.sds_url || '').trim())).length;
    const unlabeledCount = containersWithFindings.filter((container) => normalizeStatus(container.label_state) !== 'verified').length;
    const overdueWasteCount = wastePending.filter((container) => {
        if (!container.accumulation_start && !container.accumulationStartDate) return true;
        const start = new Date(container.accumulation_start || container.accumulationStartDate);
        if (Number.isNaN(start.getTime())) return true;
        const ageMs = Date.now() - start.getTime();
        return ageMs > 90 * 24 * 60 * 60 * 1000;
    }).length;

    return {
        boards: {
            incoming: incomingLots,
            inStorage,
            inUse,
            wastePending,
            closed
        },
        metrics: {
            totalMaterials: items.length,
            activeContainers: containersWithFindings.filter((container) => normalizeStatus(container.status) !== 'closed').length,
            currentSdsRate: items.length > 0 ? Math.round((itemsWithSds / items.length) * 100) : 100,
            unlabeledCount,
            openFindings: storageFindings.filter((finding) => finding.status !== 'resolved').length,
            highSeverityFindings: countSeverity(storageFindings.filter((finding) => finding.status !== 'resolved'), 'high'),
            overdueWasteCount,
            wastePendingCount: wastePending.length
        }
    };
};
