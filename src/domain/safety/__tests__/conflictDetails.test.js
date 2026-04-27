import { describe, it, expect } from 'vitest';
import { getConflictDetails, getConflictRuleId, getRuleDescription } from '../conflictDetails';

describe('conflictDetails', () => {
    describe('getConflictDetails', () => {
        it('returns detailed info for acid+base conflict', () => {
            const conflict = {
                hazardA: 'acid',
                hazardB: 'base',
                itemA: { id: 'c1', name: 'HCl' },
                itemB: { id: 'c2', name: 'NaOH' }
            };

            const result = getConflictDetails(conflict);

            expect(result.title).toBe('Incompatible Storage');
            expect(result.itemA).toEqual({ id: 'c1', name: 'HCl' });
            expect(result.itemB).toEqual({ id: 'c2', name: 'NaOH' });
            expect(result.reason).toContain('exothermic');
            expect(result.learnMore).toBeInstanceOf(Array);
            expect(result.learnMore.length).toBeGreaterThan(0);
        });

        it('returns detailed info for flammable+oxidizer conflict', () => {
            const conflict = {
                hazardA: 'flammable',
                hazardB: 'oxidizer',
                itemA: { id: 'c1', name: 'Acetone' },
                itemB: { id: 'c2', name: 'KMnO4' }
            };

            const result = getConflictDetails(conflict);

            expect(result.reason).toContain('fire');
            expect(result.learnMore).toBeInstanceOf(Array);
        });

        it('returns detailed info for toxic+acid conflict (cyanide)', () => {
            const conflict = {
                hazardA: 'toxic',
                hazardB: 'acid',
                itemA: { id: 'c1', name: 'KCN' },
                itemB: { id: 'c2', name: 'HCl' }
            };

            const result = getConflictDetails(conflict);

            expect(result.reason).toContain('HCN');
            expect(result.learnMore.some(item => item.toLowerCase().includes('cyanide'))).toBe(true);
        });

        it('handles reversed hazard order (base+acid)', () => {
            const conflict = {
                hazardA: 'base',
                hazardB: 'acid',
                itemA: { id: 'c1', name: 'NaOH' },
                itemB: { id: 'c2', name: 'HCl' }
            };

            const result = getConflictDetails(conflict);

            expect(result.reason).toContain('exothermic');
        });

        it('returns generic fallback for unmapped conflicts', () => {
            const conflict = {
                hazardA: 'unknown_hazard',
                hazardB: 'another_unknown',
                itemA: { id: 'c1', name: 'Item1' },
                itemB: { id: 'c2', name: 'Item2' }
            };

            const result = getConflictDetails(conflict);

            expect(result.title).toBe('Incompatible Storage');
            expect(result.reason).toBeTruthy();
            expect(result.learnMore).toBeInstanceOf(Array);
        });

        it('uses translation function when provided', () => {
            const mockT = (key, options) => `TRANSLATED: ${key}`;

            const conflict = {
                hazardA: 'acid',
                hazardB: 'base',
                itemA: { id: 'c1', name: 'HCl' },
                itemB: { id: 'c2', name: 'NaOH' }
            };

            const result = getConflictDetails(conflict, mockT);

            expect(result.title).toContain('TRANSLATED');
        });
    });

    describe('getConflictRuleId', () => {
        it('returns consistent ID regardless of order', () => {
            const id1 = getConflictRuleId('acid', 'base');
            const id2 = getConflictRuleId('base', 'acid');

            expect(id1).toBe(id2);
        });

        it('returns alphabetically sorted pair', () => {
            const id = getConflictRuleId('oxidizer', 'flammable');

            expect(id).toBe('flammable:oxidizer');
        });

        it('handles same hazard twice', () => {
            const id = getConflictRuleId('acid', 'acid');

            expect(id).toBe('acid:acid');
        });
    });

    describe('getRuleDescription', () => {
        it('returns concise description for acid+base', () => {
            const desc = getRuleDescription('acid:base');

            expect(desc).toBeTruthy();
            expect(desc.length).toBeLessThan(100);
            expect(desc.toLowerCase()).toContain('acid');
        });

        it('returns concise description for flammable+oxidizer', () => {
            const desc = getRuleDescription('flammable:oxidizer');

            expect(desc).toBeTruthy();
            expect(desc.toLowerCase()).toMatch(/oxidizer|flammable/);
        });

        it('returns fallback for unknown rule', () => {
            const desc = getRuleDescription('unknown:hazard');

            expect(desc).toBeTruthy();
        });

        it('uses translation function when provided', () => {
            const mockT = (key, options) => `TRANSLATED: ${key}`;
            const desc = getRuleDescription('acid:base', mockT);

            expect(desc).toContain('TRANSLATED');
        });
    });
});
