const DEFAULT_POLICY = {
  label: 'RCRA-aligned internal policy',
  overdueDays: 90,
  warningDays: 75,
  criticalFillPercent: 95,
  warningFillPercent: 80,
};

const ACTIVE_CONTAINER_STATUSES = new Set(['open', 'ready_for_pickup', 'picked_up']);

const formatDate = (value) => {
  if (!value) return 'No date recorded';
  return new Date(value).toLocaleDateString('en-GB');
};

const getDaysAccumulating = (startDate, now = new Date()) => {
  if (!startDate) return 0;
  const start = new Date(startDate);
  const diffTime = Math.abs(now - start);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getFillPercent = (currentLevel, capacity) => {
  if (!capacity) return 0;
  return Math.round((Number(currentLevel || 0) / Number(capacity || 1)) * 100);
};

const hasCloseoutEvidence = (record) => Boolean(record?.receipt_reference || record?.certificate_reference);

const toneForIssue = (severity) => {
  if (severity === 'critical') return 'danger';
  if (severity === 'warning') return 'warning';
  return 'neutral';
};

const getManifestGroup = (manifest, relatedContainers) => {
  if (manifest.status === 'closed') return 'closed';
  if (manifest.status === 'draft') return 'draft';

  const awaitingEvidence = relatedContainers.some(
    (container) =>
      container.status === 'picked_up' ||
      (container.status === 'closed' && !hasCloseoutEvidence(container.disposalRecord))
  );

  if (awaitingEvidence) return 'awaiting_return_evidence';

  const allClosed = relatedContainers.length > 0 && relatedContainers.every((container) => container.status === 'closed');
  if (allClosed) return 'closed';

  return 'open';
};

const pickIssue = (container, policy) => {
  const hasEntries = Number(container.currentLevel || 0) > 0 || (container.contents?.length || 0) > 0;
  const daysAccumulating = getDaysAccumulating(container.accumulationStartDate);
  const fillPercent = getFillPercent(container.currentLevel, container.capacity);
  const missingClassification = !container.waste_stream_id || !container.wasteStreamName || !container.hazardClassification;
  const missingLocation = ACTIVE_CONTAINER_STATUSES.has(container.status) && !container.approved_location_id;
  const missingAccumulation = hasEntries && !container.accumulationStartDate;
  const unresolvedFindings = container.findings?.length || 0;
  const partialEvidence =
    container.status === 'closed' &&
    container.disposalRecord &&
    (!container.disposalRecord.receipt_reference || !container.disposalRecord.certificate_reference);
  const missingEvidence = container.status === 'picked_up' && !container.disposalRecord;
  const fillSeverity =
    fillPercent >= policy.criticalFillPercent
      ? 'critical'
      : fillPercent >= policy.warningFillPercent
        ? 'warning'
        : 'healthy';
  const accumulationSeverity =
    missingAccumulation
      ? 'invalid'
      : daysAccumulating >= policy.overdueDays
        ? 'critical'
        : daysAccumulating >= policy.warningDays
          ? 'warning'
          : 'healthy';

  const classificationStatus = missingClassification ? 'needs_review' : 'classified';
  const evidenceStatus = missingEvidence ? 'missing' : partialEvidence ? 'partial' : 'complete';

  const priorityIssues = [
    missingClassification && {
      key: 'classification',
      severity: 'critical',
      title: container.label,
      subtitle: 'Unclassified waste container. Assign a waste stream and hazard class.',
      actionLabel: 'Classify container',
      actionKind: 'view_details',
    },
    missingLocation && {
      key: 'location',
      severity: 'critical',
      title: container.label,
      subtitle: 'Approved waste location is missing.',
      actionLabel: 'Review location',
      actionKind: 'view_details',
    },
    unresolvedFindings > 0 && {
      key: 'finding',
      severity: 'critical',
      title: container.label,
      subtitle: `${unresolvedFindings} unresolved storage finding${unresolvedFindings !== 1 ? 's' : ''}.`,
      actionLabel: 'View details',
      actionKind: 'view_details',
    },
    missingAccumulation && {
      key: 'accumulation',
      severity: 'critical',
      title: container.label,
      subtitle: 'Waste entries exist without an accumulation start date.',
      actionLabel: 'Review accumulation',
      actionKind: 'view_details',
    },
    accumulationSeverity === 'critical' && {
      key: 'overdue',
      severity: 'critical',
      title: container.label,
      subtitle: `${daysAccumulating} days accumulating. Over internal limit.`,
      actionLabel: 'Review accumulation',
      actionKind: 'view_details',
    },
    fillSeverity === 'critical' && {
      key: 'capacity',
      severity: 'warning',
      title: container.label,
      subtitle: `${fillPercent}% full. Container is nearing maximum capacity.`,
      actionLabel: 'Review accumulation',
      actionKind: 'view_details',
    },
  ].filter(Boolean);

  return {
    container,
    hasEntries,
    daysAccumulating,
    fillPercent,
    fillSeverity,
    accumulationSeverity,
    classificationStatus,
    evidenceStatus,
    missingEvidence,
    partialEvidence,
    missingClassification,
    missingLocation,
    missingAccumulation,
    unresolvedFindings,
    issue: priorityIssues[0] || null,
  };
};

export const deriveWasteDashboardState = ({ bins = [], manifests = [], policy = DEFAULT_POLICY } = {}) => {
  const containerStates = bins.map((container) => pickIssue(container, policy));
  const containerById = new Map(containerStates.map((state) => [state.container.id, state]));

  const manifestStates = manifests.map((manifest) => {
    const relatedContainers = (manifest.containers || [])
      .map((containerId) => containerById.get(containerId))
      .filter(Boolean);
    const group = getManifestGroup(manifest, relatedContainers.map((entry) => entry.container));
    const missingEvidence = relatedContainers.some(
      (entry) => entry.missingEvidence || entry.partialEvidence
    );

    return {
      ...manifest,
      group,
      relatedContainers,
      missingEvidence,
    };
  });

  const manifestsByContainerId = new Map();
  manifestStates.forEach((manifest) => {
    (manifest.containers || []).forEach((containerId) => {
      manifestsByContainerId.set(containerId, manifest);
    });
  });

  const criticalContainers = containerStates.filter((entry) => entry.issue).length;
  const readyForPickup = containerStates.filter((entry) => entry.container.status === 'ready_for_pickup').length;
  const awaitingEvidence = containerStates.filter((entry) => entry.evidenceStatus !== 'complete').length;
  const openManifests = manifestStates.filter((manifest) => manifest.group !== 'closed').length;

  const needsActionRows = containerStates
    .filter((entry) => entry.issue)
    .sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, neutral: 2 };
      return severityOrder[a.issue.severity] - severityOrder[b.issue.severity];
    })
    .slice(0, 3)
    .map((entry) => ({
      id: `need-${entry.container.id}`,
      title: entry.issue.title,
      subtitle: entry.issue.subtitle,
      tone: toneForIssue(entry.issue.severity),
      statusLabel: entry.issue.key === 'classification' ? 'Needs review' : 'Action now',
      actionLabel: entry.issue.actionLabel,
      actionKind: entry.issue.actionKind,
      containerId: entry.container.id,
    }));

  const pickupRows = [
    ...containerStates
      .filter((entry) => entry.container.status === 'ready_for_pickup' && !manifestsByContainerId.has(entry.container.id))
      .map((entry) => ({
        id: `pickup-${entry.container.id}`,
        title: entry.container.label,
        subtitle: 'Ready for pickup, but no manifest is attached yet.',
        tone: 'warning',
        statusLabel: 'Manifest needed',
        actionLabel: 'Prepare manifest',
        actionKind: 'prepare_manifest',
        containerId: entry.container.id,
      })),
    ...manifestStates
      .filter((manifest) => manifest.group !== 'closed')
      .slice(0, 2)
      .map((manifest) => {
        const firstContainer = manifest.relatedContainers[0]?.container || null;
        return {
          id: `manifest-${manifest.id}`,
          title: manifest.manifestNumber,
          subtitle: `${manifest.relatedContainers.length} container${manifest.relatedContainers.length !== 1 ? 's' : ''} • pickup ${formatDate(manifest.pickupDate)}`,
          tone: manifest.group === 'awaiting_return_evidence' ? 'warning' : 'neutral',
          statusLabel:
            manifest.group === 'draft'
              ? 'Draft'
              : manifest.group === 'awaiting_return_evidence'
                ? 'Awaiting evidence'
                : 'In transit',
          actionLabel: manifest.group === 'awaiting_return_evidence' ? 'Attach evidence' : 'Prepare manifest',
          actionKind: manifest.group === 'awaiting_return_evidence' ? 'attach_evidence' : 'prepare_manifest',
          containerId: firstContainer?.id || null,
        };
      }),
  ].slice(0, 3);

  const evidenceRows = [
    ...containerStates
      .filter((entry) => entry.missingEvidence)
      .map((entry) => ({
        id: `evidence-open-${entry.container.id}`,
        title: entry.container.label,
        subtitle: 'Picked up and awaiting closeout evidence.',
        tone: 'warning',
        statusLabel: 'Evidence needed',
        actionLabel: 'Attach evidence',
        actionKind: 'attach_evidence',
        containerId: entry.container.id,
      })),
    ...containerStates
      .filter((entry) => entry.partialEvidence)
      .map((entry) => ({
        id: `evidence-partial-${entry.container.id}`,
        title: entry.container.label,
        subtitle: 'Closure exists, but receipt or certificate reference is missing.',
        tone: 'warning',
        statusLabel: 'Incomplete closeout',
        actionLabel: 'Attach evidence',
        actionKind: 'attach_evidence',
        containerId: entry.container.id,
      })),
  ].slice(0, 3);

  const recentRows = [
    ...containerStates
      .filter((entry) => entry.container.closed_at)
      .sort((a, b) => new Date(b.container.closed_at) - new Date(a.container.closed_at))
      .slice(0, 2)
      .map((entry) => ({
        id: `recent-container-${entry.container.id}`,
        title: entry.container.label,
        subtitle: `Closed ${formatDate(entry.container.closed_at)}.`,
        tone: 'neutral',
        statusLabel: 'Closure',
        actionLabel: 'View details',
        actionKind: 'view_details',
        containerId: entry.container.id,
      })),
    ...manifestStates
      .filter((manifest) => manifest.group === 'closed')
      .slice(0, 1)
      .map((manifest) => ({
        id: `recent-manifest-${manifest.id}`,
        title: manifest.manifestNumber,
        subtitle: `Manifest closed for ${manifest.relatedContainers.length} container${manifest.relatedContainers.length !== 1 ? 's' : ''}.`,
        tone: 'neutral',
        statusLabel: 'Manifest',
        actionLabel: 'View details',
        actionKind: 'view_details',
        containerId: manifest.relatedContainers[0]?.container.id || null,
      })),
    ...manifestStates
      .filter((manifest) => manifest.group !== 'closed')
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 1)
      .map((manifest) => ({
        id: `recent-open-manifest-${manifest.id}`,
        title: manifest.manifestNumber,
        subtitle: `Manifest opened ${formatDate(manifest.createdAt)} for ${manifest.relatedContainers.length} container${manifest.relatedContainers.length !== 1 ? 's' : ''}.`,
        tone: 'neutral',
        statusLabel: 'Manifest',
        actionLabel: manifest.group === 'awaiting_return_evidence' ? 'Attach evidence' : 'Prepare manifest',
        actionKind: manifest.group === 'awaiting_return_evidence' ? 'attach_evidence' : 'prepare_manifest',
        containerId: manifest.relatedContainers[0]?.container.id || null,
      })),
  ].slice(0, 3);

  const section = (title, rows, quietLabel) => ({
    title,
    count: rows.length,
    rows,
    quietLabel,
  });

  return {
    policy,
    summary: {
      criticalContainers,
      readyForPickup,
      awaitingEvidence,
      openManifests,
    },
    status:
      criticalContainers > 0 || awaitingEvidence > 0
        ? {
            title: 'Needs review',
            subtitle: 'One or more waste routes need intervention before closure.',
            tone: 'warning',
          }
        : {
            title: 'Bench is calm',
            subtitle: 'Waste routes are controlled and no urgent exceptions are open right now.',
            tone: 'healthy',
          },
    sections: {
      needsActionNow: section('Needs action now', needsActionRows, 'No waste containers need immediate intervention.'),
      pickupAndTransport: section('Pickup and transport', pickupRows, 'No pickup or manifest actions are waiting.'),
      evidenceAndCloseout: section('Evidence and closeout', evidenceRows, 'No closeout evidence gaps are open.'),
      recentActivity: section('Recent activity', recentRows, 'No recent waste activity is waiting for review.'),
    },
  };
};

export { DEFAULT_POLICY, getDaysAccumulating, getFillPercent };
