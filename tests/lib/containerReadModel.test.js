import { describe, expect, it } from 'vitest';
import {
    buildItemInventorySummary,
    filterContainersForView,
    normalizeContainerReadModel
} from '../../src/lib/inventory/containerReadModel';

const rawContainer = {
    id: '22222222-0000-0000-0000-000000000000',
    item_id: '11111111-0000-0000-0000-000000000000',
    lot_id: '33333333-0000-0000-0000-000000000000',
    internal_id: 'BOT-001',
    current_quantity: 75,
    original_quantity: 100,
    unit: 'mL',
    status: 'stored',
    label_state: 'verified',
    location_id: '44444444-0000-0000-0000-000000000000',
    item: {
        id: '11111111-0000-0000-0000-000000000000',
        name: 'Acetone',
        unit: 'mL',
        hazard_groups: ['flammable']
    },
    lot: {
        id: '33333333-0000-0000-0000-000000000000',
        item_id: '11111111-0000-0000-0000-000000000000',
        location_id: '44444444-0000-0000-0000-000000000000',
        lot_number: 'SUP-1',
        expiry_at: '2026-06-01',
        lifecycle_status: 'active'
    },
    location: {
        id: '44444444-0000-0000-0000-000000000000',
        name: 'Cabinet A'
    }
};

describe('container read model', () => {
    it('normalizes container rows into lot-compatible records with both ids', () => {
        const container = normalizeContainerReadModel(rawContainer);

        expect(container.id).toBe(rawContainer.lot.id);
        expect(container.containerId).toBe(rawContainer.id);
        expect(container.lotId).toBe(rawContainer.lot.id);
        expect(container.quantity).toBe(75);
        expect(container.originalQuantity).toBe(100);
        expect(container.containerLabel).toBe('BOT-001');
        expect(container.fillState).toBe('partial');
    });

    it('filters active view by quantity and container state', () => {
        const active = normalizeContainerReadModel(rawContainer);
        const empty = normalizeContainerReadModel({
            ...rawContainer,
            id: '55555555-0000-0000-0000-000000000000',
            current_quantity: 0
        });
        const closed = normalizeContainerReadModel({
            ...rawContainer,
            id: '66666666-0000-0000-0000-000000000000',
            status: 'closed'
        });

        const visible = filterContainersForView([active, empty, closed], { lifecycleStatus: 'active' });
        expect(visible).toHaveLength(1);
        expect(visible[0].containerId).toBe(active.containerId);
    });

    it('builds item summaries from active containers only', () => {
        const item = {
            id: '11111111-0000-0000-0000-000000000000',
            name: 'Acetone',
            location: 'Flammable cabinet',
            min_stock: 120
        };

        const activeA = normalizeContainerReadModel(rawContainer);
        const activeB = normalizeContainerReadModel({
            ...rawContainer,
            id: '77777777-0000-0000-0000-000000000000',
            lot: {
                ...rawContainer.lot,
                id: '88888888-0000-0000-0000-000000000000',
                expiry_at: '2026-05-01'
            },
            lot_id: '88888888-0000-0000-0000-000000000000',
            current_quantity: 20,
            location_id: '99999999-0000-0000-0000-000000000000',
            location: { id: '99999999-0000-0000-0000-000000000000', name: 'Bench 2' }
        });
        const closed = normalizeContainerReadModel({
            ...rawContainer,
            id: 'aaaaaaaa-0000-0000-0000-000000000000',
            lot: {
                ...rawContainer.lot,
                id: 'bbbbbbbb-0000-0000-0000-000000000000'
            },
            lot_id: 'bbbbbbbb-0000-0000-0000-000000000000',
            status: 'closed',
            current_quantity: 0
        });

        const summary = buildItemInventorySummary(item, [activeA, activeB, closed]);
        expect(summary.quantity).toBe(95);
        expect(summary.activeContainerCount).toBe(2);
        expect(summary.locationCount).toBe(2);
        expect(summary.nextExpiryAt).toBe('2026-05-01');
        expect(summary.low_stock).toBe(true);
        expect(summary.preferredStorageLabel).toBe('Flammable cabinet');
    });
});
