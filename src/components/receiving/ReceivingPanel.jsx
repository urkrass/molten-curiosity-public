import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useInventory } from '../../context/InventoryContext';
import { useAuth } from '../../context/AuthContext';
import { materialsRepo } from '../../lib/repositories/materialsRepo';
import { receivingRepo } from '../../lib/repositories/receivingRepo';
import { labelsRepo } from '../../lib/repositories/labelsRepo';
import {
    buildUnitDrafts,
    deriveLineKind,
    formatDateToken,
    getNextInternalStart,
    lineDisplayName,
    lineRequiresTrackedPieces,
    validateShipmentDraft
} from '../../lib/receiving/shipmentWorkbook';
import {
    commitReceivingShipment,
    prepareReceivingLabelsForPrint
} from '../../lib/receiving/receivingCommitWorkflow';
import {
    buildReceivingWorkspaceModel
} from '../../lib/receiving/receivingWorkspaceModel';
import { buildReceivingShipmentCardModel } from '../../lib/receiving/receivingPresentation';
import { QUERY_KEYS } from '../../hooks/queries/useItemsQuery';
import { LOTS_QUERY_KEYS } from '../../hooks/queries/useLotsQuery';
import { useReceivingSession } from '../../hooks/useReceivingSession';
import { openLabelPrintWindow } from '../../utils/labelPrinting';
import { ReceivingQueueView } from './ReceivingQueueView';
import { ReceivingActiveBay } from './ReceivingActiveBay';

const DEFAULT_DEPARTMENT = '\u269B\uFE0F Physics Lab';

const createBlankInlineItem = () => ({
    name: '',
    category: 'reagent',
    unit: '',
    hazardGroupsText: '',
    ghsText: '',
    sdsUrl: ''
});

const createLineDraft = ({ item = null, position = 1, responsibleDepartment = DEFAULT_DEPARTMENT } = {}) => ({
    id: null,
    itemId: item?.id || null,
    itemNameSnapshot: item?.name || '',
    itemCategorySnapshot: item?.category || '',
    lineKind: deriveLineKind(item?.category),
    receivedCount: 1,
    packageType: 'bottle',
    packageTypeOther: '',
    quantityPerUnit: 0,
    unit: item?.unit || '',
    supplierLotNumber: '',
    manufacturer: '',
    packaging: '',
    concentration: '',
    expiryDate: '',
    sdsUrl: item?.sds_url || item?.sdsUrl || '',
    acceptanceStatus: 'accepted',
    labelState: 'verified',
    targetLocationId: item?.preferredStorage || '',
    responsibleDepartment,
    notes: '',
    draftItemPayload: {},
    position,
    status: 'draft',
    units: []
});

const mapLineToInlineDraft = (line) => ({
    name: line?.draftItemPayload?.name || line?.itemNameSnapshot || '',
    category: String(line?.draftItemPayload?.category || line?.itemCategorySnapshot || line?.lineKind || 'reagent').toLowerCase(),
    unit: line?.draftItemPayload?.unit || line?.unit || '',
    hazardGroupsText: Array.isArray(line?.draftItemPayload?.hazard_groups) ? line.draftItemPayload.hazard_groups.join(', ') : '',
    ghsText: Array.isArray(line?.draftItemPayload?.ghs) ? line.draftItemPayload.ghs.join(', ') : '',
    sdsUrl: line?.draftItemPayload?.sds_url || line?.sdsUrl || ''
});

