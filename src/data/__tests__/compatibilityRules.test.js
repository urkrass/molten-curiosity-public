import { describe, it, expect } from 'vitest';
import { checkCompatibility, COMPATIBILITY_MATRIX } from '../compatibilityRules';

describe('Compatibility Rules', () => {
    it('should identify incompatible items correctly', () => {
        // GHS03 (Oxidizer) vs GHS02 (Flammable) - Should conflict
        const result = checkCompatibility(['GHS03'], ['GHS02']);
        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({
            source: 'GHS03',
            conflict: 'GHS02'
        });
    });

    it('should not flag compatible items', () => {
        // GHS07 (Irritant) vs GHS08 (Health Hazard) - Generally okay in this simplified matrix
        // Note: Check matrix to be sure. GHS07 is not in our simplified keys, so should be safe.
        const result = checkCompatibility(['GHS07'], ['GHS08']);
        expect(result).toHaveLength(0);
    });

    it('should handle empty inputs', () => {
        expect(checkCompatibility([], ['GHS01'])).toEqual([]);
        expect(checkCompatibility(['GHS01'], [])).toEqual([]);
    });

    it('should verify matrix integrity', () => {
        // Ensure GHS01 (Explosive) is incompatible with almost everything
        const explosivesConflicts = COMPATIBILITY_MATRIX['GHS01'];
        expect(explosivesConflicts).toContain('GHS02'); // Flammables
        expect(explosivesConflicts).toContain('GHS03'); // Oxidizers
        expect(explosivesConflicts).toContain('GHS05'); // Corrosives
    });
});
