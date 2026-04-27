import React, { createContext, useContext, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useTraining } from './TrainingContext';
import { useToast } from './ToastContext';
import { labelsRepo } from '../lib/repositories/labelsRepo';
import { logsRepo } from '../lib/repositories/logsRepo';
import { materialsRepo } from '../lib/repositories/materialsRepo';
import { deriveWasteAreas } from '../lib/waste/wasteAreaState';
import { combineHazards, evaluateWasteCompatibility, getFillPercent, normalizeHazards } from '../lib/waste/compatibility';
import { isMissingWasteAreaCellColumnError, omitWasteAreaCellId } from '../lib/waste/containerPayload';
import { useConsumptionMutations } from '../hooks/queries/useConsumptionQuery';

const WasteContext = createContext();

export const useWaste = () => {
    const context = useContext(WasteContext);
    if (!context) {
        throw new Error('useWaste must be used within a WasteProvider');
    }
    return context;
};

export const WasteProvider = ({ children }) => {
    const queryClient = useQueryClient();
    const [scannedItem, setScannedItem] = useState(null);
    const { user } = useAuth();
    const { ensureActionAllowed } = useTraining();
    const { error: toastError } = useToast();
    const { consumeToWasteAtomic, logWasteAtomic } = useConsumptionMutations();

    // --- QUERIES ---

    const { data: containers = [] } = useQuery({
        queryKey: ['waste_containers'],
        queryFn: async () => {
            const [
                { data: containerRows, error: containerError },
                { data: entryRows, error: entryError },
                { data: disposalRows, error: disposalError },
                { data: findingRows, error: findingsError },
                { data: streamRows, error: streamsError }
            ] = await Promise.all([
                supabase
                    .from('waste_containers')
                    .select('*, location:locations(name)')
                    .order('created_at', { ascending: false }),
                supabase
                    .from('waste_entries')
                    .select('*')
                    .order('created_at', { ascending: false }),
                supabase
                    .from('waste_disposal_records')
                    .select('*')
                    .order('pickup_date', { ascending: false }),
                supabase
                    .from('storage_findings')
                    .select('*')
                    .not('waste_container_id', 'is', null)
                    .neq('status', 'resolved')
                    .order('detected_at', { ascending: false }),
                supabase
                    .from('waste_streams')
                    .select('*')
                    .eq('active', true)
            ]);

            if (containerError) throw containerError;
            if (entryError) throw entryError;
            if (disposalError) throw disposalError;
            if (findingsError) throw findingsError;
            if (streamsError) throw streamsError;

            const wasteStreamById = new Map((streamRows || []).map((stream) => [stream.id, stream]));

            return containerRows.map(container => {
                const entries = entryRows.filter(entry => entry.container_id === container.id);
                const disposalRecord = disposalRows.find(record => record.waste_container_id === container.id) || null;
                const findings = findingRows.filter(finding => finding.waste_container_id === container.id);
                const stream = wasteStreamById.get(container.waste_stream_id) || null;
                const totalQuantity = entries.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
                const accumulationStart = container.accumulation_start || (entries[entries.length - 1]?.created_at ?? null);
                return {
                    ...container,
                    locationName: container.location?.name || 'Unknown',
                    wasteStreamName: stream?.name || container.waste_stream || null,
                    hazardClassification: container.hazard_classification || stream?.hazard_classification || null,
                    incompatibilityProfile: container.incompatibility_profile || stream?.incompatibility_profile || [],
                    disposalRecord,
                    findings,
                    contents: entries,
                    currentLevel: totalQuantity,
                    accumulationStartDate: accumulationStart
                };
            });
        },
        enabled: true,
        refetchInterval: 8000
    });

    const { data: wasteStreams = [] } = useQuery({
        queryKey: ['waste_streams'],
        queryFn: () => materialsRepo.listWasteStreams(),
        staleTime: 1000 * 60 * 5
    });

    const { data: wasteAreaRows = [] } = useQuery({
        queryKey: ['waste_areas'],
        queryFn: async () => {
            const [
                { data: areaRows, error: areaError },
                { data: inspectionRows, error: inspectionError },
                { data: transferRows, error: transferError },
                { data: cellRows, error: cellError }
            ] = await Promise.all([
                supabase
                    .from('waste_areas')
                    .select('*, location:locations(name)')
                    .order('area_type', { ascending: true })
                    .order('name', { ascending: true }),
                supabase
                    .from('waste_area_inspections')
                    .select('*')
                    .order('inspected_at', { ascending: false }),
                supabase
                    .from('waste_area_transfers')
                    .select('*')
                    .order('transferred_at', { ascending: false }),
                supabase
                    .from('waste_area_cells')
                    .select('*')
                    .order('display_order', { ascending: true })
                    .order('name', { ascending: true })
            ]);

            const missingCellsTable = cellError && (
                cellError.code === '42P01' ||
                cellError.code === 'PGRST205' ||
                /waste_area_cells/i.test(cellError.message || '')
            );

            if (areaError) throw areaError;
            if (inspectionError) throw inspectionError;
            if (transferError) throw transferError;
            if (cellError && !missingCellsTable) throw cellError;

            return (areaRows || []).map((area) => ({
                ...area,
                locationName: area.location?.name || 'Unassigned',
                inspections: (inspectionRows || []).filter((entry) => entry.waste_area_id === area.id),
                transfers: (transferRows || []).filter(
                    (entry) => entry.from_area_id === area.id || entry.to_area_id === area.id
                ),
                cells: (cellRows || []).filter((entry) => entry.waste_area_id === area.id)
            }));
        }
    });

    // 2. Fetch Manifests
    const { data: manifests = [] } = useQuery({
        queryKey: ['waste_manifests'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('waste_manifests')
                .select('*')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data.map(m => ({
                id: m.id,
                manifestNumber: m.manifest_number,
                status: m.status,
                transporter: m.transporter,
                pickupDate: m.pickup_date,
                scheduledReturnDate: m.scheduled_return_date,
                createdAt: m.created_at,
                containers: m.container_ids || []
            }));
        }
    });

    // --- MUTATIONS ---

    const createContainerMutation = useMutation({
        mutationFn: async (payload) => {
            const { data, error } = await supabase
                .from('waste_containers')
                .insert([payload])
                .select('*')
                .single();
            if (error) {
                if (isMissingWasteAreaCellColumnError(error, payload)) {
                    const fallbackPayload = omitWasteAreaCellId(payload);
                    const fallback = await supabase
                        .from('waste_containers')
                        .insert([fallbackPayload])
                        .select('*')
                        .single();
                    if (fallback.error) throw fallback.error;
                    return fallback.data;
                }

                throw error;
            }
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const updateContainerMutation = useMutation({
        mutationFn: async ({ id, updates }) => {
            const { data, error } = await supabase
                .from('waste_containers')
                .update(updates)
                .eq('id', id)
                .select('*')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const updateWasteStatusMutation = useMutation({
        mutationFn: async ({ containerId, status, reason }) => {
            const { data, error } = await supabase.rpc('atomic_update_waste_container_status', {
                p_container_id: containerId,
                p_status: status,
                p_reason: reason || 'Status update',
                p_actor_user_id: user?.id || null,
                p_user_name: user?.display_name || user?.full_name || user?.email || 'System'
            });
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const closeWasteContainerMutation = useMutation({
        mutationFn: async ({ containerId, payload }) => {
            const { data, error } = await supabase.rpc('atomic_close_waste_container', {
                p_container_id: containerId,
                p_contractor_name: payload.contractorName,
                p_pickup_date: payload.pickupDate,
                p_receipt_reference: payload.receiptReference || null,
                p_certificate_reference: payload.certificateReference || null,
                p_route_notes: payload.routeNotes || null,
                p_closure_notes: payload.closureNotes || null,
                p_actor_user_id: user?.id || null,
                p_user_name: user?.display_name || user?.full_name || user?.email || 'System'
            });
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const createManifestMutation = useMutation({
        mutationFn: async ({ containerIds, details }) => {
            const manifestNumber = `MAN-${Date.now()}`;
            const { data, error } = await supabase
                .from('waste_manifests')
                .insert([{
                    manifest_number: manifestNumber,
                    transporter: details.transporter,
                    scheduled_return_date: details.scheduledReturnDate,
                    container_ids: containerIds,
                    status: 'open'
                }])
                .select('*')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_manifests']);
        }
    });

    const createWasteAreaMutation = useMutation({
        mutationFn: async (payload) => {
            const { data, error } = await supabase
                .from('waste_areas')
                .insert([payload])
                .select('*, location:locations(name)')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_areas']);
        }
    });

    const updateWasteAreaMutation = useMutation({
        mutationFn: async ({ id, updates }) => {
            const { data, error } = await supabase
                .from('waste_areas')
                .update(updates)
                .eq('id', id)
                .select('*, location:locations(name)')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_areas']);
        }
    });

    const createWasteAreaInspectionMutation = useMutation({
        mutationFn: async (payload) => {
            const { data, error } = await supabase
                .from('waste_area_inspections')
                .insert([payload])
                .select('*')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_areas']);
        }
    });

    const createWasteAreaCellMutation = useMutation({
        mutationFn: async (payload) => {
            const { data, error } = await supabase
                .from('waste_area_cells')
                .insert([payload])
                .select('*')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_areas']);
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const createWasteAreaTransferMutation = useMutation({
        mutationFn: async (payload) => {
            const { data, error } = await supabase
                .from('waste_area_transfers')
                .insert([payload])
                .select('*')
                .single();
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['waste_areas']);
            queryClient.invalidateQueries(['waste_containers']);
        }
    });

    const guardAction = async (actionKey, options) => {
        try {
            return await ensureActionAllowed(actionKey, options);
        } catch (err) {
            if (err.code === 'TRAINING_REQUIRED') {
                toastError(err.message);
            }
            throw err;
        }
    };

    const derivedWasteAreas = useMemo(
        () =>
            deriveWasteAreas({
                wasteAreas: wasteAreaRows.map((area) => ({
                    ...area,
                    allowedWasteStreams: wasteStreams.filter((stream) =>
                        (area.allowed_waste_stream_ids || []).includes(stream.id)
                    )
                })),
                bins: containers
            }),
        [containers, wasteAreaRows, wasteStreams]
    );

    const getContainerHazards = (container) =>
        combineHazards(
            container?.hazard_groups || [],
            container?.hazardGroups || [],
            container?.incompatibility_profile || [],
            container?.incompatibilityProfile || [],
            (container?.contents || []).flatMap((entry) => entry.hazard_groups || entry.hazardGroups || [])
        );

    const getWasteInputHazards = (itemOrLot = {}) =>
        combineHazards(
            itemOrLot.hazardGroups || [],
            itemOrLot.hazard_groups || [],
            itemOrLot.hazardTags || [],
            itemOrLot.hazards || [],
            itemOrLot.incompatibilityProfile || [],
            itemOrLot.incompatibility_profile || [],
            itemOrLot.item?.hazardTags || [],
            itemOrLot.item?.hazardGroups || [],
            itemOrLot.item?.hazard_groups || [],
            itemOrLot.lot?.hazardGroups || [],
            itemOrLot.lot?.hazard_groups || []
        );

    const getAreaForContainer = (container) =>
        derivedWasteAreas.find((area) => area.id === container?.waste_area_id) || null;

    const getCellForContainer = (container, area = getAreaForContainer(container)) => {
        if (!area) return null;
        const cellId = container?.waste_area_cell_id || container?.wasteAreaCellId;
        return area.cells?.find((cell) => cell.id === cellId) || area.cells?.[0] || null;
    };

    const getCellContainers = (area, cell) => {
        if (!area || !cell) return [];
        if (cell.isSynthetic) {
            return containers.filter((container) => container.waste_area_id === area.id);
        }
        return containers.filter((container) =>
            container.waste_area_id === area.id &&
            (container.waste_area_cell_id || container.wasteAreaCellId) === cell.id
        );
    };

    const mergeCompatibilityBlockers = (evaluation, blockers = []) => {
        const normalizedBlockers = blockers.filter(Boolean);
        if (!normalizedBlockers.length) return evaluation;
        const allBlockers = Array.from(new Set([...normalizedBlockers, ...evaluation.blockers]));
        return {
            ...evaluation,
            ok: false,
            severity: 'high',
            blockers: allBlockers,
            message: allBlockers[0] || evaluation.message
        };
    };

    const evaluateDestinationCompatibility = ({
        area,
        cell,
        incomingHazards = [],
        wasteStreamId = null,
        existingHazards = []
    }) => {
        const destinationStatus = area?.status === 'blocked' || cell?.status === 'blocked' ? 'blocked' : 'active';
        const allowedWasteStreamIds = cell?.allowed_waste_stream_ids?.length
            ? cell.allowed_waste_stream_ids
            : area?.allowed_waste_stream_ids || [];

        return evaluateWasteCompatibility({
            incomingHazards,
            existingHazards,
            allowedWasteStreamIds,
            wasteStreamId,
            allowedHazardGroups: cell?.allowed_hazard_groups || [],
            incompatibleHazardGroups: cell?.incompatible_hazard_groups || [],
            destinationStatus
        });
    };

    const findCompatibleCell = (area, { preferredCellId = null, incomingHazards = [], wasteStreamId = null } = {}) => {
        if (!area) return { cell: null, evaluation: mergeCompatibilityBlockers(evaluateWasteCompatibility(), ['Waste area not found.']) };
        const activeCells = (area.cells || []).filter((cell) => cell.status !== 'blocked');
        const cells = activeCells.length ? activeCells : (area.cells || []);
        const orderedCells = [
            ...cells.filter((cell) => preferredCellId && cell.id === preferredCellId),
            ...cells.filter((cell) => !preferredCellId || cell.id !== preferredCellId)
        ];

        const evaluated = orderedCells.map((cell) => {
            const existingHazards = getCellContainers(area, cell).flatMap((container) => getContainerHazards(container));
            return {
                cell,
                evaluation: evaluateDestinationCompatibility({
                    area,
                    cell,
                    incomingHazards,
                    wasteStreamId,
                    existingHazards
                })
            };
        });

        return evaluated.find((entry) => entry.evaluation.ok) || evaluated[0] || {
            cell: null,
            evaluation: mergeCompatibilityBlockers(evaluateWasteCompatibility({ incomingHazards }), ['No compatibility cell is available in this area.'])
        };
    };

    // --- PUBLIC API ---

    const evaluateWasteEntryCompatibility = (containerId, incomingHazards = []) => {
        const container = containers.find((entry) => entry.id === containerId) || null;
        if (!container) {
            return mergeCompatibilityBlockers(
                evaluateWasteCompatibility({ incomingHazards }),
                ['Waste container not found.']
            );
        }

        const area = getAreaForContainer(container);
        const cell = getCellForContainer(container, area);
        const sameCellHazards = getCellContainers(area, cell)
            .filter((entry) => entry.id !== container.id)
            .flatMap((entry) => getContainerHazards(entry));
        const existingHazards = combineHazards(getContainerHazards(container), sameCellHazards);
        const evaluation = evaluateDestinationCompatibility({
            area,
            cell,
            incomingHazards,
            wasteStreamId: container.waste_stream_id || null,
            existingHazards
        });

        return mergeCompatibilityBlockers(evaluation, [
            container.status !== 'open' ? `Container is ${container.status || 'not open'} and cannot receive new waste.` : null,
            !area ? 'Waste area is required before adding waste.' : null,
            !cell ? 'Compatibility cell is required before adding waste.' : null
        ]);
    };

    const suggestWasteDestinations = (itemOrLot = {}) => {
        const incomingHazards = getWasteInputHazards(itemOrLot);
        return containers
            .filter((container) => container.status === 'open')
            .map((container) => {
                const area = getAreaForContainer(container);
                const cell = getCellForContainer(container, area);
                const evaluation = evaluateWasteEntryCompatibility(container.id, incomingHazards);
                return {
                    container,
                    area,
                    cell,
                    evaluation,
                    fillPercent: getFillPercent(container.currentLevel || 0, container.capacity || 0)
                };
            })
            .sort((left, right) => {
                if (left.evaluation.ok !== right.evaluation.ok) return left.evaluation.ok ? -1 : 1;
                if ((left.area?.areaType === 'local_accumulation') !== (right.area?.areaType === 'local_accumulation')) {
                    return left.area?.areaType === 'local_accumulation' ? -1 : 1;
                }
                return left.fillPercent - right.fillPercent;
            });
    };

    const createContainer = async (payload) => {
        const area = derivedWasteAreas.find((candidate) => candidate.id === payload.wasteAreaId) || null;
        const stream = wasteStreams.find((candidate) => candidate.id === payload.wasteStreamId) || null;
        if (!stream) {
            throw new Error('Waste stream classification is required.');
        }

        if (!area) {
            throw new Error('Waste area is required.');
        }

        if (area.status === 'blocked') {
            throw new Error('Blocked waste areas cannot receive new containers.');
        }

        if (
            area.allowed_waste_stream_ids?.length > 0 &&
            !area.allowed_waste_stream_ids.includes(stream.id)
        ) {
            throw new Error('Selected waste stream is not allowed in this waste area.');
        }

        const incomingHazards = combineHazards(
            payload.hazardGroups || [],
            stream.hazard_groups || [],
            stream.hazardGroups || [],
            stream.incompatibility_profile || [],
            stream.incompatibilityProfile || []
        );
        const target = findCompatibleCell(area, {
            preferredCellId: payload.wasteAreaCellId || payload.waste_area_cell_id || null,
            incomingHazards,
            wasteStreamId: stream.id
        });

        if (!target.evaluation.ok) {
            throw new Error(target.evaluation.message || 'Selected compatibility cell cannot accept this waste.');
        }

        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const created = await createContainerMutation.mutateAsync({
            label: payload.label,
            container_type: payload.containerType || null,
            waste_stream_id: stream.id,
            waste_stream: stream.name,
            hazard_classification: payload.hazardClassification || stream.hazardClassification || null,
            incompatibility_profile: payload.incompatibilityProfile || stream.incompatibilityProfile || [],
            hazard_groups: payload.hazardGroups || [],
            status: payload.status || 'open',
            accumulation_start: payload.accumulationStart || null,
            location_id: area.location_id || null,
            approved_location_id: area.location_id || null,
            waste_area_id: area.id,
            waste_area_cell_id: target.cell?.isSynthetic ? null : target.cell?.id || null,
            responsible_user_id: actorUserId,
            responsible_name: payload.responsibleName || userName,
            responsible_department: payload.responsibleDepartment || null,
            capacity: payload.capacity || 5000,
            notes: payload.notes || null
        });

        await logsRepo.logActivity({
            action: 'Created',
            entity_type: 'waste',
            entity_id: created.id,
            item_name: created.label,
            details: 'Waste container created',
            reason: 'Waste setup',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return created;
    };

    const addWasteEntry = async ({
        containerId,
        lotId,
        itemName,
        hazardGroups,
        quantity,
        unit,
        notes
    }) => {
        await guardAction('add_waste_entry');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        if (lotId) {
            return addWasteFromLot({
                containerId,
                lotId,
                itemName,
                hazardGroups,
                quantity,
                unit,
                notes
            });
        }

        const compatibility = evaluateWasteEntryCompatibility(containerId, hazardGroups || []);
        if (!compatibility.ok) {
            throw new Error(compatibility.message || 'This waste is not compatible with the selected container.');
        }

        const created = await logWasteAtomic.mutateAsync({
            container_id: containerId,
            item_name: itemName,
            hazard_groups: hazardGroups || [],
            quantity: Number(quantity),
            unit: unit || null,
            notes: notes || null,
            actor_user_id: actorUserId,
            user_name: userName
        });

        queryClient.invalidateQueries(['waste_containers']);
        return created;
    };

    const addWasteFromLot = async ({
        containerId,
        lotId,
        itemName,
        hazardGroups,
        quantity,
        unit,
        notes,
        acknowledged = false
    }) => {
        await guardAction('add_waste_entry', { acknowledged });
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        const compatibility = evaluateWasteEntryCompatibility(containerId, hazardGroups || []);
        if (!compatibility.ok) {
            throw new Error(compatibility.message || 'This waste is not compatible with the selected container.');
        }

        const result = await consumeToWasteAtomic.mutateAsync({
            lot_id: lotId,
            container_id: containerId,
            quantity: Number(quantity),
            unit: unit || null,
            item_name: itemName,
            hazard_groups: hazardGroups || [],
            notes: notes || null,
            actor_user_id: actorUserId,
            user_name: userName
        });

        queryClient.invalidateQueries(['waste_containers']);
        return result;
    };

    const updateContainerStatus = async ({ containerId, status }) => {
        await guardAction('update_waste_status');
        const normalizedStatus = status === 'ready' ? 'ready_for_pickup' : status;
        const updated = await updateWasteStatusMutation.mutateAsync({
            containerId,
            status: normalizedStatus,
            reason: 'Status update'
        });
        return updated;
    };

    const closeContainer = async ({ containerId, contractorName, pickupDate, receiptReference, certificateReference, routeNotes, closureNotes }) => {
        await guardAction('update_waste_status');

        const container = containers.find((entry) => entry.id === containerId);
        const area = derivedWasteAreas.find((entry) => entry.id === container?.waste_area_id);

        if (area?.areaType === 'local_accumulation') {
            throw new Error('Transfer the waste container to central storage before closure.');
        }

        if (!contractorName || !pickupDate) {
            throw new Error('Contractor identity and pickup date are required for waste closure.');
        }

        const updated = await closeWasteContainerMutation.mutateAsync({
            containerId,
            payload: {
                contractorName,
                pickupDate,
                receiptReference,
                certificateReference,
                routeNotes,
                closureNotes
            }
        });

        return updated;
    };

    const createManifest = async (containerIds, details) => {
        await guardAction('create_waste_manifest');
        const manifest = await createManifestMutation.mutateAsync({ containerIds, details });
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        await logsRepo.logActivity({
            action: 'Created',
            entity_type: 'waste',
            entity_id: manifest.id,
            item_name: manifest.manifest_number || 'Manifest',
            details: `Manifest created for ${containerIds.length} container(s)`,
            reason: 'Waste manifest',
            user_name: userName,
            actor_user_id: actorUserId
        });
        return manifest;
    };

    const createWasteArea = async ({
        name,
        areaType,
        locationId,
        responsibleName,
        allowedWasteStreamIds,
        maxVolumeMl,
        inspectionFrequencyDays,
        accessRoles,
        hazardProfile,
        signageProfile,
        sceneLayout
    }) => {
        await guardAction('update_waste_status');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        const created = await createWasteAreaMutation.mutateAsync({
            name,
            area_type: areaType,
            location_id: locationId || null,
            responsible_user_id: actorUserId,
            responsible_name: responsibleName || userName,
            allowed_waste_stream_ids: allowedWasteStreamIds || [],
            max_volume_ml: Number(maxVolumeMl || 5000),
            inspection_frequency_days: Number(inspectionFrequencyDays || 7),
            access_roles: accessRoles || ['teacher', 'lab_tech', 'admin', 'master_admin'],
            hazard_profile: hazardProfile || {},
            signage_profile: signageProfile || {},
            scene_layout: sceneLayout || {}
        });

        await logsRepo.logActivity({
            action: 'Created',
            entity_type: 'waste',
            entity_id: created.id,
            item_name: created.name,
            details: `Waste area created (${created.area_type})`,
            reason: 'Waste area setup',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return created;
    };

    const updateWasteArea = async ({ areaId, updates }) => {
        await guardAction('update_waste_status');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const updated = await updateWasteAreaMutation.mutateAsync({ id: areaId, updates });

        await logsRepo.logActivity({
            action: 'Updated',
            entity_type: 'waste',
            entity_id: areaId,
            item_name: updated.name,
            details: 'Waste area updated',
            reason: 'Waste area control',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return updated;
    };

    const createWasteAreaInspection = async ({ areaId, result, notes, inspectedAt, nextDueDate }) => {
        await guardAction('update_waste_status');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const created = await createWasteAreaInspectionMutation.mutateAsync({
            waste_area_id: areaId,
            inspected_at: inspectedAt || new Date().toISOString(),
            inspector_user_id: actorUserId,
            inspector_name: userName,
            result,
            notes: notes || null,
            next_due_date: nextDueDate || null
        });

        await logsRepo.logActivity({
            action: 'Updated',
            entity_type: 'waste',
            entity_id: areaId,
            item_name: 'Waste area inspection',
            details: `Inspection recorded (${result})`,
            reason: 'Waste area inspection',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return created;
    };

    const createWasteAreaCell = async ({
        areaId,
        name,
        allowedWasteStreamIds,
        allowedHazardGroups,
        incompatibleHazardGroups,
        maxVolumeMl,
        status = 'active',
        displayOrder = 0
    }) => {
        await guardAction('update_waste_status');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const area = derivedWasteAreas.find((entry) => entry.id === areaId);

        if (!area) {
            throw new Error('Waste area not found.');
        }

        const created = await createWasteAreaCellMutation.mutateAsync({
            waste_area_id: areaId,
            name,
            allowed_waste_stream_ids: allowedWasteStreamIds || [],
            allowed_hazard_groups: normalizeHazards(allowedHazardGroups || []),
            incompatible_hazard_groups: normalizeHazards(incompatibleHazardGroups || []),
            max_volume_ml: Number(maxVolumeMl || 0),
            status,
            display_order: Number(displayOrder || 0)
        });

        await logsRepo.logActivity({
            action: 'Created',
            entity_type: 'waste',
            entity_id: areaId,
            item_name: created.name,
            details: `Compatibility cell created in ${area.name}`,
            reason: 'Waste area setup',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return created;
    };

    const transferWasteContainer = async ({ containerId, toAreaId, toCellId, reason, notes }) => {
        await guardAction('update_waste_status');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const container = containers.find((entry) => entry.id === containerId);
        const fromArea = derivedWasteAreas.find((entry) => entry.id === container?.waste_area_id) || null;
        const toArea = derivedWasteAreas.find((entry) => entry.id === toAreaId) || null;

        if (!container) {
            throw new Error('Waste container not found.');
        }
        if (!toArea) {
            throw new Error('Target waste area not found.');
        }
        if (toArea.status === 'blocked') {
            throw new Error('Blocked waste areas cannot receive transferred containers.');
        }
        if (
            toArea.allowed_waste_stream_ids?.length > 0 &&
            container.waste_stream_id &&
            !toArea.allowed_waste_stream_ids.includes(container.waste_stream_id)
        ) {
            throw new Error('Target waste area does not allow this waste stream.');
        }

        const target = findCompatibleCell(toArea, {
            preferredCellId: toCellId || null,
            incomingHazards: getContainerHazards(container),
            wasteStreamId: container.waste_stream_id || null
        });

        if (!target.evaluation.ok) {
            throw new Error(target.evaluation.message || 'Target compatibility cell cannot accept this container.');
        }

        await createWasteAreaTransferMutation.mutateAsync({
            waste_container_id: containerId,
            from_area_id: fromArea?.id || null,
            to_area_id: toAreaId,
            transferred_by: actorUserId,
            transferred_by_name: userName,
            reason: reason || 'Transfer to central storage',
            notes: notes || null
        });

        const updated = await updateContainerMutation.mutateAsync({
            id: containerId,
            updates: {
                waste_area_id: toAreaId,
                waste_area_cell_id: target.cell?.isSynthetic ? null : target.cell?.id || null,
                location_id: toArea.location_id || null,
                approved_location_id: toArea.location_id || null,
                central_accumulation_start: toArea.areaType === 'central_storage'
                    ? container.central_accumulation_start || new Date().toISOString()
                    : container.central_accumulation_start || null,
                last_verified_by: actorUserId,
                last_verified_at: new Date().toISOString()
            }
        });

        await logsRepo.logActivity({
            action: 'Moved',
            entity_type: 'waste',
            entity_id: containerId,
            item_name: updated.label,
            details: `Transferred from ${fromArea?.name || 'unassigned'} to ${toArea.name}`,
            reason: reason || 'Waste area transfer',
            user_name: userName,
            actor_user_id: actorUserId
        });

        return updated;
    };

    const suggestBin = (itemTags) => {
        if (!containers.length) return null;
        const destinations = suggestWasteDestinations({ hazardGroups: itemTags || [] });
        return destinations.find((entry) => entry.evaluation.ok)?.container || destinations[0]?.container || null;
    };

    const value = {
        bins: containers,
        manifests,
        wasteStreams,
        wasteAreas: derivedWasteAreas,
        scannedItem,
        setScannedItem,
        createContainer,
        addWasteEntry,
        addWasteFromLot,
        updateContainerStatus,
        closeContainer,
        suggestBin,
        suggestWasteDestinations,
        evaluateWasteEntryCompatibility,
        createManifest,
        createWasteArea,
        updateWasteArea,
        createWasteAreaInspection,
        createWasteAreaCell,
        transferWasteContainer,
        logLabelPrint: labelsRepo.create
    };

    return (
        <WasteContext.Provider value={value}>
            {children}
        </WasteContext.Provider>
    );
};
