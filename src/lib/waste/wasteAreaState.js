import {
  DEFAULT_WASTE_COMPLIANCE_POLICY,
  addDays,
  combineHazards,
  deriveDeadlineState,
  evaluateWasteCompatibility,
  getFillPercent,
  getWasteHazardConflicts,
  normalizeHazards,
  toDate,
} from './compatibility';

export const WASTE_AREA_TYPE_LABELS = {
  local_accumulation: 'Satellite accumulation area',
  central_storage: 'Central accumulation area',
};

export const DEFAULT_WASTE_AREA_POLICY = {
  ...DEFAULT_WASTE_COMPLIANCE_POLICY,
  localWarningPercent: DEFAULT_WASTE_COMPLIANCE_POLICY.satelliteWarningPercent,
  localCriticalPercent: DEFAULT_WASTE_COMPLIANCE_POLICY.satelliteCriticalPercent,
};

const ACTIVE_WASTE_STATUSES = new Set(['open', 'ready_for_pickup', 'picked_up']);

const hasCloseoutEvidence = (record) =>
  Boolean(record?.receipt_reference || record?.certificate_reference);

const normalizeAreaType = (area) => area.area_type || area.areaType || 'local_accumulation';

const getCellId = (container) => container.waste_area_cell_id || container.wasteAreaCellId || null;

const getCellStatus = (cell) => cell.status || 'active';

const getDateValue = (value) => {
  const parsed = toDate(value);
  return parsed ? parsed.toISOString() : null;
};

const formatDate = (value) => {
  const parsed = toDate(value);
  if (!parsed) return 'No date';
  return parsed.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' });
};

const getContentHazards = (container) =>
  (container.contents || []).flatMap((entry) => entry.hazard_groups || entry.hazardGroups || []);

const getContainerHazards = (container) =>
  combineHazards(
    container.hazard_groups || [],
    container.hazardGroups || [],
    getContentHazards(container)
  );

const getContainerLevel = (container) => {
  if (container.currentLevel != null) return Number(container.currentLevel || 0);
  return (container.contents || []).reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
};

const getContainerFirstWasteAt = (container) =>
  container.first_waste_at ||
  container.firstWasteAt ||
  container.accumulationStartDate ||
  container.accumulation_start ||
  (container.contents || []).slice(-1)[0]?.created_at ||
  null;

const getDefaultCell = (area) => ({
  id: `${area.id}:default`,
  waste_area_id: area.id,
  name: 'General accumulation',
  status: area.status || 'active',
  allowed_waste_stream_ids: area.allowed_waste_stream_ids || [],
  allowedWasteStreams: area.allowedWasteStreams || [],
  allowed_hazard_groups: [],
  incompatible_hazard_groups: [],
  max_volume_ml: area.max_volume_ml || 0,
  isSynthetic: true,
  display_order: 0,
});

const normalizeCell = (cell, area) => ({
  ...cell,
  id: cell.id,
  waste_area_id: cell.waste_area_id || cell.wasteAreaId || area.id,
  name: cell.name || 'Compatibility cell',
  status: getCellStatus(cell),
  allowed_waste_stream_ids: cell.allowed_waste_stream_ids || cell.allowedWasteStreamIds || [],
  allowed_hazard_groups: normalizeHazards(cell.allowed_hazard_groups || cell.allowedHazardGroups || []),
  incompatible_hazard_groups: normalizeHazards(cell.incompatible_hazard_groups || cell.incompatibleHazardGroups || []),
  max_volume_ml: Number(cell.max_volume_ml || cell.maxVolumeMl || 0),
  display_order: Number(cell.display_order || cell.displayOrder || 0),
  isSynthetic: Boolean(cell.isSynthetic),
});

const getAreaCells = (area, cells) => {
  const declaredCells = [
    ...(Array.isArray(area.cells) ? area.cells : []),
    ...(Array.isArray(cells) ? cells.filter((cell) => (cell.waste_area_id || cell.wasteAreaId) === area.id) : []),
  ];

  const byId = new Map();
  declaredCells.forEach((cell) => {
    if (!cell?.id || byId.has(cell.id)) return;
    byId.set(cell.id, normalizeCell(cell, area));
  });

  const normalized = Array.from(byId.values()).sort((left, right) => {
    const orderDiff = left.display_order - right.display_order;
    if (orderDiff !== 0) return orderDiff;
    return left.name.localeCompare(right.name);
  });

  return normalized.length > 0 ? normalized : [getDefaultCell(area)];
};

