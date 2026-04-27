import { supabase } from '../supabase';

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

const RULES = {
    negativeInventory: {
        key: 'inventory_negative_quantity',
        severity: 'high',
        entityType: 'inventory',
        message: 'Inventory has negative quantity.'
    },
    negativeLots: {
        key: 'lots_negative_quantity',
        severity: 'high',
        entityType: 'lot',
        message: 'Lot has negative quantity.'
    },
    lotsMissingRefs: {
        key: 'lots_missing_reference',
        severity: 'high',
        entityType: 'lot',
        message: 'Lot is missing item or location reference.'
    },
    lotsWithDeletedItems: {
        key: 'lots_orphaned_item',
        severity: 'medium',
        entityType: 'lot',
        message: 'Lot references a deleted inventory item.'
    },
    disposedLotsInvalid: {
        key: 'disposed_lot_invalid_state',
        severity: 'high',
        entityType: 'lot',
        message: 'Disposed lot has remaining quantity or missing disposal date.'
    },
    activeLotMissingContainer: {
        key: 'active_lot_missing_material_container',
        severity: 'high',
        entityType: 'lot',
        message: 'Active lot is missing an accountable material container.'
    },
    lotContainerQuantityDrift: {
        key: 'lot_container_quantity_drift',
        severity: 'high',
        entityType: 'lot',
        message: 'Lot quantity and material container quantity do not match.'
    },
    activeChemicalMissingHazards: {
        key: 'active_regulated_material_missing_hazard_profile',
        severity: 'medium',
        entityType: 'inventory',
        message: 'Active regulated material is missing hazard classification.'
    },
    wasteCloseoutMissingEvidence: {
        key: 'waste_closeout_missing_evidence',
        severity: 'high',
        entityType: 'waste_container',
        message: 'Closed or picked-up waste container is missing disposal evidence.'
    },
    trashedInventoryActive: {
        key: 'inventory_trash_status_mismatch',
        severity: 'medium',
        entityType: 'inventory',
        message: 'Trashed inventory item is still marked active.'
    },
    trashedLotsActive: {
        key: 'lot_trash_status_mismatch',
        severity: 'medium',
        entityType: 'lot',
        message: 'Trashed lot is still marked active.'
    },
    sdsMissingRevision: {
        key: 'sds_missing_revision_date',
        severity: 'low',
        entityType: 'sds_doc',
        message: 'SDS document is missing revision metadata.'
    }
};

const buildViolation = ({ rule, entityId, details }) => ({
    rule_key: rule.key,
    severity: rule.severity,
    entity_type: rule.entityType,
    entity_id: entityId || null,
    message: rule.message,
    details
});

const pickWorstStatus = (current, next) => {
    if (!current) return next;
    const priority = { ok: 1, warn: 2, fail: 3 };
    return (priority[next] || 0) > (priority[current] || 0) ? next : current;
};

const statusFromViolations = (violations) => {
    if (!violations.length) return 'ok';
    if (violations.some((violation) => violation.severity === 'high')) return 'fail';
    return 'warn';
};

