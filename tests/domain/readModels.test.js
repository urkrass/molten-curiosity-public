import { describe, it, expect } from 'vitest';
import { ContainerReadSchema, ItemInventorySummarySchema, LotReadSchema, ItemReadSchema } from '../../src/domain/schemas/readModels';

describe('Read Models (Data Contracts)', () => {

    it('Validates ItemReadSchema correctly', () => {
        const validItem = {
            id: '00000000-0000-0000-0000-000000000000',
            name: 'Test Item',
            created_at: new Date().toISOString()
            // optional fields missing is okay
        };
        const parsed = ItemReadSchema.parse(validItem);
        expect(parsed.name).toBe('Test Item');
        expect(parsed.hazard_groups).toEqual([]); // Default transformation
    });

    it('Validates LotReadSchema correctly', () => {
        const validLot = {
            id: '00000000-0000-0000-0000-000000000000',
            item_id: '00000000-0000-0000-0000-000000000000',
            quantity: 100,
            unit: 'mL',
            item: {
                id: '00000000-0000-0000-0000-000000000000',
                name: 'Acetone'
            },
            location: {
                id: '00000000-0000-0000-0000-000000000000',
                name: 'Cabinet A'
            }
        };

        const parsed = LotReadSchema.parse(validLot);
        expect(parsed.quantity).toBe(100);
        expect(parsed.item.name).toBe('Acetone');
        expect(parsed.location.name).toBe('Cabinet A');

        // Normalization checks (if logic exists in schema, which it typically doesn't, 
        // but repo does checks. Schema logic mainly handles types/defaults)
    });

    it('LotReadSchema handles null quantities gracefully', () => {
        const weirdLot = {
            id: '00000000-0000-0000-0000-000000000000',
            item_id: '00000000-0000-0000-0000-000000000000',
            quantity: null // Should transform to 0
        };
        const parsed = LotReadSchema.parse(weirdLot);
        expect(parsed.quantity).toBe(0);
    });

    it('validates ContainerReadSchema correctly', () => {
        const parsed = ContainerReadSchema.parse({
            id: '00000000-0000-0000-0000-000000000000',
            containerId: '00000000-0000-0000-0000-000000000000',
            itemId: '00000000-0000-0000-0000-000000000000',
            quantity: 5,
            currentQuantity: 5,
            originalQuantity: 10,
            itemName: 'Acetone'
        });

        expect(parsed.quantity).toBe(5);
        expect(parsed.originalQuantity).toBe(10);
    });

    it('validates ItemInventorySummarySchema correctly', () => {
        const parsed = ItemInventorySummarySchema.parse({
            id: '00000000-0000-0000-0000-000000000000',
            name: 'Acetone',
            activeContainerCount: 3,
            locationCount: 2,
            preferredStorageLabel: 'Cabinet A'
        });

        expect(parsed.name).toBe('Acetone');
        expect(parsed.activeContainerCount).toBe(3);
    });

    it('Throws on invalid data shape', () => {
        const badLot = {
            id: 'not-a-uuid',
            item_id: 'valid-uuid'
        };
        expect(() => LotReadSchema.parse(badLot)).toThrow();
    });

});
