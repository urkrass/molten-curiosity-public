import { describe, it, expect } from 'vitest';
import { evaluateLocation, normalizeHazards, isCompatibleSet } from '../evaluateLocation';
import { HAZARD_GROUPS } from '../hazardTaxonomy';

describe('Safety Domain Logic', () => {

    describe('normalizeHazards', () => {
        it('maps GHS02 to Flammable', () => {
            const item = { ghs: ['GHS02'] };
            const hazards = normalizeHazards(item);
            expect(hazards).toContain(HAZARD_GROUPS.FLAMMABLE);
        });

        it('maps GHS03 to Oxidizer', () => {
            const item = { ghs: ['GHS03'] };
            const hazards = normalizeHazards(item);
            expect(hazards).toContain(HAZARD_GROUPS.OXIDIZER);
        });

        it('supports legacy hazardTags', () => {
            const item = { hazardTags: ['Acid'] };
            const hazards = normalizeHazards(item);
            expect(hazards).toContain(HAZARD_GROUPS.ACID);
        });
    });

    describe('evaluateLocation', () => {
        it('detects Flammable and Oxidizer conflict', () => {
            const items = [
                { id: 1, name: 'Acetone', ghs: ['GHS02'] }, // Flammable
                { id: 2, name: 'H2O2', ghs: ['GHS03'] }     // Oxidizer
            ];

            const result = evaluateLocation(items);
            expect(result.isValid).toBe(false);
            expect(result.conflicts).toHaveLength(1);
            expect(result.conflicts[0].hazardA).toBe(HAZARD_GROUPS.FLAMMABLE);
            expect(result.conflicts[0].hazardB).toBe(HAZARD_GROUPS.OXIDIZER);
        });

        it('detects Acid and Base conflict', () => {
            const items = [
                { id: 1, name: 'HCl', hazardTags: ['Acid'] },
                { id: 2, name: 'NaOH', hazardTags: ['Base'] }
            ];

            const result = evaluateLocation(items);
            expect(result.isValid).toBe(false);
            expect(result.conflicts[0].hazardA).toBe(HAZARD_GROUPS.ACID);
            expect(result.conflicts[0].hazardB).toBe(HAZARD_GROUPS.BASE);
        });

        it('returns valid for safe combinations', () => {
            const items = [
                { id: 1, name: 'NaCl', hazardTags: ['General'] },
                { id: 2, name: 'Water', hazardTags: ['General'] }
            ];

            const result = evaluateLocation(items);
            expect(result.isValid).toBe(true);
        });
    });

    describe('isCompatibleSet', () => {
        it('returns false for mismatched sets', () => {
            expect(isCompatibleSet(['flammable'], ['oxidizer'])).toBe(false);
        });

        it('returns true for safe sets', () => {
            expect(isCompatibleSet(['flammable'], ['flammable'])).toBe(true);
            expect(isCompatibleSet(['general'], ['flammable'])).toBe(true);
            // Assuming General is safe with Flammable in our simplified matrix, checking rules...
            // Checking Matrix: Flammable rejects [Oxidizer, Explosive, Compressed Gas]. General is not in list. Correct.
        });
    });
});