const toDraftItemPayload = (inlineItemDraft, fallbackLocationId) => ({
    name: inlineItemDraft.name,
    category: String(inlineItemDraft.category || 'reagent').toLowerCase(),
    unit: inlineItemDraft.unit || null,
    hazard_groups: String(inlineItemDraft.hazardGroupsText || '')
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    ghs: String(inlineItemDraft.ghsText || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    sds_url: inlineItemDraft.sdsUrl || null,
    location_id: fallbackLocationId || null
});

const hasValue = (value) => Boolean(String(value || '').trim());

const shipmentPrefixToken = (shipmentId = '') => String(shipmentId || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 4)
    .toUpperCase();

const defaultInternalPrefixFromLine = (line = {}, shipmentId = '') => {
    const seed = String(
        line.itemNameSnapshot
        || line.draftItemPayload?.name
        || line.itemCategorySnapshot
        || line.lineKind
        || 'REC'
    )
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase();
    const shipmentToken = shipmentPrefixToken(shipmentId);

    return `${seed || 'REC'}-${formatDateToken()}${shipmentToken ? `-${shipmentToken}` : ''}`;
};

const deriveInternalSeedFromUnits = (units = [], fallbackLine = {}, shipmentId = '') => {
    const firstId = String(units?.[0]?.proposedInternalId || '').trim();
    const match = firstId.match(/^(.*)-(\d+)$/);

    if (match) {
        return {
            prefix: match[1],
            start: Number(match[2] || 1)
        };
    }

    return {
        prefix: defaultInternalPrefixFromLine(fallbackLine, shipmentId),
        start: 1
    };
};

const toPersistedLinePayload = ({
    activeShipment,
    currentLineKind,
    inlineItemDraft,
    isInlineCreate,
    lineDraft,
    responsibleDepartment,
    selectedLine
}) => {
    const position = selectedLine?.position || lineDraft.position || (activeShipment?.lines?.length || 0) + 1;
    return {
        ...createLineDraft({ position, responsibleDepartment }),
        ...lineDraft,
        itemId: isInlineCreate ? null : lineDraft.itemId,
        itemNameSnapshot: isInlineCreate ? inlineItemDraft.name : lineDraft.itemNameSnapshot,
        itemCategorySnapshot: isInlineCreate ? inlineItemDraft.category : lineDraft.itemCategorySnapshot,
        lineKind: isInlineCreate ? deriveLineKind(inlineItemDraft.category) : currentLineKind,
        unit: lineDraft.unit || (isInlineCreate ? inlineItemDraft.unit : ''),
        receivedCount: Math.max(1, Number(lineDraft.receivedCount || 1)),
        quantityPerUnit: Number(lineDraft.quantityPerUnit || 0),
        responsibleDepartment,
        draftItemPayload: isInlineCreate ? toDraftItemPayload(inlineItemDraft, lineDraft.targetLocationId) : {},
        status: lineDraft.acceptanceStatus === 'quarantined' ? 'quarantined' : 'ready'
    };
};

const STATUS_TONES = {
    draft: 'border-gray-200 bg-gray-100 text-gray-700',
    in_progress: 'border-sky-200 bg-sky-50 text-sky-700',
    needs_review: 'border-amber-200 bg-amber-50 text-amber-700',
    ready_to_receive: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    committed: 'border-gray-900 bg-gray-900 text-white',
    partially_quarantined: 'border-amber-300 bg-amber-100 text-amber-800',
    cancelled: 'border-rose-200 bg-rose-50 text-rose-700'
};

const isCompletedShipmentStatus = (status) => status === 'committed' || status === 'partially_quarantined';
const NEW_LINE_SENTINEL = '__new_line__';
const SECTION_TO_STEP = {
    identity: 'lines',
    requirements: 'verify',
    tracking: 'units'
};

const matchesInboxFilter = (shipment, filter) => {
    switch (filter) {
        case 'drafts':
            return shipment.status === 'draft' || shipment.status === 'in_progress';
        case 'needs_review':
            return shipment.status === 'needs_review';
        case 'ready':
            return shipment.status === 'ready_to_receive';
        case 'completed':
            return isCompletedShipmentStatus(shipment.status);
        default:
            return true;
    }
};

export const ReceivingPanel = ({ initialItemId, className }) => {
    const queryClient = useQueryClient();
    const { items, locations } = useInventory();
    const { user, hasAnyRole } = useAuth();
    const [surfaceMode, setSurfaceMode] = useState('setup');
    const [focusedSection, setFocusedSection] = useState('identity');
    const hydratedShipmentIdRef = useRef(null);

    const session = useReceivingSession({
        createLineDraft,
        createBlankInlineItem,
        formatDateToken,
        initialDepartment: DEFAULT_DEPARTMENT
    });

    const {
        sessionShipmentIds,
        activeShipmentId,
        currentStep,
        currentPrompt,
        selectedLineId,
        selectedInboxShipmentId,
        inboxFilter,
        shipmentDraft,
        lineDraft,
        inlineItemDraft,
        unitDrafts,
        internalPrefix,
        internalStart,
        searchTerm,
        itemSearchTerm,
        isInlineCreate,
        isMutating,
        successMessage,
        errorMessage
    } = session.state;

    const {
        setSessionShipmentIds,
        setActiveShipmentId,
        setCurrentStep,
        setCurrentPrompt,
        setSelectedLineId,
        setSelectedInboxShipmentId,
        setInboxFilter,
        setShipmentDraft,
        setLineDraft,
        setInlineItemDraft,
        setUnitDrafts,
        setInternalPrefix,
        setInternalStart,
        setSearchTerm,
        setItemSearchTerm,
        setIsInlineCreate,
        setIsMutating,
        setSuccessMessage,
        setErrorMessage
    } = session.actions;

    const { deferredSearchTerm, deferredItemSearch } = session.deferred;
    const {
        seededRef,
        itemSearchRef,
        supplierFieldRef,
        referenceFieldRef,
        receivedAtFieldRef,
        departmentFieldRef,
        locationFieldRef,
        sdsFieldRef
    } = session.refs;

    const canReceive = hasAnyRole(['master_admin', 'admin', 'lab_tech']);
    const canManageSuppliers = canReceive;

    const { data: suppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => materialsRepo.listSuppliers(),
        staleTime: 1000 * 60 * 5
    });

    const { data: homeShipments = [] } = useQuery({
        queryKey: ['receiving', 'shipments'],
        queryFn: () => receivingRepo.listShipments({ limit: 60 }),
        staleTime: 1000 * 15,
        enabled: canReceive
    });

    const sessionShipmentQueries = useQueries({
        queries: (sessionShipmentIds || []).map((shipmentId) => ({
            queryKey: ['receiving', 'shipment', shipmentId],
            queryFn: () => receivingRepo.getShipment(shipmentId),
            enabled: Boolean(shipmentId) && canReceive,
            staleTime: 0
        }))
    });

    const sessionShipments = useMemo(
        () => sessionShipmentQueries.map((query) => query.data).filter(Boolean),
        [sessionShipmentQueries]
    );

    const activeShipment = useMemo(
        () => sessionShipments.find((shipment) => shipment.id === activeShipmentId) || null,
        [activeShipmentId, sessionShipments]
    );

    const activeShipmentLoading = sessionShipmentQueries.some((query) => query.isFetching);

    const refetchSessionShipments = async () => {
        await Promise.all(sessionShipmentQueries.map((query) => query.refetch?.()).filter(Boolean));
    };

    const itemsById = useMemo(() => items.reduce((acc, item) => {
        acc[item.id] = item;
        return acc;
    }, {}), [items]);

    const locationsById = useMemo(() => locations.reduce((acc, location) => {
        acc[location.id] = location;
        return acc;
    }, {}), [locations]);

    const filteredItems = useMemo(() => {
        const term = String(deferredItemSearch || '').trim().toLowerCase();
        if (!term) return items.slice(0, 6);
        return items.filter((item) => item.name.toLowerCase().includes(term)).slice(0, 6);
    }, [items, deferredItemSearch]);

    const selectedLine = useMemo(
        () => (activeShipment?.lines || []).find((line) => line.id === selectedLineId) || null,
        [activeShipment, selectedLineId]
    );

    const previewLine = useMemo(() => ({
        ...lineDraft,
        itemNameSnapshot: isInlineCreate ? inlineItemDraft.name : lineDraft.itemNameSnapshot,
        itemCategorySnapshot: isInlineCreate ? inlineItemDraft.category : lineDraft.itemCategorySnapshot,
        lineKind: isInlineCreate ? deriveLineKind(inlineItemDraft.category) : lineDraft.lineKind,
        draftItemPayload: isInlineCreate ? toDraftItemPayload(inlineItemDraft, lineDraft.targetLocationId) : {},
        units: unitDrafts
    }), [inlineItemDraft, isInlineCreate, lineDraft, unitDrafts]);

    const workingLines = useMemo(
        () => (activeShipment?.lines || []).map((line) => (
            line.id === selectedLineId
                ? { ...line, ...previewLine, id: line.id, units: unitDrafts }
                : line
        )),
        [activeShipment, previewLine, selectedLineId, unitDrafts]
    );

    const shipmentSnapshot = useMemo(() => ({
        ...(activeShipment || {}),
        id: activeShipment?.id || activeShipmentId || 'shipment-preview',
        supplierId: shipmentDraft.supplierId,
        shipmentReference: shipmentDraft.shipmentReference,
        receivedAt: shipmentDraft.receivedAt,
        responsibleDepartment: shipmentDraft.responsibleDepartment,
        currentStep
    }), [activeShipment, activeShipmentId, currentStep, shipmentDraft]);

    const workspaceModelsById = useMemo(() => Object.fromEntries(
        sessionShipments.map((shipment) => {
            const isActiveShipment = shipment.id === activeShipmentId;
            return [shipment.id, buildReceivingWorkspaceModel({
                shipment: isActiveShipment ? shipmentSnapshot : shipment,
                lines: isActiveShipment ? workingLines : (shipment.lines || []),
                itemsById,
                locationsById,
                currentStep: isActiveShipment ? currentStep : (shipment.currentStep || 'arrival'),
                selectedLineId: isActiveShipment ? selectedLineId : null
            })];
        })
    ), [
        activeShipmentId,
        currentStep,
        itemsById,
        locationsById,
        selectedLineId,
        sessionShipments,
        shipmentSnapshot,
        workingLines
    ]);

    const workspaceModel = workspaceModelsById[activeShipmentId] || buildReceivingWorkspaceModel({
        shipment: shipmentSnapshot,
        lines: workingLines,
        itemsById,
        locationsById,
        currentStep,
        selectedLineId
    });

    const shipmentValidation = useMemo(
        () => validateShipmentDraft({
            shipment: shipmentSnapshot,
            lines: workingLines,
            itemsById,
            locationsById,
            requireShipmentReadiness: true
        }),
        [itemsById, locationsById, shipmentSnapshot, workingLines]
    );

    const isCompletedShipment = isCompletedShipmentStatus(activeShipment?.status);
    const isCreatingLine = selectedLineId === NEW_LINE_SENTINEL;
    const currentLineKind = deriveLineKind(previewLine.lineKind || previewLine.itemCategorySnapshot);
    const currentLineName = lineDisplayName(previewLine, previewLine.itemId ? itemsById[previewLine.itemId] : null);
    const visibleShipments = useMemo(() => {
        const term = String(deferredSearchTerm || '').trim().toLowerCase();
        if (!term) return homeShipments;
        return homeShipments.filter((shipment) => {
            const supplierName = shipment.supplier?.name || '';
            return [shipment.shipmentReference, shipment.receivedByName, supplierName]
                .some((value) => String(value || '').toLowerCase().includes(term));
        });
    }, [deferredSearchTerm, homeShipments]);

    const filteredInboxShipments = useMemo(
        () => visibleShipments.filter((shipment) => matchesInboxFilter(shipment, inboxFilter)),
        [visibleShipments, inboxFilter]
    );

    const shipmentCards = useMemo(
        () => filteredInboxShipments.map((shipment) => buildReceivingShipmentCardModel(shipment)),
        [filteredInboxShipments]
    );

    const shipmentStatusTone = STATUS_TONES[activeShipment?.status] || STATUS_TONES.draft;

    const resolveLineSection = (lineId, explicitSection = null) => {
        if (explicitSection) return explicitSection;
        const lineModel = workspaceModel.lines.find((line) => line.id === lineId);
        return lineModel?.nextRequiredSection || 'identity';
    };

    const resolvePromptFromSection = (section = null) => {
        if (section === 'tracking') return 'item_labels';
        if (section === 'requirements') return 'item_sds';
        return 'item_identity';
    };

    const openItemSurface = ({ lineId = null, section = null, prompt = null } = {}) => {
        setSurfaceMode('item');
        if (lineId) {
            setSelectedLineId(lineId);
        }
        const targetSection = lineId
            ? resolveLineSection(lineId, section)
            : section || 'identity';
        setFocusedSection(targetSection);
        setCurrentPrompt(prompt || resolvePromptFromSection(targetSection));
        setCurrentStep(SECTION_TO_STEP[targetSection] || 'lines');
    };

    const openReviewSurface = () => {
        setSurfaceMode('review');
        setCurrentPrompt('review_shipment');
        setCurrentStep('review');
    };

    const openCheckpointSurface = (lineId = null) => {
        if (lineId) {
            setSelectedLineId(lineId);
        }
        setSurfaceMode('checkpoint');
        setCurrentPrompt('item_added');
        setCurrentStep('lines');
    };

    const openFinalizeSurface = () => {
        setSurfaceMode('finalize');
        setCurrentPrompt('finalize_receive');
        setCurrentStep('review');
    };

    const openSetupSurface = (prompt = 'setup_vendor') => {
        setSurfaceMode('setup');
        setCurrentPrompt(prompt);
        setCurrentStep('arrival');
    };

    const resolveNextInternalStart = (prefix, { excludeLineId = selectedLineId, fallbackStart = 1 } = {}) => (
        getNextInternalStart({
            prefix,
            lines: activeShipment?.lines || [],
            itemsById,
            excludeLineId: excludeLineId && excludeLineId !== NEW_LINE_SENTINEL ? excludeLineId : null,
            fallbackStart
        })
    );

    const resetInternalSeedForNewLine = () => {
        const prefix = defaultInternalPrefixFromLine({ itemNameSnapshot: '' }, activeShipmentId);
        setInternalPrefix(prefix);
        setInternalStart(resolveNextInternalStart(prefix, { excludeLineId: null }));
    };

    const invalidateReceivingQueries = async () => {
        await queryClient.invalidateQueries({ queryKey: ['receiving'] });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: LOTS_QUERY_KEYS.summary });
        await queryClient.invalidateQueries({ queryKey: ['lots'] });
    };

    const persistShipmentHeader = async (nextStep = currentStep) => {
        if (!activeShipmentId) return null;
        return receivingRepo.updateShipment(activeShipmentId, {
            ...shipmentDraft,
            currentStep: nextStep,
            receivedBy: user?.id || null,
            receivedByName: user?.display_name || user?.full_name || user?.email || 'System'
        });
    };

    const buildUnitsForLinePayload = (payload, existingUnits = unitDrafts, seed = {}) => {
        const item = payload.itemId ? itemsById[payload.itemId] : null;
        if (!lineRequiresTrackedPieces(payload, item)) return [];

        const prefix = seed.prefix || internalPrefix || defaultInternalPrefixFromLine(payload, activeShipmentId);
        const requestedStart = seed.start || internalStart || 1;
        const count = Math.max(1, Number(payload.receivedCount || 1));
        const nextAvailableStart = resolveNextInternalStart(prefix, {
            excludeLineId: null,
            fallbackStart: requestedStart
        });
        const firstMissingUnitIndex = Array.from({ length: count })
            .findIndex((_, index) => !String(existingUnits?.[index]?.proposedInternalId || '').trim());

        return buildUnitDrafts({
            prefix,
            start: firstMissingUnitIndex >= 0
                ? Math.max(1, nextAvailableStart - firstMissingUnitIndex)
                : requestedStart,
            count,
            existingUnits,
            defaultLocationId: payload.targetLocationId || '',
            defaultLabelState: payload.labelState || 'verified'
        });
    };

    const persistLinePayload = async ({
        lineId,
        payload,
        existingUnits = unitDrafts,
        nextStep = 'verify',
        seed = {}
    }) => {
        const nextUnits = buildUnitsForLinePayload(payload, existingUnits, seed);
        await receivingRepo.updateLine(lineId, payload);
        await receivingRepo.replaceUnits(lineId, nextUnits);
        await receivingRepo.updateShipment(activeShipmentId, { currentStep: nextStep });
        setUnitDrafts(nextUnits);
        return nextUnits;
    };

    const loadShipment = async (shipmentId, { append = false } = {}) => {
        setActiveShipmentId(shipmentId);
        setSessionShipmentIds((current) => (
            append
                ? Array.from(new Set([...current, shipmentId]))
                : [shipmentId]
        ));
        setSelectedInboxShipmentId(shipmentId);
        setSuccessMessage('');
        setErrorMessage('');
        await queryClient.invalidateQueries({ queryKey: ['receiving', 'shipment', shipmentId] });
    };

    const createShipment = async ({ seededItem = null } = {}) => {
        let seededSupplierId = '';
        if (seededItem) {
            const supplier = suppliers[0] || await materialsRepo.ensureSupplierByName('Direct stock receiving');
            seededSupplierId = supplier?.id || '';
            if (!suppliers[0]) {
                await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            }
        }

        const created = await receivingRepo.createShipment({
            supplierId: seededSupplierId,
            shipmentReference: '',
            receivedAt: new Date().toISOString(),
            receivedBy: user?.id || null,
            receivedByName: user?.display_name || user?.full_name || user?.email || 'System',
            responsibleDepartment: DEFAULT_DEPARTMENT,
            notes: '',
            status: 'draft',
            currentStep: 'arrival'
        });

        let seededLine = null;

        if (seededItem) {
            const payload = {
                ...createLineDraft({ item: seededItem, responsibleDepartment: DEFAULT_DEPARTMENT }),
                itemId: seededItem.id,
                itemNameSnapshot: seededItem.name,
                itemCategorySnapshot: seededItem.category,
                lineKind: deriveLineKind(seededItem.category),
                targetLocationId: seededItem.preferredStorage || '',
                status: 'draft'
            };
            seededLine = await receivingRepo.addLine({
                shipmentId: created.id,
                ...payload
            });
            await receivingRepo.updateShipment(created.id, { currentStep: 'lines' });
        }

        await invalidateReceivingQueries();
        setSessionShipmentIds([created.id]);
        setActiveShipmentId(created.id);
        setSelectedLineId(seededLine?.id || null);
        setCurrentStep(seededItem ? 'lines' : 'arrival');
        setSurfaceMode(seededItem ? 'item' : 'setup');
        setCurrentPrompt(seededItem ? 'item_package' : 'setup_vendor');
        setFocusedSection('identity');

        return created;
    };

    useEffect(() => {
        if (!canReceive) return;
        if (!initialItemId || seededRef.current === initialItemId || !items.length || activeShipmentId) return;
        const seededItem = items.find((item) => item.id === initialItemId);
        if (!seededItem) return;

        const run = async () => {
            setIsMutating(true);
            try {
                await createShipment({ seededItem });
                seededRef.current = initialItemId;
            } catch (error) {
                setErrorMessage(error.message);
            } finally {
                setIsMutating(false);
            }
        };

        run();
    }, [activeShipmentId, canReceive, initialItemId, items, seededRef, setErrorMessage, setIsMutating]);

    useEffect(() => {
        if (!activeShipment) {
            hydratedShipmentIdRef.current = null;
            return;
        }

        const isNewShipment = hydratedShipmentIdRef.current !== activeShipment.id;
        setShipmentDraft({
            supplierId: activeShipment.supplierId || '',
            shipmentReference: activeShipment.shipmentReference || '',
            receivedAt: activeShipment.receivedAt ? new Date(activeShipment.receivedAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
            responsibleDepartment: activeShipment.responsibleDepartment || DEFAULT_DEPARTMENT,
            notes: activeShipment.notes || ''
        });

        const seededDirectShipmentIsStillHydrating = isNewShipment
            && Boolean(initialItemId)
            && Boolean(activeShipment.supplierId)
            && activeShipment.lines.length === 0;

        if (seededDirectShipmentIsStillHydrating) {
            return;
        }

        hydratedShipmentIdRef.current = activeShipment.id;
        setCurrentStep(activeShipment.currentStep || 'arrival');
        if (isNewShipment) {
            const isSeededItemShipment = Boolean(initialItemId)
                && activeShipment.lines.some((line) => line.itemId === initialItemId);
            const defaultItemPrompt = workspaceModel.selectedLine?.nextRequiredSection === 'tracking'
                ? 'item_labels'
                : workspaceModel.selectedLine?.nextRequiredSection === 'requirements'
                    ? 'item_sds'
                    : 'item_identity';
            setSurfaceMode(workspaceModel.surfaceMode);
            setCurrentPrompt(
                isSeededItemShipment
                    ? 'item_package'
                    : workspaceModel.surfaceMode === 'setup'
                    ? 'setup_vendor'
                    : workspaceModel.surfaceMode === 'review'
                        ? 'review_shipment'
                        : workspaceModel.surfaceMode === 'finalize'
                            ? 'finalize_receive'
                            : defaultItemPrompt
            );
            setFocusedSection(workspaceModel.focusedSection);
            setItemSearchTerm('');
        }

        if (activeShipment.lines.length > 0) {
            setSelectedLineId((current) => {
                if (current && current !== NEW_LINE_SENTINEL) return current;
                return workspaceModel.selectedLine?.id || activeShipment.lines[0].id;
            });
        } else {
            setSelectedLineId(null);
        }
    }, [activeShipment, initialItemId, setCurrentPrompt, setCurrentStep, setItemSearchTerm, setSelectedLineId, setShipmentDraft, workspaceModel.focusedSection, workspaceModel.selectedLine?.id, workspaceModel.surfaceMode]);

    useEffect(() => {
        if (!filteredInboxShipments.length) {
            setSelectedInboxShipmentId(null);
            return;
        }

        if (!filteredInboxShipments.some((shipment) => shipment.id === selectedInboxShipmentId)) {
            setSelectedInboxShipmentId(filteredInboxShipments[0].id);
        }
    }, [filteredInboxShipments, selectedInboxShipmentId, setSelectedInboxShipmentId]);

    useEffect(() => {
        if (!selectedLine) {
            setLineDraft(createLineDraft({ responsibleDepartment: shipmentDraft.responsibleDepartment }));
            setInlineItemDraft(createBlankInlineItem());
            setIsInlineCreate(false);
            setUnitDrafts([]);
            resetInternalSeedForNewLine();
            return;
        }

        setLineDraft({
            ...createLineDraft({
                position: selectedLine.position,
                responsibleDepartment: selectedLine.responsibleDepartment || shipmentDraft.responsibleDepartment
            }),
            ...selectedLine,
            units: selectedLine.units || []
        });
        setInlineItemDraft(mapLineToInlineDraft(selectedLine));
        setIsInlineCreate(Boolean(selectedLine.draftItemPayload && Object.keys(selectedLine.draftItemPayload).length > 0 && !selectedLine.itemId));
        setUnitDrafts(selectedLine.units || []);

        const seed = deriveInternalSeedFromUnits(selectedLine.units || [], selectedLine, activeShipmentId);
        setInternalPrefix(seed.prefix);
        setInternalStart(seed.start);
    }, [
        selectedLine,
        setInlineItemDraft,
        setInternalPrefix,
        setInternalStart,
        setIsInlineCreate,
        setLineDraft,
        setUnitDrafts,
        shipmentDraft.responsibleDepartment
    ]);

    const handleCreateShipment = async () => {
        setIsMutating(true);
        setSuccessMessage('');
        setErrorMessage('');

        try {
            await createShipment();
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleDuplicateQueueShipment = async (shipmentId) => {
        if (!shipmentId) return;

        setIsMutating(true);
        setErrorMessage('');

        try {
            const sourceShipment = await receivingRepo.getShipment(shipmentId);
            const duplicatedShipment = await receivingRepo.createShipment({
                supplierId: sourceShipment.supplierId || '',
                shipmentReference: sourceShipment.shipmentReference
                    ? `${sourceShipment.shipmentReference} copy`
                    : 'Untitled shipment copy',
                receivedAt: sourceShipment.receivedAt || new Date().toISOString(),
                receivedBy: user?.id || null,
                receivedByName: user?.display_name || user?.full_name || user?.email || 'System',
                responsibleDepartment: sourceShipment.responsibleDepartment || DEFAULT_DEPARTMENT,
                notes: sourceShipment.notes || '',
                status: 'draft',
                currentStep: sourceShipment.lines?.length ? 'lines' : 'arrival'
            });

            for (const line of sourceShipment.lines || []) {
                const duplicatedLine = await receivingRepo.addLine({
                    shipmentId: duplicatedShipment.id,
                    itemId: line.itemId,
                    itemNameSnapshot: line.itemNameSnapshot,
                    itemCategorySnapshot: line.itemCategorySnapshot,
                    lineKind: line.lineKind,
                    receivedCount: line.receivedCount,
                    packageType: line.packageType,
                    packageTypeOther: line.packageTypeOther,
                    quantityPerUnit: line.quantityPerUnit,
                    unit: line.unit,
                    supplierLotNumber: line.supplierLotNumber,
                    manufacturer: line.manufacturer,
                    packaging: line.packaging,
                    concentration: line.concentration,
                    expiryDate: line.expiryDate,
                    sdsUrl: line.sdsUrl,
                    acceptanceStatus: line.acceptanceStatus,
                    labelState: line.labelState,
                    targetLocationId: line.targetLocationId,
                    responsibleDepartment: line.responsibleDepartment,
                    notes: line.notes,
                    draftItemPayload: line.draftItemPayload,
                    position: line.position,
                    status: line.status || 'draft'
                });

                await receivingRepo.replaceUnits(duplicatedLine.id, (line.units || []).map((unit) => ({
                    sequence: unit.sequence,
                    proposedInternalId: unit.proposedInternalId,
                    serialNumber: unit.serialNumber,
                    labelState: unit.labelState,
                    conditionState: unit.conditionState,
                    targetLocationId: unit.targetLocationId,
                    status: unit.status || 'draft'
                })));
            }

            await invalidateReceivingQueries();
            setSelectedInboxShipmentId(duplicatedShipment.id);
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleDeleteQueueShipment = async (shipmentId) => {
        if (!shipmentId) return;

        setIsMutating(true);
        setErrorMessage('');

        try {
            await receivingRepo.deleteShipment(shipmentId);
            if (selectedInboxShipmentId === shipmentId) {
                setSelectedInboxShipmentId(null);
            }
            await invalidateReceivingQueries();
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleRenameShipmentTitle = async (nextReference) => {
        if (!activeShipmentId) return;
        const shipmentReference = String(nextReference || '').trim();

        setShipmentDraft((current) => ({ ...current, shipmentReference }));
        setIsMutating(true);
        setErrorMessage('');

        try {
            await receivingRepo.updateShipment(activeShipmentId, {
                ...shipmentDraft,
                shipmentReference,
                currentStep,
                receivedBy: user?.id || null,
                receivedByName: user?.display_name || user?.full_name || user?.email || 'System'
            });
            await invalidateReceivingQueries();
            await refetchSessionShipments();
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleContinueFromSetup = async () => {
        if (!activeShipmentId) return;

        setIsMutating(true);
        setErrorMessage('');

        try {
            await persistShipmentHeader('lines');
            await invalidateReceivingQueries();
            await refetchSessionShipments();

            const nextLineId = selectedLineId && selectedLineId !== NEW_LINE_SENTINEL
                ? selectedLineId
                : workspaceModel.selectedLine?.id;

            if (nextLineId) {
                openItemSurface({ lineId: nextLineId });
            } else {
                const position = (activeShipment?.lines?.length || 0) + 1;
                setSelectedLineId(NEW_LINE_SENTINEL);
                setLineDraft(createLineDraft({
                    position,
                    responsibleDepartment: shipmentDraft.responsibleDepartment
                }));
                setInlineItemDraft({
                    ...createBlankInlineItem(),
                    category: 'chemical'
                });
                setIsInlineCreate(true);
                setItemSearchTerm('');
                setUnitDrafts([]);
                resetInternalSeedForNewLine();
                setCurrentPrompt('item_identity');
                openItemSurface({ section: 'identity' });
            }
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleEditShipment = () => {
        openSetupSurface('setup_vendor');
    };

    const handleSetFocusedSection = (section) => {
        openItemSurface({ lineId: selectedLineId && selectedLineId !== NEW_LINE_SENTINEL ? selectedLineId : null, section });
    };

    const handleStartNewLine = () => {
        const position = (activeShipment?.lines?.length || 0) + 1;
        setSelectedLineId(NEW_LINE_SENTINEL);
        setLineDraft(createLineDraft({
            position,
            responsibleDepartment: shipmentDraft.responsibleDepartment
        }));
        setInlineItemDraft({
            ...createBlankInlineItem(),
            category: 'chemical'
        });
        setIsInlineCreate(true);
        setItemSearchTerm('');
        setUnitDrafts([]);
        resetInternalSeedForNewLine();
        setSurfaceMode('item');
        setCurrentPrompt('item_identity');
        setFocusedSection('identity');
        setCurrentStep('lines');
        setSuccessMessage('');
        setErrorMessage('');
    };

    const handleReturnToItems = () => {
        if (!workspaceModel.headerReady) {
            openSetupSurface('setup_vendor');
            return;
        }

        const nextLineId = selectedLineId && selectedLineId !== NEW_LINE_SENTINEL
            ? selectedLineId
            : workspaceModel.selectedLine?.id || activeShipment?.lines?.[0]?.id || null;

        if (nextLineId) {
            openItemSurface({ lineId: nextLineId });
            return;
        }

        openReviewSurface();
    };

    const handleCreateSupplier = async (name, { applyToActiveShipment = true } = {}) => {
        const trimmedName = String(name || '').trim();
        if (!trimmedName) return null;

        setIsMutating(true);
        setErrorMessage('');

        try {
            const supplier = await materialsRepo.ensureSupplierByName(trimmedName);
            await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            if (applyToActiveShipment) {
                setShipmentDraft((current) => ({
                    ...current,
                    supplierId: supplier.id
                }));
                setSuccessMessage(`${supplier.name} is ready to use for this shipment.`);
            }
            return supplier;
        } catch (error) {
            setErrorMessage(error.message);
            return null;
        } finally {
            setIsMutating(false);
        }
    };

    const handleDeleteLine = async (lineId) => {
        if (!lineId) return;

        setIsMutating(true);
        setErrorMessage('');
        setSuccessMessage('');

        try {
            await receivingRepo.deleteLine(lineId);
            await receivingRepo.updateShipment(activeShipmentId, { currentStep: 'lines' });
            await invalidateReceivingQueries();
            await refetchSessionShipments();
            const freshShipment = await receivingRepo.getShipment(activeShipmentId);
            const remainingLines = freshShipment.lines || [];
            if (!remainingLines.length) {
                setSelectedLineId(null);
                if (workspaceModel.headerReady) {
                    openReviewSurface();
                } else {
                    openSetupSurface('setup_vendor');
                }
            } else if (selectedLineId === lineId) {
                const nextLineId = remainingLines[0].id;
                setSelectedLineId(nextLineId);
                setSurfaceMode('item');
                setCurrentPrompt('item_identity');
                setFocusedSection(resolveLineSection(nextLineId));
            }
            setCurrentStep('lines');
            setSuccessMessage('Item removed from the shipment.');
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleOpenLine = async (lineId, section = null, prompt = null) => {
        if (!lineId) return;
        openItemSurface({ lineId, section, prompt });
    };

    const handleSaveCurrentLine = async ({ silent = false } = {}) => {
        if (!activeShipmentId) return;

        setIsMutating(true);
        setErrorMessage('');
        if (!silent) {
            setSuccessMessage('');
        }

        try {
            const payload = toPersistedLinePayload({
                activeShipment,
                currentLineKind,
                inlineItemDraft,
                isInlineCreate,
                lineDraft,
                responsibleDepartment: shipmentDraft.responsibleDepartment,
                selectedLine
            });
            const nextStep = 'lines';

            await persistShipmentHeader(nextStep);

            let lineId = selectedLineId;
            const nextUnits = buildUnitsForLinePayload(payload, unitDrafts);

            if (isCreatingLine || !selectedLineId || !selectedLine) {
                const createdLine = await receivingRepo.addLine({
                    shipmentId: activeShipmentId,
                    ...payload
                });
                lineId = createdLine.id;
            } else {
                await receivingRepo.updateLine(selectedLineId, payload);
            }

            await receivingRepo.replaceUnits(lineId, nextUnits);
            await receivingRepo.updateShipment(activeShipmentId, { currentStep: nextStep });
            await invalidateReceivingQueries();
            await refetchSessionShipments();
            setSelectedLineId(lineId);
            setSurfaceMode('item');
            setCurrentStep(nextStep);
            if (!silent) {
                setSuccessMessage(isCreatingLine ? 'Item added to the shipment.' : 'Item changes saved.');
            }
            return lineId;
        } catch (error) {
            setErrorMessage(error.message);
            return null;
        } finally {
            setIsMutating(false);
        }
    };

    const handleGenerateUnits = () => {
        const payload = toPersistedLinePayload({
            activeShipment,
            currentLineKind,
            inlineItemDraft,
            isInlineCreate,
            lineDraft,
            responsibleDepartment: shipmentDraft.responsibleDepartment,
            selectedLine
        });
        const seed = {
            prefix: internalPrefix || defaultInternalPrefixFromLine(payload, activeShipmentId),
            start: internalStart || 1
        };
        setUnitDrafts(buildUnitsForLinePayload(payload, unitDrafts, seed));
    };

    const selectExistingItem = (item) => {
        setIsInlineCreate(false);
        setLineDraft((current) => ({
            ...current,
            itemId: item.id,
            itemNameSnapshot: item.name,
            itemCategorySnapshot: item.category,
            lineKind: deriveLineKind(item.category),
            unit: current.unit || item.unit || '',
            targetLocationId: current.targetLocationId || item.preferredStorage || '',
            sdsUrl: current.sdsUrl || item.sds_url || item.sdsUrl || ''
        }));
        setInlineItemDraft(createBlankInlineItem());
    };

    const handleCommitShipment = async () => {
        if (!activeShipmentId || isCompletedShipment) return;

        setIsMutating(true);
        setErrorMessage('');
        setSuccessMessage('');

        try {
            await persistShipmentHeader('review');

            if (selectedLineId && selectedLine && !isCreatingLine) {
                const payload = toPersistedLinePayload({
                    activeShipment,
                    currentLineKind,
                    inlineItemDraft,
                    isInlineCreate,
                    lineDraft,
                    responsibleDepartment: shipmentDraft.responsibleDepartment,
                    selectedLine
                });
                await persistLinePayload({
                    lineId: selectedLineId,
                    payload,
                    existingUnits: unitDrafts,
                    nextStep: 'review'
                });
            }

            const commitResult = await commitReceivingShipment({
                shipmentId: activeShipmentId,
                shipmentDraft,
                itemsById,
                locationsById
            });

            if (!commitResult.ok) {
                setCurrentStep('review');
                setSurfaceMode('finalize');
                setCurrentPrompt('finalize_receive');
                setErrorMessage(commitResult.message);
                await invalidateReceivingQueries();
                await refetchSessionShipments();
                return;
            }

            if (commitResult.printableLabels.length > 0) {
                openLabelPrintWindow(commitResult.printableLabels, 'Shipment Labels');
            }
            await invalidateReceivingQueries();
            await refetchSessionShipments();
            setCurrentStep('review');
            setSurfaceMode('finalize');
            setCurrentPrompt('finalize_receive');
            setSuccessMessage(commitResult.successMessage);
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleReprint = async () => {
        if (!activeShipmentId) return;
        setIsMutating(true);
        setErrorMessage('');

        try {
            const recent = await labelsRepo.getRecent({ shipmentId: activeShipmentId, limit: 200 });
            const printable = await prepareReceivingLabelsForPrint(recent.map((entry) => entry.label_payload || {}));
            if (!printable.length) {
                throw new Error('No printed labels are recorded for this shipment yet.');
            }
            openLabelPrintWindow(printable, 'Shipment Label Reprint');
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsMutating(false);
        }
    };

    const handleExitSession = () => {
        setSessionShipmentIds([]);
        setActiveShipmentId(null);
        setSelectedLineId(null);
        setSurfaceMode('setup');
        setCurrentPrompt('setup_vendor');
        setFocusedSection('identity');
        setSuccessMessage('');
        setErrorMessage('');
    };

    const handleOpenVendorShipment = (shipmentId, target = {}) => {
        if (!shipmentId) return;
        const vendorWorkspace = workspaceModelsById[shipmentId];
        setActiveShipmentId(shipmentId);
        setSelectedLineId(target.lineId || vendorWorkspace?.selectedLine?.id || null);
        setSurfaceMode(target.surfaceMode || vendorWorkspace?.surfaceMode || 'setup');
        setFocusedSection(target.focusedSection || vendorWorkspace?.focusedSection || 'identity');
        setCurrentStep(target.currentStep || vendorWorkspace?.currentStep || 'arrival');
        setSuccessMessage('');
        setErrorMessage('');
    };

    const resolveSupplierRecord = async (supplierName) => {
        const trimmedName = String(supplierName || '').trim();
        if (!trimmedName) return null;

        return suppliers.find((supplier) => String(supplier.name || '').trim().toLowerCase() === trimmedName.toLowerCase())
            || handleCreateSupplier(trimmedName, { applyToActiveShipment: false });
    };

    const handleAssignSupplierToActiveShipment = async (supplierName) => {
        if (!activeShipmentId) return null;

        const supplier = await resolveSupplierRecord(supplierName);
        if (!supplier?.id) return null;

        setIsMutating(true);
        setErrorMessage('');

        try {
            await receivingRepo.updateShipment(activeShipmentId, {
                ...shipmentDraft,
                supplierId: supplier.id,
                currentStep,
                receivedBy: user?.id || null,
                receivedByName: user?.display_name || user?.full_name || user?.email || 'System'
            });
            setShipmentDraft((current) => ({ ...current, supplierId: supplier.id }));
            await invalidateReceivingQueries();
            await refetchSessionShipments();
            setSuccessMessage(`${supplier.name} is now attached to this intake.`);
            return supplier;
        } catch (error) {
            setErrorMessage(error.message);
            return null;
        } finally {
            setIsMutating(false);
        }
    };

    const handleAddVendorShipment = async (supplierName) => {
        const supplier = await resolveSupplierRecord(supplierName);
        if (!supplier?.id) return null;

        setIsMutating(true);
        setErrorMessage('');

        try {
            const created = await receivingRepo.createShipment({
                supplierId: supplier.id,
                shipmentReference: '',
                receivedAt: new Date().toISOString(),
                receivedBy: user?.id || null,
                receivedByName: user?.display_name || user?.full_name || user?.email || 'System',
                responsibleDepartment: DEFAULT_DEPARTMENT,
                notes: '',
                status: 'draft',
                currentStep: 'arrival'
            });
            await invalidateReceivingQueries();
            setSessionShipmentIds((current) => Array.from(new Set([...current, created.id])));
            handleOpenVendorShipment(created.id, {
                surfaceMode: 'setup',
                focusedSection: 'identity',
                currentStep: 'arrival'
            });
            return created;
        } catch (error) {
            setErrorMessage(error.message);
            return null;
        } finally {
            setIsMutating(false);
        }
    };

    const stepPanelProps = {
        surfaceMode,
        currentPrompt,
        focusedSection,
        workspaceModel: {
            ...workspaceModel
        },
        shipmentDraft,
        lineDraft,
        inlineItemDraft,
        unitDrafts,
        isInlineCreate,
        isMutating,
        isCompletedShipment,
        isCreatingLine,
        itemSearchTerm,
        internalPrefix,
        internalStart,
        headerCollapsed: surfaceMode !== 'setup' && workspaceModel.headerCollapsed,
        resources: {
            suppliers,
            activeShipment,
            items,
            filteredItems,
            locations,
            shipmentValidation,
            canManageSuppliers
        },
        actions: {
            setShipmentDraft,
            setLineDraft,
            setInlineItemDraft,
            setUnitDrafts,
            setItemSearchTerm,
            setIsInlineCreate,
            setCurrentPrompt,
            setInternalPrefix,
            setInternalStart,
            selectExistingItem,
            onSelectLine: handleOpenLine,
            onStartNewLine: handleStartNewLine,
            onEditShipment: handleEditShipment,
            onContinueFromSetup: handleContinueFromSetup,
            onCreateSupplier: handleCreateSupplier,
            onSetFocusedSection: handleSetFocusedSection,
            onOpenReview: openReviewSurface,
            onOpenCheckpoint: openCheckpointSurface,
            onOpenFinalize: openFinalizeSurface,
            onReturnToItems: handleReturnToItems,
            onDeleteLine: handleDeleteLine,
            onSaveLine: handleSaveCurrentLine,
            onGenerateUnits: handleGenerateUnits,
            onCommitShipment: handleCommitShipment,
            onReprint: handleReprint
        },
        refs: {
            itemSearchRef,
            supplierFieldRef,
            referenceFieldRef,
            receivedAtFieldRef,
            departmentFieldRef,
            locationFieldRef,
            sdsFieldRef
        }
    };

    if (!canReceive) {
        return (
            <div className={clsx('rounded-[28px] border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm', className)}>
                Only lab material staff can access receiving.
            </div>
        );
    }

    if (!activeShipmentId) {
        return (
            <div className={clsx('h-full', className)}>
                <ReceivingQueueView
                    errorMessage={errorMessage}
                    shipmentCards={shipmentCards}
                    selectedShipmentId={selectedInboxShipmentId}
                    onSelectShipment={setSelectedInboxShipmentId}
                    inboxFilter={inboxFilter}
                    onFilterChange={setInboxFilter}
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    onCreateShipment={handleCreateShipment}
                    onOpenShipment={loadShipment}
                    onDuplicateShipment={handleDuplicateQueueShipment}
                    onDeleteShipment={handleDeleteQueueShipment}
                    isMutating={isMutating}
                />
            </div>
        );
    }

    return (
        <div className={clsx('h-full', className)}>
            <ReceivingActiveBay
                successMessage={successMessage}
                errorMessage={errorMessage}
                activeShipment={activeShipment}
                shipmentStatusTone={shipmentStatusTone}
                isCompletedShipment={isCompletedShipment}
                isMutating={isMutating}
                handleReprint={handleReprint}
                activeShipmentLoading={activeShipmentLoading}
                onExitSession={handleExitSession}
                stepPanelProps={stepPanelProps}
            />
        </div>
    );
};