export const runIntegrityChecks = async ({ user, source = 'manual', environment = null } = {}) => {
    const start = nowMs();
    const violations = [];

    const { data: negativeInventory, error: negativeInventoryError } = await supabase
        .from('inventory')
        .select('id, name, quantity, unit')
        .lt('quantity', 0);

    if (negativeInventoryError) throw negativeInventoryError;
    (negativeInventory || []).forEach((item) => {
        violations.push(buildViolation({
            rule: RULES.negativeInventory,
            entityId: item.id,
            details: { name: item.name, quantity: item.quantity, unit: item.unit }
        }));
    });

    const { data: negativeLots, error: negativeLotsError } = await supabase
        .from('lots')
        .select('id, item_id, location_id, quantity, unit')
        .lt('quantity', 0);

    if (negativeLotsError) throw negativeLotsError;
    (negativeLots || []).forEach((lot) => {
        violations.push(buildViolation({
            rule: RULES.negativeLots,
            entityId: lot.id,
            details: {
                item_id: lot.item_id,
                location_id: lot.location_id,
                quantity: lot.quantity,
                unit: lot.unit
            }
        }));
    });

    const { data: missingRefs, error: missingRefsError } = await supabase
        .from('lots')
        .select('id, item_id, location_id')
        .or('item_id.is.null,location_id.is.null');

    if (missingRefsError) throw missingRefsError;
    (missingRefs || []).forEach((lot) => {
        violations.push(buildViolation({
            rule: RULES.lotsMissingRefs,
            entityId: lot.id,
            details: { item_id: lot.item_id, location_id: lot.location_id }
        }));
    });

    const { data: deletedInventory, error: deletedInventoryError } = await supabase
        .from('inventory')
        .select('id, name, deleted_at')
        .not('deleted_at', 'is', null);

    if (deletedInventoryError) throw deletedInventoryError;
    const deletedInventoryIds = (deletedInventory || []).map((item) => item.id).filter(Boolean);
    if (deletedInventoryIds.length) {
        const { data: orphanedLots, error: orphanedLotsError } = await supabase
            .from('lots')
            .select('id, item_id')
            .in('item_id', deletedInventoryIds);

        if (orphanedLotsError) throw orphanedLotsError;
        (orphanedLots || []).forEach((lot) => {
            violations.push(buildViolation({
                rule: RULES.lotsWithDeletedItems,
                entityId: lot.id,
                details: { item_id: lot.item_id }
            }));
        });
    }

    const { data: disposedLots, error: disposedLotsError } = await supabase
        .from('lots')
        .select('id, quantity, disposed_at, lifecycle_status')
        .eq('lifecycle_status', 'disposed')
        .or('quantity.gt.0,disposed_at.is.null');

    if (disposedLotsError) throw disposedLotsError;
    (disposedLots || []).forEach((lot) => {
        violations.push(buildViolation({
            rule: RULES.disposedLotsInvalid,
            entityId: lot.id,
            details: { quantity: lot.quantity, disposed_at: lot.disposed_at }
        }));
    });

    const { data: activeLots, error: activeLotsError } = await supabase
        .from('lots')
        .select('id, item_id, quantity, unit, lifecycle_status, deleted_at')
        .is('deleted_at', null)
        .eq('lifecycle_status', 'active');

    if (activeLotsError) throw activeLotsError;

    const activeLotIds = (activeLots || []).map((lot) => lot.id).filter(Boolean);
    if (activeLotIds.length) {
        const { data: materialContainers, error: materialContainersError } = await supabase
            .from('material_containers')
            .select('id, lot_id, current_quantity, unit, status')
            .in('lot_id', activeLotIds);

        if (materialContainersError) throw materialContainersError;

        const activeContainerStatuses = new Set(['received', 'labeled', 'stored', 'issued', 'returned', 'quarantined']);
        const containersByLot = new Map();
        (materialContainers || []).forEach((container) => {
            if (!container.lot_id) return;
            const current = containersByLot.get(container.lot_id) || [];
            current.push(container);
            containersByLot.set(container.lot_id, current);
        });

        (activeLots || []).forEach((lot) => {
            const lotContainers = (containersByLot.get(lot.id) || [])
                .filter((container) => activeContainerStatuses.has(container.status));

            if (!lotContainers.length) {
                violations.push(buildViolation({
                    rule: RULES.activeLotMissingContainer,
                    entityId: lot.id,
                    details: { item_id: lot.item_id, quantity: lot.quantity, unit: lot.unit }
                }));
                return;
            }

            const containerQuantity = lotContainers.reduce(
                (sum, container) => sum + Number(container.current_quantity || 0),
                0
            );
            const lotQuantity = Number(lot.quantity || 0);

            if (Math.abs(containerQuantity - lotQuantity) > 0.000001) {
                violations.push(buildViolation({
                    rule: RULES.lotContainerQuantityDrift,
                    entityId: lot.id,
                    details: {
                        item_id: lot.item_id,
                        lot_quantity: lotQuantity,
                        container_quantity: containerQuantity,
                        container_ids: lotContainers.map((container) => container.id)
                    }
                }));
            }
        });
    }

    const { data: activeRegulatedMaterials, error: activeRegulatedMaterialsError } = await supabase
        .from('inventory')
        .select('id, name, category, material_kind, hazard_groups, deleted_at, status')
        .is('deleted_at', null);

    if (activeRegulatedMaterialsError) throw activeRegulatedMaterialsError;
    (activeRegulatedMaterials || [])
        .filter((item) => !['equipment', 'glassware', 'disposable', 'consumable', 'tool'].includes(item.material_kind || item.category))
        .filter((item) => !Array.isArray(item.hazard_groups) || item.hazard_groups.length === 0)
        .forEach((item) => {
            violations.push(buildViolation({
                rule: RULES.activeChemicalMissingHazards,
                entityId: item.id,
                details: {
                    name: item.name,
                    category: item.category,
                    material_kind: item.material_kind
                }
            }));
        });

    const { data: closedWasteContainers, error: closedWasteContainersError } = await supabase
        .from('waste_containers')
        .select('id, label, status')
        .in('status', ['picked_up', 'closed']);

    if (closedWasteContainersError) throw closedWasteContainersError;
    const closedWasteContainerIds = (closedWasteContainers || []).map((container) => container.id).filter(Boolean);
    if (closedWasteContainerIds.length) {
        const { data: disposalRecords, error: disposalRecordsError } = await supabase
            .from('waste_disposal_records')
            .select('id, waste_container_id, contractor_name, pickup_date, closure_confirmed')
            .in('waste_container_id', closedWasteContainerIds);

        if (disposalRecordsError) throw disposalRecordsError;

        const evidenceByContainer = new Map((disposalRecords || []).map((record) => [record.waste_container_id, record]));
        (closedWasteContainers || []).forEach((container) => {
            const evidence = evidenceByContainer.get(container.id);
            if (!evidence?.contractor_name || !evidence?.pickup_date || !evidence?.closure_confirmed) {
                violations.push(buildViolation({
                    rule: RULES.wasteCloseoutMissingEvidence,
                    entityId: container.id,
                    details: {
                        label: container.label,
                        status: container.status,
                        disposal_record_id: evidence?.id || null
                    }
                }));
            }
        });
    }

    const { data: trashedInventory, error: trashedInventoryError } = await supabase
        .from('inventory')
        .select('id, name, status, deleted_at')
        .not('deleted_at', 'is', null)
        .eq('status', 'active');

    if (trashedInventoryError) throw trashedInventoryError;
    (trashedInventory || []).forEach((item) => {
        violations.push(buildViolation({
            rule: RULES.trashedInventoryActive,
            entityId: item.id,
            details: { name: item.name, status: item.status, deleted_at: item.deleted_at }
        }));
    });

    const { data: trashedLots, error: trashedLotsError } = await supabase
        .from('lots')
        .select('id, lifecycle_status, deleted_at')
        .not('deleted_at', 'is', null)
        .eq('lifecycle_status', 'active');

    if (trashedLotsError) throw trashedLotsError;
    (trashedLots || []).forEach((lot) => {
        violations.push(buildViolation({
            rule: RULES.trashedLotsActive,
            entityId: lot.id,
            details: { lifecycle_status: lot.lifecycle_status, deleted_at: lot.deleted_at }
        }));
    });

    const { data: sdsMissingRevision, error: sdsMissingRevisionError } = await supabase
        .from('sds_docs')
        .select('id, item_id, url, file_path, revision_date')
        .is('revision_date', null);

    if (sdsMissingRevisionError) throw sdsMissingRevisionError;
    (sdsMissingRevision || []).forEach((doc) => {
        violations.push(buildViolation({
            rule: RULES.sdsMissingRevision,
            entityId: doc.id,
            details: { item_id: doc.item_id, url: doc.url, file_path: doc.file_path }
        }));
    });

    const status = statusFromViolations(violations);
    const durationMs = Math.round(nowMs() - start);

    return {
        run: {
            status,
            violation_count: violations.length,
            duration_ms: durationMs,
            source,
            environment,
            details: {
                highSeverity: violations.filter((violation) => violation.severity === 'high').length,
                mediumSeverity: violations.filter((violation) => violation.severity === 'medium').length,
                lowSeverity: violations.filter((violation) => violation.severity === 'low').length
            },
            actor_user_id: user?.id || null
        },
        violations
    };
};
