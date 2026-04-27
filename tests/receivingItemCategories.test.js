import { describe, expect, it } from 'vitest';
import {
    deriveLineKind,
    getReceivingUnitSuggestions,
    inferTemporaryItemCategory,
    normalizeReceivingCategory
} from '../src/lib/receiving/itemCategories';

describe('receiving item category helpers', () => {
    it('canonicalizes receiving category aliases for workflow logic', () => {
        expect(deriveLineKind('reagent')).toBe('chemical');
        expect(deriveLineKind('Chemical')).toBe('chemical');
        expect(deriveLineKind('Instrument')).toBe('equipment');
        expect(deriveLineKind('Tool')).toBe('equipment');
        expect(deriveLineKind('Consumable')).toBe('disposable');
        expect(deriveLineKind('unknown')).toBe('chemical');
        expect(normalizeReceivingCategory('  Glassware  ')).toBe('glassware');
    });

    it('infers temporary item category from receiving item names', () => {
        expect(inferTemporaryItemCategory('250 mL beaker')).toBe('glassware');
        expect(inferTemporaryItemCategory('digital balance')).toBe('equipment');
        expect(inferTemporaryItemCategory('nitrile gloves')).toBe('disposable');
        expect(inferTemporaryItemCategory('sodium chloride')).toBe('reagent');
    });

    it('returns receiving unit suggestions from the derived category', () => {
        expect(getReceivingUnitSuggestions({ itemCategorySnapshot: 'reagent' }, {})).toEqual(['mL', 'L', 'g', 'kg']);
        expect(getReceivingUnitSuggestions({ lineKind: 'equipment' }, {})).toEqual(['unit', 'set']);
        expect(getReceivingUnitSuggestions({}, { category: 'disposable' })).toEqual(['unit', 'pack']);
        expect(getReceivingUnitSuggestions({}, {})).toEqual(['mL', 'L', 'g', 'kg']);
    });
});