const deriveContainerDeadline = ({ container, areaType, policy, now }) => {
  const firstWasteAt = getContainerFirstWasteAt(container);
  const centralStart =
    container.central_accumulation_start ||
    container.centralAccumulationStart ||
    (areaType === 'central_storage' ? firstWasteAt : null);
  const satelliteExcessAt = container.satellite_excess_at || container.satelliteExcessAt || null;

  if (areaType === 'central_storage') {
    return {
      kind: 'central_disposal',
      label: 'Central disposal',
      ...deriveDeadlineState({
        startDate: centralStart,
        limitDays: policy.centralAccumulationDays,
        warningDays: policy.centralWarningDays,
        now,
      }),
    };
  }

  if (satelliteExcessAt || container.status === 'ready_for_pickup') {
    const startDate = satelliteExcessAt || firstWasteAt || now;
    return {
      kind: 'satellite_transfer',
      label: 'Transfer to central',
      ...deriveDeadlineState({
        startDate,
        limitDays: policy.satelliteTransferDays,
        warningDays: policy.satelliteTransferDays,
        now,
      }),
    };
  }

  return {
    kind: 'satellite_monitor',
    label: 'Monitor satellite area',
    status: firstWasteAt ? 'current' : 'missing',
    startDate: toDate(firstWasteAt),
    deadline: null,
    daysElapsed: firstWasteAt ? deriveDeadlineState({ startDate: firstWasteAt, limitDays: 9999, now }).daysElapsed : null,
    daysRemaining: null,
  };
};

const deriveContainerState = ({ container, area, cell, peerHazards, policy, now }) => {
  const areaType = normalizeAreaType(area);
  const currentLevel = getContainerLevel(container);
  const capacity = Number(container.capacity || 0);
  const hazardGroups = getContainerHazards(container);
  const compatibility = evaluateWasteCompatibility({
    incomingHazards: hazardGroups,
    existingHazards: peerHazards,
    allowedWasteStreamIds: cell.allowed_waste_stream_ids?.length
      ? cell.allowed_waste_stream_ids
      : area.allowed_waste_stream_ids || [],
    wasteStreamId: container.waste_stream_id || null,
    allowedHazardGroups: cell.allowed_hazard_groups,
    incompatibleHazardGroups: cell.incompatible_hazard_groups,
    destinationStatus: area.status === 'blocked' || cell.status === 'blocked' ? 'blocked' : 'active',
  });
  const deadline = deriveContainerDeadline({ container, areaType, policy, now });

  const nextAction =
    compatibility.ok === false
      ? 'Resolve compatibility'
      : areaType === 'local_accumulation' && (container.status === 'ready_for_pickup' || deadline.kind === 'satellite_transfer')
        ? 'Transfer to central'
        : areaType === 'central_storage' && ['warning', 'overdue'].includes(deadline.status)
          ? 'Prepare disposal'
          : container.status === 'picked_up'
            ? 'Attach closeout evidence'
            : 'Continue collection';

  return {
    ...container,
    cellId: cell.id,
    cellName: cell.name,
    currentLevel,
    fillPercent: getFillPercent(currentLevel, capacity),
    hazardGroups,
    firstWasteAt: getDateValue(getContainerFirstWasteAt(container)),
    centralAccumulationStart: getDateValue(container.central_accumulation_start || container.centralAccumulationStart),
    satelliteExcessAt: getDateValue(container.satellite_excess_at || container.satelliteExcessAt),
    deadline,
    compatibility,
    nextAction,
  };
};

