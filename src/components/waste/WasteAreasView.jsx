import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  FlaskConical,
  Layers3,
  Map as MapIcon,
  Plus,
  RefreshCcw,
  SlidersHorizontal,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { WasteAreaScene } from '../3d/WasteAreaScene';
import { WasteVesselPreview } from '../3d/WasteVesselPreview';
import { useWaste } from '../../context/WasteContext';
import { useInventory } from '../../context/InventoryContext';
import { useAuth } from '../../context/AuthContext';
import { deriveWasteAreaComplianceState, getWasteAreaTypeLabel } from '../../lib/waste/wasteAreaState';
import { WASTE_HAZARD_RULES, combineHazards, evaluateWasteCompatibility, getFillPercent, normalizeHazards } from '../../lib/waste/compatibility';

const toneClasses = {
  healthy: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-red-200 bg-red-50 text-red-800',
  neutral: 'border-slate-200 bg-slate-50 text-slate-700',
};

const groupLabels = {
  local_accumulation: 'Satellite',
  central_storage: 'Central',
};

const quickHazards = ['flammable', 'oxidizer', 'acid', 'base', 'corrosive'];

const splitList = (value) =>
  String(value || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

const formatDate = (value) => {
  if (!value) return 'No date';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'No date';
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDeadline = (deadline) => {
  if (!deadline?.deadline) return 'No deadline';
  const label = formatDate(deadline.deadline);
  if (deadline.status === 'overdue') return `${label} - overdue`;
  if (deadline.daysRemaining != null) return `${label} - ${deadline.daysRemaining} day(s) left`;
  return label;
};

const formatVolume = (value) => `${Number(value || 0).toLocaleString()} mL`;

const formatWasteFillError = (error) => {
  const message = error?.message || String(error || '');
  if (/waste_area_cell_id/i.test(message) && /schema cache/i.test(message)) {
    return 'This local database is missing the waste cell link column. The bottle was retried without a cell link; refresh migrations when convenient.';
  }
  return message || 'Could not add waste to this bottle.';
};

const streamName = (streamById, id) => streamById.get(id)?.name || 'Unknown stream';

const statusTone = (tone) => toneClasses[tone] || toneClasses.neutral;

const compactAreaTypeLabel = (type) => (type === 'central_storage' ? 'Central area' : 'Satellite area');

const displayAreaName = (area) =>
  String(area?.name || 'Waste area').replace(/local hazardous waste station/gi, 'Satellite accumulation area');

const getAreaPrimaryAction = (area) => {
  if (!area) return null;
  if (area.status === 'blocked') return { label: 'Area blocked', tone: 'danger', icon: ShieldAlert };
  if (area.compatibilityConflictCount > 0) return { label: 'Resolve compatibility conflict', tone: 'danger', icon: AlertTriangle };
  if (area.transferRequired) return { label: 'Transfer satellite waste to central', tone: 'warning', icon: RefreshCcw };
  if (area.areaType === 'central_storage' && ['due', 'overdue'].includes(area.inspectionStatus)) {
    return { label: 'Record central inspection', tone: area.inspectionStatus === 'overdue' ? 'danger' : 'warning', icon: ClipboardCheck };
  }
  if (area.deadlinePressureCount > 0) return { label: 'Prepare disposal action', tone: 'warning', icon: Trash2 };
  return { label: 'Compatible and current', tone: 'healthy', icon: CheckCircle2 };
};

const PillList = ({ values, empty = 'Any', tone = 'neutral' }) => {
  const list = Array.from(new Set((values || []).filter(Boolean)));
  if (!list.length) return <span className="text-sm text-slate-500">{empty}</span>;

  return (
    <div className="flex flex-wrap gap-2">
      {list.map((value) => (
        <span
          key={value}
          className={clsx(
            'rounded-full border px-2.5 py-1 text-xs font-semibold',
            tone === 'danger' ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-white text-slate-700'
          )}
        >
          {value}
        </span>
      ))}
    </div>
  );
};

const getContainerStatusTone = (container, area) => {
  if (area?.status === 'blocked' || container?.compatibility?.ok === false) return 'danger';
  if (container?.deadline?.status === 'overdue' || container?.fillPercent >= 95) return 'danger';
  if (container?.deadline?.status === 'warning' || container?.fillPercent >= 80 || container?.status === 'ready_for_pickup') return 'warning';
  return 'healthy';
};

const getContainerShapeLabel = (container) => {
  const type = String(container?.container_type || container?.containerType || '').toLowerCase();
  if (type.includes('drum')) return 'Drum';
  if (type.includes('carboy')) return 'Carboy';
  if (type.includes('bottle') || type.includes('jar')) return 'Bottle';
  if (type.includes('box')) return 'Box';
  if (type.includes('bag')) return 'Bag';
  if (Number(container?.capacity || 0) >= 8000) return 'Drum';
  if (Number(container?.capacity || 0) >= 3000) return 'Carboy';
  return 'Bottle';
};

const ContainerGlyph = ({ container, area, selected = false }) => {
  const tone = getContainerStatusTone(container, area);
  const fill = Math.min(100, Math.max(0, Number(container?.fillPercent || 0)));
  const isBox = ['Box', 'Bag'].includes(getContainerShapeLabel(container));
  const fillClass = tone === 'danger' ? 'bg-red-500' : tone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500';
  const borderClass = tone === 'danger' ? 'border-red-400' : tone === 'warning' ? 'border-amber-400' : 'border-emerald-500';

  return (
    <div className={clsx('flex h-14 w-14 shrink-0 items-end justify-center rounded-2xl bg-slate-50', selected && 'ring-2 ring-blue-500 ring-offset-2')}>
      <div
        className={clsx(
          'relative overflow-hidden border-2 bg-white',
          borderClass,
          isBox ? 'h-9 w-9 rounded-md' : 'h-11 w-7 rounded-b-xl rounded-t-md'
        )}
        aria-hidden="true"
      >
        <div className={clsx('absolute inset-x-0 bottom-0 opacity-80', fillClass)} style={{ height: `${fill}%` }} />
      </div>
    </div>
  );
};

export const WasteAreasView = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { locations } = useInventory();
  const { hasAnyRole, user } = useAuth();
  const {
    bins,
    wasteAreas,
    wasteStreams,
    createContainer,
    addWasteEntry,
    transferWasteContainer,
    createWasteArea,
    updateWasteArea,
    createWasteAreaInspection,
    createWasteAreaCell,
  } = useWaste();

  const canManageCentral = hasAnyRole(['master_admin', 'admin', 'lab_tech']);
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [selectedContainerId, setSelectedContainerId] = useState(null);
  const [showCreateArea, setShowCreateArea] = useState(false);
  const [showInspectionForm, setShowInspectionForm] = useState(false);
  const [showCellForm, setShowCellForm] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showAreaActions, setShowAreaActions] = useState(false);
  const [detailPanel, setDetailPanel] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fillMessage, setFillMessage] = useState('');
  const [fillAnimation, setFillAnimation] = useState(null);
  const [stageInfoOpen, setStageInfoOpen] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    areaType: 'local_accumulation',
    locationId: '',
    maxVolumeMl: 4000,
    inspectionFrequencyDays: 7,
    allowedWasteStreamIds: [],
  });
  const [inspectionForm, setInspectionForm] = useState({
    result: 'pass',
    notes: '',
    nextDueDate: '',
  });
  const [cellForm, setCellForm] = useState({
    name: '',
    maxVolumeMl: 5000,
    allowedWasteStreamIds: [],
    allowedHazardGroups: '',
    incompatibleHazardGroups: '',
  });
  const [acceptForm, setAcceptForm] = useState({
    streamId: '',
    hazards: '',
    cellId: '',
  });
  const [fillForm, setFillForm] = useState({
    containerId: '',
    streamId: '',
    volumeMl: '',
    itemName: '',
    hazards: '',
    capacityMl: 1000,
    notes: '',
  });

  const streamById = useMemo(
    () => new Map(wasteStreams.map((stream) => [stream.id, stream])),
    [wasteStreams]
  );
  const areaState = useMemo(
    () => deriveWasteAreaComplianceState({ wasteAreas, bins }),
    [bins, wasteAreas]
  );
  const areas = areaState.areas;
  const groupedAreas = useMemo(() => ({
    local_accumulation: areas.filter((area) => area.areaType === 'local_accumulation'),
    central_storage: areas.filter((area) => area.areaType === 'central_storage'),
  }), [areas]);
  const selectedArea = areas.find((area) => area.id === selectedAreaId) || areas[0] || null;
  const selectedContainer = selectedArea?.activeContainers?.find((container) => container.id === selectedContainerId) || null;
  const selectedCell = selectedArea?.cells?.find((cell) => cell.id === acceptForm.cellId) || selectedArea?.cells?.[0] || null;
  const fillBottle = selectedArea?.activeContainers?.find((container) => container.id === fillForm.containerId)
    || selectedContainer
    || selectedArea?.activeContainers?.find((container) => container.status === 'open')
    || null;
  const fillCapacity = Number(fillBottle?.capacity || fillForm.capacityMl || 1000);
  const fillCurrentLevel = Number(fillBottle?.currentLevel || 0);
  const fillRemaining = Math.max(0, fillCapacity - fillCurrentLevel);
  const pendingFillVolume = Math.max(0, Number(fillForm.volumeMl || 0));
  const pendingFillPercent = getFillPercent(fillCurrentLevel + pendingFillVolume, fillCapacity);
  const primaryAction = getAreaPrimaryAction(selectedArea);
  const PrimaryIcon = primaryAction?.icon || CheckCircle2;

  useEffect(() => {
    const areaId = searchParams.get('area');
    const containerId = searchParams.get('container');
    const validArea = areas.find((area) => area.id === areaId);

    if (validArea) {
      setSelectedAreaId(validArea.id);
    } else if (!selectedAreaId && areas[0]) {
      setSelectedAreaId(areas[0].id);
    }

    if (containerId) {
      setSelectedContainerId(containerId);
    }
  }, [areas, searchParams, selectedAreaId]);

  useEffect(() => {
    if (!selectedArea) return;
    const firstCell = selectedArea.cells?.find((cell) => cell.status === 'active') || selectedArea.cells?.[0];
    const firstAllowedStream = selectedArea.allowed_waste_stream_ids?.[0] || wasteStreams[0]?.id || '';
    const firstOpenContainer = selectedArea.activeContainers?.find((container) => container.status === 'open') || selectedArea.activeContainers?.[0];
    setAcceptForm((prev) => ({
      ...prev,
      streamId: prev.streamId || firstAllowedStream,
      cellId: firstCell?.id || '',
    }));
    setFillForm((prev) => ({
      ...prev,
      containerId: firstOpenContainer?.id || '',
      streamId: prev.streamId || firstOpenContainer?.waste_stream_id || firstAllowedStream,
      itemName: prev.itemName || firstOpenContainer?.wasteStreamName || '',
    }));
  }, [selectedArea?.id, selectedArea, wasteStreams]);

  const acceptEvaluation = useMemo(() => {
    if (!selectedArea || !selectedCell) {
      return evaluateWasteCompatibility({ incomingHazards: splitList(acceptForm.hazards) });
    }

    const existingHazards = combineHazards(
      selectedCell.activeContainers?.flatMap((container) => container.hazardGroups || container.hazard_groups || []) || []
    );
    const allowedWasteStreamIds = selectedCell.allowed_waste_stream_ids?.length
      ? selectedCell.allowed_waste_stream_ids
      : selectedArea.allowed_waste_stream_ids || [];

    return evaluateWasteCompatibility({
      incomingHazards: splitList(acceptForm.hazards),
      existingHazards,
      allowedWasteStreamIds,
      wasteStreamId: acceptForm.streamId || null,
      allowedHazardGroups: selectedCell.allowed_hazard_groups || [],
      incompatibleHazardGroups: selectedCell.incompatible_hazard_groups || [],
      destinationStatus: selectedArea.status === 'blocked' || selectedCell.status === 'blocked' ? 'blocked' : 'active',
    });
  }, [acceptForm, selectedArea, selectedCell]);

  const acceptTone = acceptEvaluation?.ok === false
    ? 'danger'
    : acceptEvaluation?.warnings?.length
      ? 'warning'
      : 'healthy';

  const fillEvaluation = useMemo(() => {
    if (!selectedArea) return evaluateWasteCompatibility({ incomingHazards: splitList(fillForm.hazards) });
    if (fillBottle) {
      return evaluateWasteCompatibility({
        incomingHazards: splitList(fillForm.hazards),
        existingHazards: combineHazards(fillBottle.hazardGroups || fillBottle.hazard_groups || []),
        wasteStreamId: fillBottle.waste_stream_id || fillForm.streamId || null,
        destinationStatus: selectedArea.status === 'blocked' || fillBottle.status !== 'open' ? 'blocked' : 'active',
      });
    }

    return evaluateWasteCompatibility({
      incomingHazards: splitList(fillForm.hazards),
      allowedWasteStreamIds: selectedCell?.allowed_waste_stream_ids?.length
        ? selectedCell.allowed_waste_stream_ids
        : selectedArea.allowed_waste_stream_ids || [],
      wasteStreamId: fillForm.streamId || null,
      allowedHazardGroups: selectedCell?.allowed_hazard_groups || [],
      incompatibleHazardGroups: selectedCell?.incompatible_hazard_groups || [],
      destinationStatus: selectedArea.status === 'blocked' || selectedCell?.status === 'blocked' ? 'blocked' : 'active',
    });
  }, [fillBottle, fillForm.hazards, fillForm.streamId, selectedArea, selectedCell]);

  const fillTone = fillEvaluation?.ok === false
    ? 'danger'
    : pendingFillVolume > fillRemaining
      ? 'danger'
      : fillEvaluation?.warnings?.length || pendingFillPercent >= 80
        ? 'warning'
        : 'healthy';
  const inspectedBottle = fillBottle || selectedContainer || null;
  const inspectedHazards = Array.from(new Set(normalizeHazards([
    ...(inspectedBottle?.hazardGroups || inspectedBottle?.hazard_groups || []),
    ...splitList(fillForm.hazards),
  ])));
  const inspectedStreamName = inspectedBottle?.wasteStreamName
    || inspectedBottle?.waste_stream_name
    || (inspectedBottle?.waste_stream_id ? streamName(streamById, inspectedBottle.waste_stream_id) : '');
  const inspectedContents = [
    inspectedStreamName,
    inspectedBottle?.label,
    fillForm.itemName,
  ].filter((value, index, list) => value && list.indexOf(value) === index);
  const inspectedIssues = [
    ...(inspectedBottle?.compatibility?.issues || []),
    ...(inspectedBottle?.compatibility?.warnings || []),
    ...(fillEvaluation?.warnings || []),
    fillEvaluation?.ok === false ? fillEvaluation.message : null,
  ]
    .filter(Boolean)
    .map((issue) => (typeof issue === 'string' ? issue : issue.message || issue.code || String(issue)));

  const selectArea = (areaId) => {
    setSelectedAreaId(areaId);
    setSelectedContainerId(null);
    setDetailPanel(null);
    setStageInfoOpen(false);
    setShowAreaActions(false);
    const next = new URLSearchParams(searchParams);
    next.set('area', areaId);
    next.delete('container');
    setSearchParams(next, { replace: true });
  };

  const selectContainer = (containerId, areaId = selectedArea?.id) => {
    setSelectedAreaId(areaId);
    setSelectedContainerId(containerId);
    setDetailPanel('evidence');
    const next = new URLSearchParams(searchParams);
    next.set('area', areaId);
    next.set('container', containerId);
    setSearchParams(next, { replace: true });
  };

  const focusBottleContainer = (containerId, areaId = selectedArea?.id) => {
    if (!containerId || !areaId) return;
    setSelectedAreaId(areaId);
    setSelectedContainerId(containerId);
    setFillForm((prev) => ({ ...prev, containerId }));
    const next = new URLSearchParams(searchParams);
    next.set('area', areaId);
    next.set('container', containerId);
    setSearchParams(next, { replace: true });
  };

  const revealBottleInfo = (container = inspectedBottle) => {
    if (container?.id) {
      focusBottleContainer(container.id, selectedArea?.id);
    }
    setStageInfoOpen(true);
    setDetailPanel(null);
  };

  const handleCreateArea = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const created = await createWasteArea({
        name: createForm.name,
        areaType: createForm.areaType,
        locationId: createForm.locationId || null,
        maxVolumeMl: Number(createForm.maxVolumeMl || 0),
        inspectionFrequencyDays: Number(createForm.inspectionFrequencyDays || 7),
        allowedWasteStreamIds: createForm.allowedWasteStreamIds,
        responsibleName: user?.display_name || user?.full_name || user?.email || 'System',
      });
      setShowCreateArea(false);
      setCreateForm({
        name: '',
        areaType: 'local_accumulation',
        locationId: '',
        maxVolumeMl: 4000,
        inspectionFrequencyDays: 7,
        allowedWasteStreamIds: [],
      });
      if (created?.id) selectArea(created.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInspection = async (event) => {
    event.preventDefault();
    if (!selectedArea) return;
    setIsSubmitting(true);
    try {
      await createWasteAreaInspection({
        areaId: selectedArea.id,
        result: inspectionForm.result,
        notes: inspectionForm.notes,
        nextDueDate: inspectionForm.nextDueDate || null,
      });
      setShowInspectionForm(false);
      setInspectionForm({ result: 'pass', notes: '', nextDueDate: '' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCell = async (event) => {
    event.preventDefault();
    if (!selectedArea) return;
    setIsSubmitting(true);
    try {
      await createWasteAreaCell({
        areaId: selectedArea.id,
        name: cellForm.name,
        maxVolumeMl: Number(cellForm.maxVolumeMl || 0),
        allowedWasteStreamIds: cellForm.allowedWasteStreamIds,
        allowedHazardGroups: splitList(cellForm.allowedHazardGroups),
        incompatibleHazardGroups: splitList(cellForm.incompatibleHazardGroups),
      });
      setShowCellForm(false);
      setCellForm({
        name: '',
        maxVolumeMl: 5000,
        allowedWasteStreamIds: [],
        allowedHazardGroups: '',
        incompatibleHazardGroups: '',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTransfer = async (container) => {
    if (!container || !areaState.centralTarget) return;
    const targetCell = areaState.centralTarget.cells?.find((cell) => cell.status === 'active' && !cell.isSynthetic)
      || areaState.centralTarget.cells?.find((cell) => cell.status === 'active')
      || null;
    await transferWasteContainer({
      containerId: container.id,
      toAreaId: areaState.centralTarget.id,
      toCellId: targetCell?.isSynthetic ? null : targetCell?.id || null,
      reason: 'Transfer to central accumulation area',
    });
    selectArea(areaState.centralTarget.id);
  };

  const handleFillBottle = async (event) => {
    event.preventDefault();
    if (!selectedArea) return;

    const volume = Number(fillForm.volumeMl || 0);
    const hazards = splitList(fillForm.hazards);
    const stream = wasteStreams.find((entry) => entry.id === fillForm.streamId) || null;

    setFillMessage('');

    if (!volume || volume <= 0) {
      setFillMessage('Enter the volume added to the bottle.');
      return;
    }
    if (volume > fillRemaining) {
      setFillMessage(`Only ${formatVolume(fillRemaining)} remains in this bottle.`);
      return;
    }
    if (!fillEvaluation.ok) {
      setFillMessage(fillEvaluation.message || 'This waste is not compatible with the selected bottle.');
      return;
    }
    if (!fillBottle && !stream) {
      setFillMessage('Choose a waste stream before setting up a new DURAN GL45 bottle.');
      return;
    }

    setIsSubmitting(true);
    try {
      const bottle = fillBottle || await createContainer({
        label: `${selectedArea.name} DURAN GL45 bottle`,
        containerType: 'bottle',
        wasteStreamId: stream.id,
        wasteAreaId: selectedArea.id,
        wasteAreaCellId: selectedCell?.isSynthetic ? null : selectedCell?.id || null,
        capacity: Number(fillForm.capacityMl || 1000),
        hazardGroups: hazards,
        status: 'open',
        responsibleName: user?.display_name || user?.full_name || user?.email || 'System',
      });

      const previousLevel = Number(fillBottle?.currentLevel || 0);
      const capacity = Number(bottle.capacity || fillForm.capacityMl || 1000);
      const fromPercent = getFillPercent(previousLevel, capacity);
      const toPercent = getFillPercent(previousLevel + volume, capacity);

      focusBottleContainer(bottle.id, selectedArea.id);

      await addWasteEntry({
        containerId: bottle.id,
        itemName: fillForm.itemName || stream?.name || bottle.wasteStreamName || 'Waste addition',
        hazardGroups: hazards,
        quantity: volume,
        unit: 'mL',
        notes: fillForm.notes || 'Logged from waste area vessel sketch',
      });

      setFillAnimation({
        containerId: bottle.id,
        fromMl: previousLevel,
        toMl: previousLevel + volume,
        fromPercent,
        toPercent,
        key: `${bottle.id}-${Date.now()}`,
      });
      setFillMessage(`${formatVolume(volume)} added. ${formatVolume(Math.max(0, capacity - previousLevel - volume))} remains.`);
      setFillForm((prev) => ({
        ...prev,
        containerId: bottle.id,
        volumeMl: '',
        itemName: prev.itemName || stream?.name || '',
        notes: '',
      }));
    } catch (error) {
      setFillMessage(formatWasteFillError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleAcceptHazard = (hazard) => {
    setAcceptForm((prev) => {
      const existing = splitList(prev.hazards).map((entry) => entry.toLowerCase());
      const nextHazards = existing.includes(hazard)
        ? existing.filter((entry) => entry !== hazard)
        : [...existing, hazard];
      return { ...prev, hazards: nextHazards.join(', ') };
    });
  };

  const toggleFillHazard = (hazard) => {
    setFillForm((prev) => {
      const existing = splitList(prev.hazards).map((entry) => entry.toLowerCase());
      const nextHazards = existing.includes(hazard)
        ? existing.filter((entry) => entry !== hazard)
        : [...existing, hazard];
      return { ...prev, hazards: nextHazards.join(', ') };
    });
  };

  const nextActionControl = (() => {
    if (!selectedArea) {
      return { label: 'Check waste', icon: FlaskConical, tone: 'primary', onClick: () => setDetailPanel('checker') };
    }
    if (selectedArea.areaType === 'central_storage' && ['due', 'overdue'].includes(selectedArea.inspectionStatus)) {
      return { label: 'Record inspection', icon: ClipboardCheck, tone: 'primary', onClick: () => setShowInspectionForm(true) };
    }
    if (selectedArea.compatibilityConflictCount > 0 || selectedArea.status === 'blocked') {
      return { label: 'Review evidence', icon: FileText, tone: 'primary', onClick: () => setDetailPanel('evidence') };
    }
    return { label: 'Check waste', icon: FlaskConical, tone: 'primary', onClick: () => setDetailPanel('checker') };
  })();
  const NextActionIcon = nextActionControl.icon;

  const renderGlobalControls = (className = 'flex flex-wrap') => (
    <div className={clsx(className, 'gap-2')}>
      <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => navigate('/waste')}>
        <FileText size={16} />
        Waste dashboard
      </button>
      <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => setShowMap((value) => !value)}>
        <MapIcon size={16} />
        {showMap ? 'Hide map' : 'Map'}
      </button>
      {canManageCentral ? (
        <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => setShowCreateArea(true)}>
          <Plus size={16} />
          New area
        </button>
      ) : null}
    </div>
  );

  const renderAreaDisclosureControls = (className = 'flex flex-wrap') => (
    <div className={clsx(className, 'gap-2')}>
      <button
        type="button"
        className="btn btn-secondary btn-sm flex items-center gap-2"
        onClick={nextActionControl.onClick}
      >
        <NextActionIcon size={15} />
        {nextActionControl.label}
      </button>
      {nextActionControl.label === 'Check waste' ? null : (
        <button
          type="button"
          className={clsx('btn btn-secondary btn-sm flex items-center gap-2', detailPanel === 'checker' && 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800')}
          onClick={() => setDetailPanel((current) => (current === 'checker' ? null : 'checker'))}
        >
          <FlaskConical size={15} />
          Check waste
        </button>
      )}
      {[
        ['policy', ShieldAlert, 'Policy'],
        ['evidence', FileText, 'Evidence'],
      ].map(([panel, Icon, label]) => (
        <button
          key={panel}
          type="button"
          className={clsx('btn btn-secondary btn-sm flex items-center gap-2', detailPanel === panel && 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800')}
          onClick={() => setDetailPanel((current) => (current === panel ? null : panel))}
        >
          <Icon size={15} />
          {label}
        </button>
      ))}
    </div>
  );

  const renderAreaButton = (area) => {
    const action = getAreaPrimaryAction(area);
    const Icon = action?.icon || CheckCircle2;
    const isSelected = selectedArea?.id === area.id;

    return (
      <button
        key={area.id}
        type="button"
        onClick={() => selectArea(area.id)}
        className={clsx(
          'w-full rounded-2xl px-4 py-3 text-left transition',
          isSelected ? 'bg-slate-950 text-white' : 'bg-white text-slate-900 hover:bg-slate-50'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{displayAreaName(area)}</div>
            <div className={clsx('mt-1 truncate text-xs', isSelected ? 'text-slate-300' : 'text-slate-500')}>
              {area.locationName || 'Unassigned'} - {area.activeContainers?.length || 0} container(s)
            </div>
          </div>
          <Icon size={16} className={clsx('mt-0.5 shrink-0', isSelected ? 'text-white' : action?.tone === 'danger' ? 'text-red-600' : action?.tone === 'warning' ? 'text-amber-600' : 'text-emerald-600')} />
        </div>
        <div className={clsx('mt-3 h-1.5 rounded-full', isSelected ? 'bg-white/15' : 'bg-slate-100')}>
          <div
            className={clsx('h-full rounded-full', area.tone === 'danger' ? 'bg-red-500' : area.tone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500')}
            style={{ width: `${Math.min(100, area.loadPercent || 0)}%` }}
          />
        </div>
      </button>
    );
  };

  const renderContainerRow = (container, cell) => {
    const isSelected = selectedContainerId === container.id;
    const statusToneName = getContainerStatusTone(container, selectedArea);
    const compatibilityOk = container.compatibility?.ok !== false;
    const shapeLabel = getContainerShapeLabel(container);
    const hazards = normalizeHazards(container.hazardGroups || container.hazard_groups || []);
    const firstContents = (container.contents || []).slice(0, 3);
    const deadlineTone = statusToneName === 'danger' ? 'danger' : statusToneName === 'warning' ? 'warning' : 'neutral';

    return (
      <div
        key={container.id}
        className={clsx(
          'border-t border-slate-100 py-3',
          isSelected && 'bg-slate-50/70'
        )}
      >
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.35fr)_minmax(11rem,0.5fr)_minmax(12rem,0.6fr)_auto] md:items-center">
          <button
            type="button"
            className="flex min-w-0 items-center gap-3 text-left"
            onClick={() => selectContainer(container.id, selectedArea.id)}
            aria-expanded={isSelected}
          >
            <ContainerGlyph container={container} area={selectedArea} selected={isSelected} />
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-bold text-slate-950">{container.label}</span>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {shapeLabel}
                </span>
              </div>
              <div className="mt-1 truncate text-xs font-medium text-slate-500">
                {container.wasteStreamName || 'Unclassified'} / {cell.name}
              </div>
            </div>
          </button>

          <div>
            <div className="h-2 rounded-full bg-slate-100" aria-label={`Fill level ${container.fillPercent || 0}%`}>
              <div
                className={clsx(
                  'h-full rounded-full',
                  statusToneName === 'danger' ? 'bg-red-500' : statusToneName === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                )}
                style={{ width: `${Math.min(100, container.fillPercent || 0)}%` }}
              />
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-500">
              {container.fillPercent || 0}% / {formatVolume(container.capacity)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={clsx('inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold', statusTone(deadlineTone))}>
              {formatDeadline(container.deadline)}
            </span>
            <span className={clsx('inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold', compatibilityOk ? toneClasses.healthy : toneClasses.danger)}>
              {compatibilityOk ? 'Compatible' : 'Blocked'}
            </span>
          </div>

          <div className="flex items-center gap-2 md:justify-end">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/waste?containerId=${container.id}&entry=1`)}>
              <Plus size={15} />
              Entry
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (isSelected) {
                  setSelectedContainerId(null);
                  setDetailPanel(null);
                } else {
                  selectContainer(container.id, selectedArea.id);
                }
              }}
              aria-label={isSelected ? 'Collapse container details' : 'Expand container details'}
            >
              <ChevronDown size={15} className={clsx('transition', isSelected && 'rotate-180')} />
            </button>
          </div>
        </div>

        {isSelected ? (
          <div className="ml-0 mt-4 grid gap-4 rounded-2xl bg-white p-4 text-sm shadow-[inset_0_0_0_1px_rgba(226,232,240,0.9)] md:ml-[4.25rem] md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0 space-y-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Contents</div>
                <div className="mt-1 text-slate-700">
                  {firstContents.length
                    ? firstContents.map((entry) => entry.item_name || entry.itemName || 'Waste entry').join(', ')
                    : 'No entries logged yet'}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Hazards</div>
                <div className="mt-2">
                  <PillList values={hazards} empty="No hazards supplied" />
                </div>
              </div>
              {!compatibilityOk ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                  {container.compatibility?.message || 'This container has unresolved compatibility warnings.'}
                </div>
              ) : null}
              <div className="text-xs text-slate-500">
                First waste {formatDate(container.firstWasteAt || container.accumulationStartDate || container.accumulation_start)}
                {selectedArea.areaType === 'central_storage'
                  ? ` / central start ${formatDate(container.centralAccumulationStart || container.central_accumulation_start)}`
                  : ` / satellite excess ${formatDate(container.satelliteExcessAt || container.satellite_excess_at)}`}
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-2 md:justify-end">
              {selectedArea.areaType === 'local_accumulation' && areaState.centralTarget ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleTransfer(container)}>
                  <ArrowRight size={15} />
                  Transfer
                </button>
              ) : null}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/waste?containerId=${container.id}`)}>
                <Eye size={15} />
                Open
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const renderFillControls = () => (
    <form className="grid content-start gap-3 border-t border-slate-100 bg-white p-4 md:p-5 lg:border-l lg:border-t-0" onSubmit={handleFillBottle}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Bottle action</div>
          <h3 className="mt-1 text-lg font-black text-slate-950">Add waste</h3>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            if (!stageInfoOpen) revealBottleInfo();
            else setStageInfoOpen(false);
          }}
          aria-expanded={stageInfoOpen}
          aria-controls="waste-bottle-info"
        >
          <Eye size={15} />
          Inspect
        </button>
      </div>

      {stageInfoOpen ? (
        <div id="waste-bottle-info" data-testid="waste-bottle-info" className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Contents</div>
              <div className="mt-1 truncate text-sm font-bold text-slate-950">
                {inspectedContents[0] || 'Empty DURAN GL45 bottle'}
              </div>
            </div>
            <span className={clsx('shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold', toneClasses[fillTone])}>
              {fillEvaluation.ok === false ? 'Blocked' : inspectedIssues.length ? 'Warning' : 'Compatible'}
            </span>
          </div>
          <div className="mt-2 grid gap-2 text-sm sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)]">
            <div className="min-w-0 truncate text-slate-600">
              {inspectedHazards.length ? inspectedHazards.join(', ') : 'No hazards selected'}
            </div>
            <div className="min-w-0 text-slate-700">
              {inspectedIssues[0] || fillEvaluation.message || 'No incompatibility issues.'}
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Bottle</label>
          {selectedArea.activeContainers?.length ? (
            <select
              className="input"
              value={fillBottle?.id || fillForm.containerId}
              onChange={(event) => focusBottleContainer(event.target.value, selectedArea.id)}
            >
              {selectedArea.activeContainers.map((container) => (
                <option key={container.id} value={container.id}>
                  {container.label}
                </option>
              ))}
            </select>
          ) : (
            <input className="input" value="New DURAN GL45 bottle" readOnly />
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Added volume</label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              max={fillRemaining || undefined}
              className="input"
              value={fillForm.volumeMl}
              onChange={(event) => setFillForm((prev) => ({ ...prev, volumeMl: event.target.value }))}
              placeholder="mL"
            />
            <span className="shrink-0 text-sm font-semibold text-slate-500">mL</span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Waste stream</label>
          <select
            className="input"
            value={fillBottle?.waste_stream_id || fillForm.streamId}
            disabled={!!fillBottle}
            onChange={(event) => setFillForm((prev) => ({ ...prev, streamId: event.target.value }))}
          >
            <option value="">Choose stream</option>
            {wasteStreams.map((stream) => (
              <option key={stream.id} value={stream.id}>{stream.name}</option>
            ))}
          </select>
        </div>

        {!fillBottle ? (
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Capacity</label>
            <input
              type="number"
              min="1"
              className="input"
              value={fillForm.capacityMl}
              onChange={(event) => setFillForm((prev) => ({ ...prev, capacityMl: event.target.value }))}
            />
          </div>
        ) : null}

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Waste name</label>
          <input
            className="input"
            value={fillForm.itemName}
            onChange={(event) => setFillForm((prev) => ({ ...prev, itemName: event.target.value }))}
            placeholder="Organic solvent waste"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Hazards</label>
          <input
            className="input"
            value={fillForm.hazards}
            onChange={(event) => setFillForm((prev) => ({ ...prev, hazards: event.target.value }))}
            placeholder="flammable, acid"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickHazards.map((hazard) => {
              const active = splitList(fillForm.hazards).map((entry) => entry.toLowerCase()).includes(hazard);
              return (
                <button
                  key={hazard}
                  type="button"
                  className={clsx(
                    'rounded-full border px-2.5 py-1 text-xs font-semibold transition',
                    active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                  onClick={() => toggleFillHazard(hazard)}
                >
                  {hazard}
                </button>
              );
            })}
          </div>
        </div>
      </div>

        <div className="space-y-2 rounded-2xl bg-slate-50 p-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Bottle space</div>
          <div className="mt-1 text-3xl font-black text-slate-950">
            {formatVolume(Math.max(0, fillRemaining - pendingFillVolume))}
          </div>
          <div className="text-sm text-slate-500">
            {pendingFillVolume ? 'remaining after this fill' : `remaining of ${formatVolume(fillCapacity)}`}
          </div>
        </div>
        <div className="h-2 rounded-full bg-white">
          <div
            className={clsx('h-full rounded-full', fillTone === 'danger' ? 'bg-red-500' : fillTone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500')}
            style={{ width: `${Math.min(100, pendingFillVolume ? pendingFillPercent : fillBottle?.fillPercent || 0)}%` }}
          />
        </div>
        <div className={clsx('rounded-xl border px-3 py-2 text-sm', toneClasses[fillTone])}>
          {pendingFillVolume > fillRemaining
            ? `Over capacity by ${formatVolume(pendingFillVolume - fillRemaining)}.`
            : fillEvaluation.message}
        </div>
        {fillMessage ? (
          <div className="text-sm font-semibold text-slate-700">{fillMessage}</div>
        ) : null}
        <button
          type="submit"
          className="btn btn-primary w-full justify-center"
          disabled={isSubmitting || pendingFillVolume <= 0 || pendingFillVolume > fillRemaining || fillEvaluation.ok === false}
        >
          Animate fill and log waste
        </button>
      </div>
    </form>
  );

  return (
    <div className="animate-fade-in mx-auto max-w-[1500px] space-y-6 pb-12">
      {showCreateArea ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
              <h3 className="text-lg font-bold text-gray-900">Create Waste Area</h3>
              <button type="button" className="text-gray-500 hover:text-gray-900" onClick={() => setShowCreateArea(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="space-y-5 p-6" onSubmit={handleCreateArea}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Area name</label>
                  <input
                    required
                    className="input"
                    value={createForm.name}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Area type</label>
                  <select
                    className="input"
                    value={createForm.areaType}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, areaType: e.target.value }))}
                  >
                    <option value="local_accumulation">Satellite accumulation area</option>
                    <option value="central_storage">Central accumulation area</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Mapped location</label>
                  <select
                    className="input"
                    value={createForm.locationId}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, locationId: e.target.value }))}
                  >
                    <option value="">Select location</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>{location.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Max volume (mL)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={createForm.maxVolumeMl}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, maxVolumeMl: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Inspection frequency days</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={createForm.inspectionFrequencyDays}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, inspectionFrequencyDays: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Allowed waste streams</label>
                  <select
                    multiple
                    className="input min-h-[132px]"
                    value={createForm.allowedWasteStreamIds}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        allowedWasteStreamIds: Array.from(e.target.selectedOptions).map((option) => option.value),
                      }))
                    }
                  >
                    {wasteStreams.map((stream) => (
                      <option key={stream.id} value={stream.id}>{stream.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateArea(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>Create area</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showInspectionForm && selectedArea ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
              <h3 className="text-lg font-bold text-gray-900">Record Area Inspection</h3>
              <button type="button" className="text-gray-500 hover:text-gray-900" onClick={() => setShowInspectionForm(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="space-y-4 p-6" onSubmit={handleInspection}>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Area</label>
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700">
                  {selectedArea.name}
                </div>
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Result</label>
                <select
                  className="input"
                  value={inspectionForm.result}
                  onChange={(e) => setInspectionForm((prev) => ({ ...prev, result: e.target.value }))}
                >
                  <option value="pass">Pass</option>
                  <option value="warning">Warning</option>
                  <option value="fail">Fail</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Next due date</label>
                <input
                  type="date"
                  className="input"
                  value={inspectionForm.nextDueDate}
                  onChange={(e) => setInspectionForm((prev) => ({ ...prev, nextDueDate: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Notes</label>
                <textarea
                  className="input min-h-[120px]"
                  value={inspectionForm.notes}
                  onChange={(e) => setInspectionForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowInspectionForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>Save inspection</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showCellForm && selectedArea ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
              <h3 className="text-lg font-bold text-gray-900">Create Compatibility Cell</h3>
              <button type="button" className="text-gray-500 hover:text-gray-900" onClick={() => setShowCellForm(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="space-y-5 p-6" onSubmit={handleCreateCell}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Cell name</label>
                  <input
                    required
                    className="input"
                    value={cellForm.name}
                    onChange={(e) => setCellForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Acid cabinet"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Max volume (mL)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={cellForm.maxVolumeMl}
                    onChange={(e) => setCellForm((prev) => ({ ...prev, maxVolumeMl: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Allowed streams</label>
                <select
                  multiple
                  className="input min-h-[120px]"
                  value={cellForm.allowedWasteStreamIds}
                  onChange={(e) =>
                    setCellForm((prev) => ({
                      ...prev,
                      allowedWasteStreamIds: Array.from(e.target.selectedOptions).map((option) => option.value),
                    }))
                  }
                >
                  {wasteStreams.map((stream) => (
                    <option key={stream.id} value={stream.id}>{stream.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Allowed hazard groups</label>
                  <input
                    className="input"
                    value={cellForm.allowedHazardGroups}
                    onChange={(e) => setCellForm((prev) => ({ ...prev, allowedHazardGroups: e.target.value }))}
                    placeholder="acid, aqueous"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Incompatible hazard groups</label>
                  <input
                    className="input"
                    value={cellForm.incompatibleHazardGroups}
                    onChange={(e) => setCellForm((prev) => ({ ...prev, incompatibleHazardGroups: e.target.value }))}
                    placeholder="base, oxidizer"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCellForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>Create cell</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
            Waste areas
          </div>
          <h1 className="mt-3 text-3xl font-black leading-tight text-slate-950 md:text-[2.35rem]">
            Fill waste bottle
          </h1>
        </div>
        {renderGlobalControls('hidden flex-wrap sm:flex')}
      </header>

      <div className="space-y-6">
        <main className="min-w-0">
          {selectedArea ? (
            <div className="space-y-5">
              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 px-5 pt-5 md:px-6 md:pt-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={clsx('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold', statusTone(primaryAction?.tone))}>
                        <PrimaryIcon size={14} />
                        {primaryAction?.label}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600" title={getWasteAreaTypeLabel(selectedArea.areaType)}>
                        {compactAreaTypeLabel(selectedArea.areaType)}
                      </span>
                    </div>
                    <h2 className="mt-2 max-w-full break-words text-xl font-black leading-tight text-slate-950 sm:text-[1.35rem]">
                      {displayAreaName(selectedArea)}
                    </h2>
                    <div className="mt-1 text-sm font-medium text-slate-600">
                      {selectedArea.locationName || 'Unassigned location'}
                    </div>
                  </div>

                  {renderAreaDisclosureControls('hidden flex-wrap sm:flex')}
                </div>

                <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(30rem,0.76fr)]">
                  <div className="relative bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_64%,#f1f5f9_100%)]">
                    <WasteVesselPreview
                      area={selectedArea}
                      selectedCellId={selectedCell?.id}
                      selectedContainerId={selectedContainerId}
                      onSelectContainer={(containerId) => focusBottleContainer(containerId, selectedArea.id)}
                      onInspect={(container) => revealBottleInfo(container)}
                      fillAnimation={fillAnimation}
                      variant="stage"
                      remainingMl={fillRemaining}
                      capacityMl={fillCapacity}
                      currentVolumeMl={fillCurrentLevel}
                      previewVolumeMl={Math.min(fillCapacity, fillCurrentLevel + pendingFillVolume)}
                      className="h-[320px] w-full sm:h-[420px] lg:h-[500px]"
                    />
                    <div className="flex flex-wrap justify-center gap-2 px-4 pb-4">
                      <span className="rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm">
                        {fillBottle ? `${formatVolume(fillRemaining)} free` : 'Set up DURAN GL45 bottle'}
                      </span>
                      <span className="rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm">
                        {fillBottle ? `${fillBottle.fillPercent || 0}% full` : `${formatVolume(fillCapacity)} capacity`}
                      </span>
                    </div>
                  </div>

                  {renderFillControls()}
                </div>

                <div className="space-y-3 border-t border-slate-100 bg-white px-5 pb-5 sm:hidden">
                  {renderAreaDisclosureControls('flex flex-wrap')}
                  {renderGlobalControls('flex flex-wrap')}
                </div>
              </section>

              {detailPanel && detailPanel !== 'fill' ? (
                <section className="rounded-3xl border border-slate-200 bg-white p-5 md:p-6">
                  {detailPanel === 'policy' ? (
                    <div className="grid gap-5 md:grid-cols-3">
                      <div>
                        <div className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Area streams</div>
                        <PillList
                          values={
                            selectedArea.allowed_waste_stream_ids?.length
                              ? selectedArea.allowed_waste_stream_ids.map((id) => streamName(streamById, id))
                              : []
                          }
                          empty="Any configured stream"
                        />
                      </div>
                      <div>
                        <div className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Cell hazards</div>
                        <PillList values={selectedCell?.allowed_hazard_groups || []} empty="Any hazard allowed by policy" />
                      </div>
                      <div>
                        <div className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Hard blocks</div>
                        <div className="space-y-1 text-sm text-slate-600">
                          {WASTE_HAZARD_RULES.slice(0, 3).map((rule) => (
                            <div key={rule.code}>{rule.message}</div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {detailPanel === 'evidence' ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Object</div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">{selectedContainer?.label || selectedCell?.name || selectedArea.name}</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Compatibility</div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {selectedContainer?.compatibility?.message || primaryAction?.label}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Next action</div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">{selectedContainer?.nextAction || primaryAction?.label}</div>
                      </div>
                    </div>
                  ) : null}

                  {detailPanel === 'checker' ? (
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.55fr)] lg:items-end">
                      <div className="grid gap-3 md:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Cell</label>
                          <select
                            className="input"
                            value={acceptForm.cellId}
                            onChange={(e) => setAcceptForm((prev) => ({ ...prev, cellId: e.target.value }))}
                          >
                            {(selectedArea.cells || []).map((cell) => (
                              <option key={cell.id} value={cell.id}>{cell.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Waste stream</label>
                          <select
                            className="input"
                            value={acceptForm.streamId}
                            onChange={(e) => setAcceptForm((prev) => ({ ...prev, streamId: e.target.value }))}
                          >
                            <option value="">Unknown stream</option>
                            {wasteStreams.map((stream) => (
                              <option key={stream.id} value={stream.id}>{stream.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Hazards</label>
                          <input
                            className="input"
                            value={acceptForm.hazards}
                            onChange={(e) => setAcceptForm((prev) => ({ ...prev, hazards: e.target.value }))}
                            placeholder="flammable, acid"
                          />
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {quickHazards.map((hazard) => {
                              const active = splitList(acceptForm.hazards).map((entry) => entry.toLowerCase()).includes(hazard);
                              return (
                                <button
                                  key={hazard}
                                  type="button"
                                  className={clsx(
                                    'rounded-full border px-2.5 py-1 text-xs font-semibold transition',
                                    active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                  )}
                                  onClick={() => toggleAcceptHazard(hazard)}
                                >
                                  {hazard}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      <div className={clsx('flex items-start gap-2 rounded-xl border px-3 py-3 text-sm', toneClasses[acceptTone])}>
                        {acceptTone === 'healthy' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
                        <span>{acceptEvaluation.message}</span>
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              <section className="rounded-3xl border border-slate-200 bg-white p-5 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-950">Compatibility cells</h3>
                    <div className="mt-1 text-sm text-slate-500">{selectedArea.cells?.length || 0} physical segregation cell(s)</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManageCentral ? (
                      <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => setShowAreaActions((value) => !value)}>
                        <SlidersHorizontal size={16} />
                        Manage
                        <ChevronDown size={15} className={clsx('transition', showAreaActions && 'rotate-180')} />
                      </button>
                    ) : null}
                  </div>
                </div>

                {showAreaActions && canManageCentral ? (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    {selectedArea.areaType === 'central_storage' ? (
                      <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => setShowInspectionForm(true)}>
                        <ClipboardCheck size={16} />
                        Inspection
                      </button>
                    ) : null}
                    <button type="button" className="btn btn-secondary flex items-center gap-2" onClick={() => setShowCellForm(true)}>
                      <Layers3 size={16} />
                      New cell
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary flex items-center gap-2"
                      onClick={() =>
                        updateWasteArea({
                          areaId: selectedArea.id,
                          updates: { status: selectedArea.status === 'blocked' ? 'active' : 'blocked' },
                        })
                      }
                    >
                      {selectedArea.status === 'blocked' ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
                      {selectedArea.status === 'blocked' ? 'Activate' : 'Block intake'}
                    </button>
                  </div>
                ) : null}

                <div className="mt-5">
                  {(selectedArea.cells || []).map((cell) => (
                    <section key={cell.id} className="border-t border-slate-100 py-5 first:border-t-0 first:pt-0">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <button
                          type="button"
                          className="min-w-0 text-left"
                          onClick={() => setAcceptForm((prev) => ({ ...prev, cellId: cell.id }))}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-bold text-slate-950">{cell.name}</h4>
                            <span className={clsx('rounded-full border px-2.5 py-1 text-xs font-semibold', statusTone(cell.tone))}>
                              {cell.compatibilityConflictCount > 0 ? `${cell.compatibilityConflictCount} conflict(s)` : cell.status}
                            </span>
                            {selectedCell?.id === cell.id ? (
                              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                                In preview
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-3 flex max-w-lg items-center gap-3">
                            <div className="h-2 min-w-0 flex-1 rounded-full bg-slate-100">
                              <div
                                className={clsx('h-full rounded-full', cell.tone === 'danger' ? 'bg-red-500' : cell.tone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500')}
                                style={{ width: `${Math.min(100, cell.loadPercent || 0)}%` }}
                              />
                            </div>
                            <span className="shrink-0 text-xs font-semibold text-slate-500">{cell.loadPercent || 0}%</span>
                          </div>
                        </button>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{cell.containers?.length || 0} containers</span>
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{formatVolume(cell.loadMl)}</span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setAcceptForm((prev) => ({ ...prev, cellId: cell.id }));
                              setDetailPanel('policy');
                            }}
                          >
                            Policy
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        {(cell.containers || []).length ? (
                          (cell.containers || []).map((container) => renderContainerRow(container, cell))
                        ) : (
                          <div className="border-t border-slate-100 py-5 text-sm text-slate-500">
                            No active containers in this cell.
                          </div>
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              </section>

              {showMap ? (
                <section className="border-t border-slate-100 pt-6">
                  <div className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-950">
                    <MapIcon size={18} />
                    Optional area map
                  </div>
                  <div className="h-[360px] rounded-2xl border border-slate-100 bg-slate-50">
                    <WasteAreaScene
                      wasteAreas={areas}
                      selectedAreaId={selectedAreaId}
                      selectedContainerId={selectedContainerId}
                      onSelectArea={selectArea}
                      onSelectContainer={selectContainer}
                    />
                  </div>
                </section>
              ) : null}
            </div>
          ) : (
            <div className="p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <Layers3 size={22} />
              </div>
              <h2 className="mt-4 text-xl font-bold text-slate-950">No waste areas yet</h2>
              <p className="mt-2 text-sm text-slate-500">Create a satellite or central accumulation area to start the ledger.</p>
              {canManageCentral ? (
                <button type="button" className="btn btn-primary mt-5" onClick={() => setShowCreateArea(true)}>
                  <Plus size={16} />
                  New area
                </button>
              ) : null}
            </div>
          )}
        </main>

        <aside className="grid gap-5 lg:grid-cols-2">
          {Object.entries(groupedAreas).map(([type, list]) => (
            <section key={type}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{groupLabels[type]}</h2>
                <span className="text-xs font-semibold text-slate-400">{list.length}</span>
              </div>
              <div className="space-y-2">
                {list.length ? list.map(renderAreaButton) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-4 text-sm text-slate-500">
                    No {groupLabels[type].toLowerCase()} areas.
                  </div>
                )}
              </div>
            </section>
          ))}
        </aside>
      </div>
    </div>
  );
};
