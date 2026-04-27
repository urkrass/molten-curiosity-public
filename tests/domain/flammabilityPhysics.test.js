import { describe, it, expect } from 'vitest';
import { createInitialSimulationState, stepSimulation, classifyHazardZone } from '../../src/components/simulation/flammabilityPhysics';

const acetone = { id: 'acetone', type: 'liquid', lfl: 2.5, ufl: 12.8, expansion: 300 };

const runFor = ({ state, seconds, params }) => {
    let next = state;
    const steps = Math.floor(seconds / 0.05);
    for (let i = 0; i < steps; i += 1) {
        next = stepSimulation({
            state: next,
            dtSec: 0.05,
            ...params,
        });
    }
    return next;
};

describe('Flammability educational physics engine', () => {
    it('raises concentration faster in smaller rooms', () => {
        const baseState = createInitialSimulationState({ chemical: acetone, sourceAmount: 200, sourceMode: 'pulse' });

        const small = runFor({
            state: baseState,
            seconds: 20,
            params: {
                chemical: acetone,
                room: { volume: 20 },
                sourceAmount: 200,
                sourceMode: 'pulse',
                ach: 0,
            },
        });

        const large = runFor({
            state: baseState,
            seconds: 20,
            params: {
                chemical: acetone,
                room: { volume: 500 },
                sourceAmount: 200,
                sourceMode: 'pulse',
                ach: 0,
            },
        });

        expect(small.metrics.measuredLelPct).toBeGreaterThan(large.metrics.measuredLelPct);
    });

    it('ventilation decreases detector concentration', () => {
        const baseState = createInitialSimulationState({ chemical: acetone, sourceAmount: 300, sourceMode: 'continuous' });

        const stagnant = runFor({
            state: baseState,
            seconds: 60,
            params: {
                chemical: acetone,
                room: { volume: 60 },
                sourceAmount: 300,
                sourceMode: 'continuous',
                ach: 0,
            },
        });

        const ventilated = runFor({
            state: baseState,
            seconds: 60,
            params: {
                chemical: acetone,
                room: { volume: 60 },
                sourceAmount: 300,
                sourceMode: 'continuous',
                ach: 8,
            },
        });

        expect(stagnant.metrics.concPct).toBeGreaterThan(ventilated.metrics.concPct);
    });

    it('classifies rich mixtures above UEL', () => {
        const zone = classifyHazardZone({ concPct: 13, lelPct: 520, uelPct: 102 });
        expect(zone).toBe('rich');
    });

    it('applies detector lag so measured value trails raw concentration', () => {
        const initial = createInitialSimulationState({ chemical: acetone, sourceAmount: 400, sourceMode: 'pulse' });
        const next = stepSimulation({
            state: initial,
            dtSec: 0.05,
            chemical: acetone,
            room: { volume: 20 },
            sourceAmount: 400,
            sourceMode: 'pulse',
            ach: 0,
            detectorLagSec: 6,
        });

        expect(next.metrics.rawConcPct).toBeGreaterThan(next.measuredConcPct);
    });
});