const deriveCellState = ({ cell, containers, area, policy, now }) => {
  const activeContainers = containers.filter((container) => ACTIVE_WASTE_STATUSES.has(container.status));
  const loadMl = activeContainers.reduce((sum, container) => sum + getContainerLevel(container), 0);
  const maxVolumeMl = Number(cell.max_volume_ml || area.max_volume_ml || 0);
  const rawContainers = activeContainers.map((container) => ({
    ...container,
    hazardGroups: getContainerHazards(container),
  }));

  const pairConflicts = [];
  for (let i = 0; i < rawContainers.length; i += 1) {
    for (let j = i + 1; j < rawContainers.length; j += 1) {
      getWasteHazardConflicts(rawContainers[i].hazardGroups, rawContainers[j].hazardGroups).forEach((conflict) => {
        pairConflicts.push({
          ...conflict,
          leftContainerId: rawContainers[i].id,
          leftContainerLabel: rawContainers[i].label,
          rightContainerId: rawContainers[j].id,
          rightContainerLabel: rawContainers[j].label,
        });
      });
    }
  }

  const pairConflictsByContainer = new Map();
  pairConflicts.forEach((conflict) => {
    [conflict.leftContainerId, conflict.rightContainerId].forEach((id) => {
      const current = pairConflictsByContainer.get(id) || [];
      current.push(conflict);
      pairConflictsByContainer.set(id, current);
    });
  });

  const enrichedContainers = activeContainers.map((container) => {
    const peerHazards = activeContainers
      .filter((peer) => peer.id !== container.id)
      .flatMap((peer) => getContainerHazards(peer));
    const enriched = deriveContainerState({ container, area, cell, peerHazards, policy, now });
    const pairMessages = (pairConflictsByContainer.get(container.id) || []).map((conflict) => conflict.message);

    return {
      ...enriched,
      compatibility: {
        ...enriched.compatibility,
        ok: enriched.compatibility.ok && pairMessages.length === 0,
        blockers: Array.from(new Set([...enriched.compatibility.blockers, ...pairMessages])),
        message: pairMessages[0] || enriched.compatibility.message,
      },
    };
  });

  const hazardGroups = combineHazards(enrichedContainers.flatMap((container) => container.hazardGroups));
  const compatibilityConflictCount = enrichedContainers.filter((container) => !container.compatibility.ok).length;
  const tone =
    cell.status === 'blocked' || compatibilityConflictCount > 0
      ? 'danger'
      : getFillPercent(loadMl, maxVolumeMl) >= policy.satelliteWarningPercent
        ? 'warning'
        : 'healthy';

  return {
    ...cell,
    containers: enrichedContainers,
    activeContainers: enrichedContainers,
    loadMl,
    maxVolumeMl,
    loadPercent: getFillPercent(loadMl, maxVolumeMl),
    hazardGroups,
    pairConflicts,
    compatibilityConflictCount,
    tone,
  };
};

export const getWasteAreaTypeLabel = (areaType) =>
  WASTE_AREA_TYPE_LABELS[areaType] || 'Waste area';

export const getWasteAreaTone = (state) => {
  if (state.status === 'blocked') return 'danger';
  if (state.compatibilityConflictCount > 0) return 'danger';
  if (state.areaType === 'central_storage' && state.inspectionStatus === 'overdue') return 'danger';
  if (state.transferRequired || state.hasAwaitingEvidence || state.deadlinePressureCount > 0) return 'warning';
  return 'healthy';
};

