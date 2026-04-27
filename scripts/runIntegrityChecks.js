import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
const email = process.env.INTEGRITY_USER_EMAIL || process.env.SYNTHETIC_USER_EMAIL;
const password = process.env.INTEGRITY_USER_PASSWORD || process.env.SYNTHETIC_USER_PASSWORD;
const environment = process.env.VITE_APP_ENV || process.env.NODE_ENV || 'unknown';

const required = [
    ['VITE_SUPABASE_URL', supabaseUrl],
    ['VITE_SUPABASE_ANON_KEY', supabaseAnonKey],
    ['INTEGRITY_USER_EMAIL', email],
    ['INTEGRITY_USER_PASSWORD', password]
];

const missing = required.filter(([, value]) => !value).map(([key]) => key);
if (missing.length) {
    console.error(`Missing env vars: ${missing.join(', ')}`);
    process.exit(1);
}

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

const statusFromViolations = (violations) => {
    if (!violations.length) return 'ok';
    if (violations.some((violation) => violation.severity === 'high')) return 'fail';
    return 'warn';
};

const runIntegrityChecks = async (client, actorUserId) => {
    const start = nowMs();
    const violations = [];

    const { data: negativeInventory, error: negativeInventoryError } = await client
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

    const { data: negativeLots, error: negativeLotsError } = await client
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

    const { data: missingRefs, error: missingRefsError } = await client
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

    const { data: deletedInventory, error: deletedInventoryError } = await client
        .from('inventory')
        .select('id, deleted_at')
        .not('deleted_at', 'is', null);

    if (deletedInventoryError) throw deletedInventoryError;
    const deletedInventoryIds = (deletedInventory || []).map((item) => item.id).filter(Boolean);
    if (deletedInventoryIds.length) {
        const { data: orphanedLots, error: orphanedLotsError } = await client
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

    const { data: disposedLots, error: disposedLotsError } = await client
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

    const { data: trashedInventory, error: trashedInventoryError } = await client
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

    const { data: trashedLots, error: trashedLotsError } = await client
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

    const { data: sdsMissingRevision, error: sdsMissingRevisionError } = await client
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

    const run = {
        status,
        violation_count: violations.length,
        duration_ms: durationMs,
        source: 'ci',
        environment,
        details: {
            highSeverity: violations.filter((violation) => violation.severity === 'high').length,
            mediumSeverity: violations.filter((violation) => violation.severity === 'medium').length,
            lowSeverity: violations.filter((violation) => violation.severity === 'low').length
        },
        actor_user_id: actorUserId
    };

    return { run, violations };
};

const main = async () => {
    const client = createClient(supabaseUrl, supabaseAnonKey);
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
        console.error(`Integrity sign-in failed: ${error.message}`);
        process.exit(1);
    }

    const actorUserId = data?.user?.id;
    if (!actorUserId) {
        console.error('Integrity sign-in returned no user id.');
        process.exit(1);
    }

    const { run, violations } = await runIntegrityChecks(client, actorUserId);

    const { data: insertedRun, error: runError } = await client
        .from('integrity_runs')
        .insert(run)
        .select()
        .single();

    if (runError) {
        console.error(`Failed to insert integrity run: ${runError.message}`);
        process.exit(1);
    }

    const violationRows = violations.map((violation) => ({
        ...violation,
        run_id: insertedRun.id
    }));

    if (violationRows.length) {
        const { error: violationError } = await client
            .from('integrity_violations')
            .insert(violationRows);

        if (violationError) {
            console.error(`Failed to insert integrity violations: ${violationError.message}`);
            process.exit(1);
        }
    }

    console.log(`Integrity probe status: ${run.status} (${run.violation_count} violations)`);
    if (run.status === 'fail') {
        process.exit(1);
    }
};

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
