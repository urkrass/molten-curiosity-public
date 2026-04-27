import { describe, it, expect } from 'vitest';
import { getCabinetSummary, getCabinetProfile, HAZARD_DISPLAY } from '../cabinetSummary';

describe('cabinetSummary', () => {
    describe('getCabinetSummary', () => {
        it('returns empty array for empty cabinet', () => {
            const result = getCabinetSummary([]);
            expect(result).toEqual([]);
        });

        it('returns empty array for null/undefined input', () => {
            expect(getCabinetSummary(null)).toEqual([]);
            expect(getCabinetSummary(undefined)).toEqual([]);
        });

        it('extracts hazards from single item', () => {
            const items = [
                { id: 'c1', name: 'Acetone', hazard_groups: ['flammable'] }
            ];
            const result = getCabinetSummary(items);
            expect(result).toContain('flammable');
            expect(result.length).toBe(1);
        });

        it('extracts unique hazards from multiple items', () => {
            const items = [
                { id: 'c1', name: 'Acetone', hazard_groups: ['flammable'] },
                { id: 'c2', name: 'Ethanol', hazard_groups: ['flammable'] }
            ];
            const result = getCabinetSummary(items);
            expect(result).toContain('flammable');
            expect(result.length).toBe(1);
        });

        it('handles items with multiple hazard groups', () => {
            const items = [
                { id: 'c1', name: 'HCl', hazard_groups: ['acid', 'corrosive'] }
            ];
            const result = getCabinetSummary(items);
            expect(result).toContain('acid');
            expect(result).toContain('corrosive');
            expect(result.length).toBe(2);
        });

        it('deduplicates hazards across multiple items', () => {
            const items = [
                { id: 'c1', name: 'HCl', hazard_groups: ['acid'] },
                { id: 'c2', name: 'H2SO4', hazard_groups: ['acid', 'oxidizer'] },
                { id: 'c3', name: 'HNO3', hazard_groups: ['acid', 'oxidizer'] }
            ];
            const result = getCabinetSummary(items);
            expect(result).toContain('acid');
            expect(result).toContain('oxidizer');
            expect(result.length).toBe(2);
        });

        it('returns sorted hazard array', () => {
            const items = [
                { id: 'c1', name: 'Item', hazard_groups: ['toxic', 'acid', 'oxidizer'] }
            ];
            const result = getCabinetSummary(items);
            expect(result).toEqual(['acid', 'oxidizer', 'toxic']);
        });
    });

    describe('getCabinetProfile', () => {
        it('returns correct profile for empty cabinet', () => {
            const result = getCabinetProfile([]);
            expect(result).toEqual({
                hazards: [],
                isEmpty: true,
                itemCount: 0
            });
        });

        it('returns correct profile for populated cabinet', () => {
            const items = [
                { id: 'c1', name: 'Acetone', hazard_groups: ['flammable'] },
                { id: 'c2', name: 'Ethanol', hazard_groups: ['flammable'] }
            ];
            const result = getCabinetProfile(items);
            expect(result.hazards).toEqual(['flammable']);
            expect(result.isEmpty).toBe(false);
            expect(result.itemCount).toBe(2);
        });

        it('returns correct profile for mixed hazards', () => {
            const items = [
                { id: 'c1', name: 'HCl', hazard_groups: ['acid'] },
                { id: 'c2', name: 'NaOH', hazard_groups: ['base'] }
            ];
            const result = getCabinetProfile(items);
            expect(result.hazards).toContain('acid');
            expect(result.hazards).toContain('base');
            expect(result.isEmpty).toBe(false);
            expect(result.itemCount).toBe(2);
        });
    });

    describe('HAZARD_DISPLAY', () => {
        it('has display config for all common hazards', () => {
            expect(HAZARD_DISPLAY.flammable).toBeDefined();
            expect(HAZARD_DISPLAY.oxidizer).toBeDefined();
            expect(HAZARD_DISPLAY.acid).toBeDefined();
            expect(HAZARD_DISPLAY.base).toBeDefined();
            expect(HAZARD_DISPLAY.toxic).toBeDefined();
            expect(HAZARD_DISPLAY.water_reactive).toBeDefined();
        });

        it('each hazard has required properties', () => {
            Object.values(HAZARD_DISPLAY).forEach(config => {
                expect(config).toHaveProperty('color');
                expect(config).toHaveProperty('icon');
                expect(config).toHaveProperty('label');
            });
        });
    });
});