export const deriveWasteAreas = ({
  wasteAreas = [],
  bins = [],
  cells = [],
  now = new Date(),
  policy = DEFAULT_WASTE_AREA_POLICY,
} = {}) =>
  wasteAreas.map((area) => {
    const areaType = normalizeAreaType(area);
    const areaCells = getAreaCells(area, cells);
    const containers = bins.filter((bin) => bin.waste_area_id === area.id);
    const unassignedContainers = containers.filter((bin) => !getCellId(bin));

    const cellStates = areaCells.map((cell) => {
      const cellContainers = cell.isSynthetic
        ? unassignedContainers.length > 0 ? unassignedContainers : containers
        : containers.filter((bin) => getCellId(bin) === cell.id);

      return deriveCellState({ cell, containers: cellContainers, area, policy, now });
    });

    const cellContainerIds = new Set(cellStates.flatMap((cell) => cell.containers.map((container) => container.id)));
    const orphanedContainers = containers.filter((container) => !cellContainerIds.has(container.id));
    const defaultCell = cellStates[0] || deriveCellState({ cell: getDefaultCell(area), containers: [], area, policy, now });
    const cellsWithOrphans = orphanedContainers.length
      ? [
          ...cellStates,
          deriveCellState({
            cell: { ...getDefaultCell(area), name: 'Unassigned containers', id: `${area.id}:unassigned` },
            containers: orphanedContainers,
            area,
            policy,
            now,
          }),
        ]
      : cellStates;

    const activeContainers = cellsWithOrphans.flatMap((cell) => cell.activeContainers);
    const currentLoadMl = activeContainers.reduce((sum, container) => sum + Number(container.currentLevel || 0), 0);
    const loadPercent = getFillPercent(currentLoadMl, area.max_volume_ml);
    const latestInspection = (area.inspections || [])[0] || null;
    const nextInspectionDue =
      areaType === 'central_storage'
        ? toDate(latestInspection?.next_due_date) ||
          addDays(latestInspection?.inspected_at || area.created_at, area.inspection_frequency_days)
        : null;
    const daysToInspection = nextInspectionDue
      ? Math.ceil((nextInspectionDue.getTime() - toDate(now).getTime()) / (1000 * 60 * 60 * 24))
      : null;

    let inspectionStatus = 'not_required';
    if (areaType === 'central_storage') {
      if (!nextInspectionDue) {
        inspectionStatus = 'due';
      } else if (daysToInspection < 0) {
        inspectionStatus = 'overdue';
      } else if (daysToInspection <= policy.centralInspectionWarningDays) {
        inspectionStatus = 'due';
      } else {
        inspectionStatus = 'current';
      }
    }

    const compatibilityConflictCount = cellsWithOrphans.reduce(
      (sum, cell) => sum + Number(cell.compatibilityConflictCount || 0),
      0
    );
    const deadlinePressureCount = activeContainers.filter((container) =>
      ['warning', 'overdue'].includes(container.deadline.status)
    ).length;
    const transferRequired =
      areaType === 'local_accumulation' &&
      (loadPercent >= policy.localCriticalPercent ||
        activeContainers.some((bin) => bin.status === 'ready_for_pickup') ||
        activeContainers.some((bin) => bin.deadline.kind === 'satellite_transfer'));
    const warningLoad =
      areaType === 'local_accumulation' &&
      loadPercent >= policy.localWarningPercent &&
      loadPercent < policy.localCriticalPercent;
    const hasAwaitingEvidence =
      areaType === 'central_storage' &&
      containers.some(
        (bin) =>
          bin.status === 'picked_up' ||
          (bin.status === 'closed' && !hasCloseoutEvidence(bin.disposalRecord))
      );

    return {
      ...area,
      areaType,
      typeLabel: getWasteAreaTypeLabel(areaType),
      cells: cellsWithOrphans,
      defaultCell,
      containers,
      activeContainers,
      currentLoadMl,
      loadPercent,
      latestInspection,
      nextInspectionDue,
      nextInspectionLabel: formatDate(nextInspectionDue),
      inspectionStatus,
      transferRequired,
      warningLoad,
      hasAwaitingEvidence,
      compatibilityConflictCount,
      deadlinePressureCount,
      hazardGroups: combineHazards(cellsWithOrphans.flatMap((cell) => cell.hazardGroups)),
      tone: getWasteAreaTone({
        ...area,
        areaType,
        inspectionStatus,
        transferRequired,
        hasAwaitingEvidence,
        compatibilityConflictCount,
        deadlinePressureCount,
      }),
    };
  });

