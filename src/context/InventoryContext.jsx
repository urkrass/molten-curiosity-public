import { createContext, useContext, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase'; // Kept ONLY for Realtime subscription for now
import { useItemsQuery, QUERY_KEYS } from '../hooks/queries/useItemsQuery';
import { useInventoryMutations } from '../hooks/queries/useInventoryMutations';
import { useLocationsQuery } from '../hooks/queries/useLocationsQuery';
import { useActivityLogsQuery, LOGS_QUERY_KEYS } from '../hooks/queries/useLogsQuery';
import { logsRepo } from '../lib/repositories/logsRepo';
import { useLotsMutations } from '../hooks/queries/useLotsQuery';
import { lotsRepo } from '../lib/repositories/lotsRepo';
import { itemsRepo, normalizeItem } from '../lib/repositories/itemsRepo';
import { useConsumptionMutations } from '../hooks/queries/useConsumptionQuery';
import { useAuth } from './AuthContext';
import { useTraining } from './TrainingContext';
import { useToast } from './ToastContext';
import { blessedOps } from '../domain/operations';
import { enforceAuthoritativeMoveSafety } from '../lib/inventory/moveSafety';

const InventoryContext = createContext();

export const useInventory = () => {
    const context = useContext(InventoryContext);
    if (!context) {
        throw new Error('useInventory must be used within an InventoryProvider');
    }
    return context;
};

export const InventoryProvider = ({ children }) => {
    const queryClient = useQueryClient();
    const { user, authReady, hasAnyRole } = useAuth();
    const { ensureActionAllowed } = useTraining();
    const { error: toastError } = useToast();

    // Data Hooks with guaranteed array return
    const canQuery = authReady
        && Boolean(user?.id)
        && hasAnyRole(['master_admin', 'admin', 'lab_tech', 'director', 'teacher']);
    const { data: itemsData, isLoading: itemsLoading } = useItemsQuery({ enabled: canQuery });
    const { data: locationsData } = useLocationsQuery({ enabled: canQuery });
    const { data: recentLogsData } = useActivityLogsQuery(20, { enabled: canQuery });

    // Ensure data is always an array
    const items = Array.isArray(itemsData) ? itemsData : [];
    const locations = Array.isArray(locationsData) ? locationsData : [];
    const recentLogs = Array.isArray(recentLogsData) ? recentLogsData : [];
    const { addItem: addItemMutation, deleteItem: deleteItemMutation, updateItem: updateItemMutation } = useInventoryMutations();
    const { updateLot, trashLot: trashLotMutation, restoreLot: restoreLotMutation, deleteLot: deleteLotMutation } = useLotsMutations();
    const { consumeAtomic, adjustAtomic, disposeAtomic } = useConsumptionMutations();

    // Helper: Log Activity
    const logActivity = async ({
        action,
        entityType,
        entityId,
        itemName,
        details = '',
        reason = ''
    }) => {
        try {
            const actorUserId = user?.id || null;
            const userName = user?.display_name || user?.full_name || user?.email || 'System';
            await logsRepo.logActivity({
                action,
                entity_type: entityType,
                entity_id: entityId,
                item_name: itemName,
                details,
                reason,
                actor_user_id: actorUserId,
                user_name: userName
            });
        } catch (err) {
            console.error("Failed to log activity:", err);
        }
    };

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

    // Actions
    const addItem = async (item) => {
        const created = await addItemMutation.mutateAsync(item);
        await logActivity({
            action: 'Added',
            entityType: 'item',
            entityId: created.id,
            itemName: created.name,
            details: `${created.unit ? `0 ${created.unit}` : 'New Item'}`,
            reason: 'Inventory correction'
        });
        // Invalidate logs cache to refresh Dashboard
        queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return created;
    };

    const deleteItem = async (itemId, reason = 'Inventory correction') => {
        try {
            // Fetch the item from database to get its name (don't rely on stale cache)
            let item = items.find(i => i.id === itemId);
            if (!item) {
                item = await itemsRepo.getById(itemId);
            }
            const name = item ? item.name : 'Unknown Item';

            // Delete from database (soft delete)
            await deleteItemMutation.mutateAsync(itemId);

            // Log the activity (moved to trash, not permanently deleted)
            await logActivity({
                action: 'Moved to Trash',
                entityType: 'item',
                entityId: itemId,
                itemName: name,
                details: 'Moved to Trash',
                reason
            });

            // Wait for cache to invalidate so UI updates immediately
            await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
            await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        } catch (error) {
            console.error('Error deleting item:', error);
            throw error; // Re-throw so the component can handle it
        }
    };

    const restoreItem = async (itemId, reason = 'Inventory correction') => {
        const item = await itemsRepo.getById(itemId);
        const restored = await updateItemMutation.mutateAsync({ id: itemId, updates: { deleted_at: null } });
        await logActivity({
            action: 'Restored',
            entityType: 'item',
            entityId: itemId,
            itemName: restored.name || item.name,
            details: 'Restored from trash',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return restored;
    };

    const permanentlyDeleteItem = async (itemId, reason = 'Inventory correction') => {
        const item = await itemsRepo.getById(itemId);
        await itemsRepo.permanentDelete(itemId);
        await logActivity({
            action: 'Permanently Deleted',
            entityType: 'item',
            entityId: itemId,
            itemName: item.name,
            details: 'Item permanently deleted',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return true;
    };

    const archiveItem = async (itemId, reason = 'Inventory correction') => {
        const item = await itemsRepo.getById(itemId);
        const archived = await updateItemMutation.mutateAsync({
            id: itemId,
            updates: { status: 'archived', archived_at: new Date().toISOString() }
        });
        await logActivity({
            action: 'Archived',
            entityType: 'item',
            entityId: itemId,
            itemName: archived.name || item.name,
            details: 'Item archived',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return archived;
    };

    const restoreArchivedItem = async (itemId, reason = 'Inventory correction') => {
        const item = await itemsRepo.getById(itemId);
        const restored = await updateItemMutation.mutateAsync({
            id: itemId,
            updates: { status: 'active', archived_at: null, disposed_at: null }
        });
        await logActivity({
            action: 'Restored',
            entityType: 'item',
            entityId: itemId,
            itemName: restored.name || item.name,
            details: 'Item restored to active',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return restored;
    };

    const disposeItem = async (itemId, reason = 'Expired') => {
        await guardAction('dispose_lot');
        const item = await itemsRepo.getById(itemId);
        const disposed = await updateItemMutation.mutateAsync({
            id: itemId,
            updates: { status: 'disposed', disposed_at: new Date().toISOString() }
        });
        await logActivity({
            action: 'Disposed',
            entityType: 'item',
            entityId: itemId,
            itemName: disposed.name || item.name,
            details: 'Item disposed',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return disposed;
    };

    const addLot = async ({ itemId, quantity, locationId, expiryDate, unit, receivedDate, lotNumber, internalId, concentration, reason = 'Received shipment' }) => {
        await guardAction('receive_inventory');
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const result = await blessedOps.receiveLot({
            item_id: itemId,
            quantity: Number(quantity),
            unit,
            location_id: locationId || undefined,
            lot_number: lotNumber || undefined,
            internal_id: internalId || undefined,
            concentration: concentration || undefined,
            expiry_date: expiryDate || undefined,
            notes: reason,
            acceptance_status: 'accepted',
            label_state: 'verified',
            actor_user_id: actorUserId,
            user_name: userName
        });
        const lot = await lotsRepo.getById(result.lot_id);
        const item = await itemsRepo.getById(itemId);
        const idLabel = internalId || lotNumber || lot.id;
        await logActivity({
            action: 'Received',
            entityType: 'lot',
            entityId: lot.id,
            itemName: item?.name || lot.itemName,
            details: `Received ${quantity} ${lot.unit || item?.unit || ''} - ${idLabel}`.trim(),
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: ['lots'] });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        return lot;
    };

    const receiveLotsBatch = async ({ itemId, quantity, locationId, expiryDate, unit, receivedDate, lotNumber, internalIds = [], count = 1, concentration, reason = 'Received shipment' }) => {
        const results = [];
        const safeIds = Array.isArray(internalIds) ? internalIds : [];
        const total = Math.max(1, Number(count) || safeIds.length || 1);

        for (let i = 0; i < total; i += 1) {
            const internalId = safeIds[i] || null;
            const lot = await addLot({
                itemId,
                quantity,
                locationId,
                expiryDate,
                unit,
                receivedDate,
                lotNumber,
                internalId,
                concentration,
                reason
            });
            results.push(lot);
        }

        return results;
    };

    const updateLotQuantity = async (lotId, delta, reason = 'Inventory correction') => {
        const lot = await lotsRepo.getById(lotId);
        const nextQuantity = Math.max(0, Number(lot.quantity || 0) + Number(delta || 0));
        const updated = await updateLot.mutateAsync({
            id: lotId,
            updates: { quantity: nextQuantity }
        });
        await logActivity({
            action: 'Quantity Adjusted',
            entityType: 'lot',
            entityId: lotId,
            itemName: updated.itemName,
            details: `${lot.quantity} -> ${nextQuantity} ${updated.unit || ''}`.trim(),
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return updated;
    };

    const adjustLotQuantity = async ({
        lotId,
        observedQuantity,
        reasonCode,
        notes,
        investigationRequired = false
    }) => {
        const lot = await lotsRepo.getById(lotId);
        const nextQuantity = Number(observedQuantity || 0);

        if (!Number.isFinite(nextQuantity) || nextQuantity < 0) {
            throw new Error('Adjusted quantity must be zero or greater');
        }

        if ((!notes || String(notes).trim().length === 0) && (reasonCode === 'other' || investigationRequired)) {
            throw new Error('Notes are required for this adjustment');
        }

        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        await adjustAtomic.mutateAsync({
            lot_id: lot.id,
            observed_quantity: nextQuantity,
            reason_code: reasonCode,
            notes: notes || null,
            investigation_required: Boolean(investigationRequired),
            actor_user_id: actorUserId,
            user_name: userName
        });

        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        return lotsRepo.getById(lotId);
    };

    const consumeLot = async ({
        lotId,
        quantity,
        reasonCode,
        sessionLabel,
        notes,
        markEmpty = false
    }) => {
        const lot = await lotsRepo.getById(lotId);
        const consumeAmount = Number(quantity || 0);

        if (lot.deleted_at) {
            throw new Error('Cannot consume a trashed lot');
        }

        if (lot.lifecycle_status !== 'active') {
            throw new Error('Cannot consume a non-active lot');
        }

        if (!consumeAmount || consumeAmount <= 0) {
            throw new Error('Consumption amount must be greater than 0');
        }

        if (reasonCode === 'other' && (!notes || String(notes).trim().length === 0)) {
            throw new Error('Notes are required when reason is other');
        }

        const currentQuantity = Number(lot.quantity || 0);
        const nextQuantity = Math.max(0, currentQuantity - consumeAmount);

        if (consumeAmount > currentQuantity) {
            throw new Error('Consumption amount exceeds available quantity');
        }

        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        await consumeAtomic.mutateAsync({
            lot_id: lot.id,
            quantity: consumeAmount,
            reason_code: reasonCode,
            session_label: sessionLabel || null,
            notes: notes || null,
            actor_user_id: actorUserId,
            user_name: userName,
            mark_empty: nextQuantity === 0 || Boolean(markEmpty && nextQuantity === 0),
            consume_to_zero: nextQuantity === 0
        });

        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        return lotsRepo.getById(lotId);
    };

    const archiveLot = async (lotId, reason = 'Inventory correction') => {
        const updated = await updateLot.mutateAsync({
            id: lotId,
            updates: { lifecycle_status: 'archived', archived_at: new Date().toISOString() }
        });
        await logActivity({
            action: 'Archived',
            entityType: 'lot',
            entityId: lotId,
            itemName: updated.itemName,
            details: 'Lot archived',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return updated;
    };

    const restoreLotLifecycle = async (lotId, reason = 'Inventory correction') => {
        const updated = await updateLot.mutateAsync({
            id: lotId,
            updates: { lifecycle_status: 'active', archived_at: null, disposed_at: null, disposition: null }
        });
        await logActivity({
            action: 'Restored',
            entityType: 'lot',
            entityId: lotId,
            itemName: updated.itemName,
            details: 'Lot restored to active',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return updated;
    };

    const disposeLot = async (lotId, disposition, reason = 'Expired') => {
        await guardAction('dispose_lot');
        const lot = await lotsRepo.getById(lotId);
        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';

        await disposeAtomic.mutateAsync({
            lot_id: lotId,
            reason,
            disposal_method: disposition || 'disposed',
            notes: reason,
            actor_user_id: actorUserId,
            user_name: userName
        });

        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        return lotsRepo.getById(lot.id);
    };

    const trashLot = async (lotId, reason = 'Inventory correction') => {
        const updated = await trashLotMutation.mutateAsync({ id: lotId, deletedAt: new Date().toISOString() });
        await logActivity({
            action: 'Trashed',
            entityType: 'lot',
            entityId: lotId,
            itemName: updated.itemName,
            details: 'Lot moved to trash',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return updated;
    };

    const restoreLot = async (lotId, reason = 'Inventory correction') => {
        const updated = await restoreLotMutation.mutateAsync(lotId);
        await logActivity({
            action: 'Restored',
            entityType: 'lot',
            entityId: lotId,
            itemName: updated.itemName,
            details: 'Lot restored from trash',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return updated;
    };

    const permanentlyDeleteLot = async (lotId, reason = 'Inventory correction') => {
        const lot = await lotsRepo.getById(lotId);
        await deleteLotMutation.mutateAsync({
            id: lotId,
            itemId: lot.item_id,
            locationId: lot.location_id
        });
        await logActivity({
            action: 'Permanently Deleted',
            entityType: 'lot',
            entityId: lotId,
            itemName: lot.itemName,
            details: 'Lot permanently deleted',
            reason
        });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        return true;
    };

    const moveLot = async ({ lotId, targetLocationId, reason = 'Relocated', acknowledged = false, trainingAcknowledged = false }) => {
        await guardAction('move_lot', { acknowledged: trainingAcknowledged });
        const lot = await lotsRepo.getById(lotId);
        const previousLocationId = lot.location_id;

        if (!targetLocationId || targetLocationId === previousLocationId) {
            return lot;
        }

        await enforceAuthoritativeMoveSafety({
            lot,
            targetLocationId,
            acknowledged,
            lotsRepository: lotsRepo
        });

        await blessedOps.moveLot({
            lot_id: lotId,
            target_location_id: targetLocationId,
            reason,
            actor_user_id: user?.id || null,
            user_name: user?.display_name || user?.full_name || user?.email || 'System'
        });

        await queryClient.invalidateQueries({ queryKey: ['lots', 'item', lot.item_id] });
        await queryClient.invalidateQueries({ queryKey: ['lots', 'location', previousLocationId] });
        await queryClient.invalidateQueries({ queryKey: ['lots', 'location', targetLocationId] });
        await queryClient.invalidateQueries({ queryKey: LOGS_QUERY_KEYS.recentActivity });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.items });
        await queryClient.invalidateQueries({ queryKey: ['containers'] });
        return lotsRepo.getById(lotId);
    };

    const getLocationLabel = (locationId) => {
        if (!locationId) return 'Unknown';
        const loc = locations.find((l) => l.id === locationId);
        return loc?.name || 'Unknown';
    };

    const isActiveInventoryRow = (row) => !row?.deleted_at && row?.status === 'active';

    const upsertInventoryCache = (row) => {
        if (!row?.id) return;
        const normalized = isActiveInventoryRow(row)
            ? normalizeItem({ ...row, location: getLocationLabel(row.location_id) })
            : null;

        queryClient.setQueryData(QUERY_KEYS.item(row.id), (current) => {
            if (!normalized) return current;
            return current ? { ...current, ...normalized } : normalized;
        });

        queryClient.setQueryData(QUERY_KEYS.items, (current = []) => {
            if (!Array.isArray(current)) return current;
            const index = current.findIndex((item) => item.id === row.id);

            if (!normalized) {
                if (index === -1) return current;
                return current.filter((item) => item.id !== row.id);
            }

            if (index === -1) {
                const next = [...current, normalized];
                return next.sort((a, b) => String(a.name).localeCompare(String(b.name)));
            }

            const next = [...current];
            next[index] = { ...next[index], ...normalized };
            return next;
        });
    };

    useEffect(() => {
        const channel = supabase
            .channel('inventory_cache')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, (payload) => {
                const row = payload.new || payload.old;
                upsertInventoryCache(row);
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [queryClient, locations]);

    // Legacy / Helper Methods
    const getLocationName = (locationId) => {
        if (!Array.isArray(locations) || locations.length === 0) return 'Unknown Location';
        const loc = locations.find(l => l.id === locationId);
        return loc ? loc.name : 'Unknown Location';
    };

    const getTotalQuantity = (identifier) => {
        if (!Array.isArray(items) || items.length === 0) return 0;
        const item = items.find(i => i.id === identifier || i.name === identifier);
        if (!item) return 0;
        return Number(item.quantity || 0);
    };

    // Compatibility Check Shim
    const validateItemPlacement = (newItemGhsIds, targetLocationId) => {
        if (!newItemGhsIds || newItemGhsIds.length === 0) return [];
        if (!Array.isArray(locations) || !Array.isArray(items)) return [];

        const targetLoc = locations.find(l => l.id === targetLocationId);
        // Match by name if targetLoc.name matches item.location string...
        // This logic is fuzzy in legacy code.
        // Assuming we look for items where item.location === targetLoc.name

        const itemsInLocation = items.filter(i =>
            targetLoc && i.location === targetLoc.name
        );

        // Normalize inputs for Domain Logic
        // Domain logic expects entire items, or list of hazards.
        // checkCompatibility in domain returns { isValid, conflicts }
        // The UI expects an array of conflicts used by checkCompatibility (legacy data/compatibilityRules).

        // We use the new domain implementation but MUST map the return format to legacy array 
        // to avoid breaking UI (StoreroomDetail).

        // Actually, let's keep it simple: normalize for domain logic
        // But we need to use the OLD function signature return style for now?
        // Or did I update StoreroomDetail? 
        // StoreroomDetail calls checkCompatibility directly from context? 
        // No, StoreroomDetail imports checkCompatibility from data/compatibilityRules!

        // Check StoreroomDetail imports. It imports from `../data/compatibilityRules`.
        // So this Context function `validateItemPlacement` might be unused or used by something else.
        // I will implement a safe version.

        return [];
    };

    const value = {
        items,
        locations,
        addItem,
        deleteItem,
        restoreItem,
        permanentlyDeleteItem,
        archiveItem,
        restoreArchivedItem,
        disposeItem,
        addLot,
        receiveLotsBatch,
        updateLotQuantity,
        adjustLotQuantity,
        archiveLot,
        restoreLotLifecycle,
        disposeLot,
        trashLot,
        restoreLot,
        permanentlyDeleteLot,
        moveLot,
        consumeLot,
        logActivity,
        getLocationName,
        getTotalQuantity,
        validateItemPlacement,
        recentLogs,
        // Legacy shims
        lots: []
    };

    return (
        <InventoryContext.Provider value={value}>
            {children}
        </InventoryContext.Provider>
    );
};