export const deriveWasteAreaComplianceState = ({
  wasteAreas = [],
  bins = [],
  cells = [],
  manifests = [],
  policy = DEFAULT_WASTE_AREA_POLICY,
  now = new Date(),
} = {}) => {
  const areas = deriveWasteAreas({ wasteAreas, bins, cells, policy, now });
  const centralAreas = areas.filter((area) => area.areaType === 'central_storage');
  const centralTarget = centralAreas.find((area) => area.status === 'active') || null;
  const openManifests = manifests.filter((manifest) => manifest.status !== 'closed');

  const localAreasOverThreshold = areas.filter(
    (area) => area.areaType === 'local_accumulation' && area.loadPercent >= policy.localCriticalPercent
  );
  const localAreasNeedingTransfer = areas.filter(
    (area) => area.areaType === 'local_accumulation' && area.transferRequired
  );
  const centralAreasInspectionDue = areas.filter(
    (area) => area.areaType === 'central_storage' && ['due', 'overdue'].includes(area.inspectionStatus)
  );
  const centralContainersAwaitingCloseout = bins.filter((bin) => {
    const area = areas.find((entry) => entry.id === bin.waste_area_id);
    if (!area || area.areaType !== 'central_storage') return false;

    return (
      bin.status === 'picked_up' ||
      (bin.status === 'closed' &&
        (!bin.disposalRecord?.receipt_reference || !bin.disposalRecord?.certificate_reference))
    );
  });
  const blockedAreas = areas.filter((area) => area.status === 'blocked');
  const incompatibleContainers = areas.flatMap((area) =>
    area.activeContainers
      .filter((container) => !container.compatibility.ok)
      .map((container) => ({ area, container }))
  );

  const transferRows = areas
    .filter((area) => area.areaType === 'local_accumulation')
    .flatMap((area) =>
      area.activeContainers
        .filter((bin) => area.transferRequired || bin.status === 'ready_for_pickup')
        .slice(0, 4)
        .map((bin) => ({
          id: `transfer-${bin.id}`,
          title: bin.label,
          subtitle: `${area.name} | ${bin.wasteStreamName || 'Unclassified'} | ${area.loadPercent}% of satellite capacity`,
          statusLabel: 'Transfer to central',
          tone: bin.deadline.status === 'overdue' || area.loadPercent >= policy.localCriticalPercent ? 'danger' : 'warning',
          actionLabel: centralTarget ? 'Transfer now' : 'View details',
          actionKind: centralTarget ? 'transfer_to_central' : 'view_details',
          containerId: bin.id,
          areaId: area.id,
          targetAreaId: centralTarget?.id || null,
          targetCellId: centralTarget?.cells?.find((cell) => cell.status === 'active' && !cell.isSynthetic)?.id || null,
        }))
    )
    .slice(0, 4);

  const inspectionRows = centralAreasInspectionDue.slice(0, 4).map((area) => ({
    id: `inspection-${area.id}`,
    title: area.name,
    subtitle:
      area.inspectionStatus === 'overdue'
        ? 'Central accumulation inspection is overdue.'
        : 'Central accumulation inspection is due soon.',
    statusLabel: area.inspectionStatus === 'overdue' ? 'Overdue' : 'Due',
    tone: area.inspectionStatus === 'overdue' ? 'danger' : 'warning',
    actionLabel: 'Record inspection',
    actionKind: 'record_inspection',
    areaId: area.id,
  }));

  const blockedRows = blockedAreas.slice(0, 4).map((area) => ({
    id: `blocked-${area.id}`,
    title: area.name,
    subtitle: `${area.typeLabel} is blocked and cannot accept new containers.`,
    statusLabel: 'Blocked',
    tone: 'danger',
    actionLabel: 'View area',
    actionKind: 'view_area',
    areaId: area.id,
  }));

  const compatibilityRows = incompatibleContainers.slice(0, 4).map(({ area, container }) => ({
    id: `compatibility-${container.id}`,
    title: container.label,
    subtitle: `${area.name} | ${container.compatibility.message}`,
    statusLabel: 'Incompatible',
    tone: 'danger',
    actionLabel: 'View area',
    actionKind: 'view_area',
    containerId: container.id,
    areaId: area.id,
  }));

  const closeoutRows = centralContainersAwaitingCloseout.slice(0, 4).map((bin) => {
    const area = areas.find((entry) => entry.id === bin.waste_area_id);
    const missingManifest =
      bin.status === 'ready_for_pickup' &&
      !openManifests.some((manifest) => {
        const ids = Array.isArray(manifest.containers) ? manifest.containers : [];
        return ids.includes(bin.id);
      });

    return {
      id: `closeout-${bin.id}`,
      title: bin.label,
      subtitle: missingManifest
        ? `${area?.name || 'Central accumulation'} | ready for pickup but missing manifest.`
        : `${area?.name || 'Central accumulation'} | awaiting closeout evidence.`,
      statusLabel: missingManifest ? 'Manifest needed' : 'Awaiting evidence',
      tone: 'warning',
      actionLabel: missingManifest ? 'Prepare manifest' : 'Attach evidence',
      actionKind: missingManifest ? 'prepare_manifest' : 'attach_evidence',
      containerId: bin.id,
      areaId: area?.id || null,
    };
  });

  return {
    policy,
    areas,
    centralTarget,
    summary: {
      localAreasOverThreshold: localAreasOverThreshold.length,
      localAreasNeedingTransfer: localAreasNeedingTransfer.length,
      centralAreasInspectionDue: centralAreasInspectionDue.length,
      centralContainersAwaitingCloseout: centralContainersAwaitingCloseout.length,
      blockedAreas: blockedAreas.length,
      openManifests: openManifests.length,
      compatibilityConflicts: incompatibleContainers.length,
      deadlinePressure: areas.reduce((sum, area) => sum + area.deadlinePressureCount, 0),
    },
    queues: {
      compatibility: compatibilityRows,
      transferToCentral: transferRows,
      inspectionDue: inspectionRows,
      blockedAreas: blockedRows,
      awaitingCloseout: closeoutRows,
    },
  };
};

export const deriveWasteAreaDashboardState = deriveWasteAreaComplianceState;
