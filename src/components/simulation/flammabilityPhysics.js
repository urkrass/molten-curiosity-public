const EPSILON = 1e-6;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const toVaporPotentialLiters = (chemical, sourceAmount) => {
    if (!chemical) {
        return 0;
    }

    if (chemical.type === 'gas') {
        return Math.max(0, sourceAmount);
    }

    return Math.max(0, (sourceAmount * chemical.expansion) / 1000);
};

export const createInitialSimulationState = ({ chemical, sourceAmount, sourceMode = 'pulse' }) => {
    const potentialVaporLiters = toVaporPotentialLiters(chemical, sourceAmount);

    return {
        elapsedSec: 0,
        sourceMode,
        potentialVaporLiters,
        sourceRemainingLiters: sourceMode === 'pulse' ? potentialVaporLiters : Number.POSITIVE_INFINITY,
        airborneVaporLiters: 0,
        emittedVaporLiters: 0,
        measuredConcPct: 0,
        detectorZone: 'safe',
        pendingZone: 'safe',
        pendingZoneAgeSec: 0,
    };
};

export const classifyHazardZone = ({ concPct, lelPct, uelPct }) => {
    if (uelPct >= 100) {
        return 'rich';
    }

    if (concPct > 0 && lelPct >= 100 && uelPct < 100) {
        return 'flammable';
    }

    if (lelPct >= 20) {
        return 'danger';
    }

    if (lelPct >= 10) {
        return 'warning';
    }

    return 'safe';
};

const sourceFlowRateLps = ({ chemical, sourceMode, sourceAmount, sourceRemainingLiters, elapsedSec }) => {
    if (!chemical) {
        return 0;
    }

    if (sourceMode === 'continuous') {
        if (chemical.type === 'gas') {
            return Math.max(0.06, sourceAmount / 240);
        }

        return Math.max(0.02, sourceAmount / 4200);
    }

    if (!Number.isFinite(sourceRemainingLiters) || sourceRemainingLiters <= EPSILON) {
        return 0;
    }

    const baseEvap = chemical.type === 'gas' ? 0.9 : 0.22;
    const timeBoost = clamp(1.1 - elapsedSec / 220, 0.45, 1.1);
    return sourceRemainingLiters * baseEvap * timeBoost;
};

const detectorAlphaForStep = (dtSec, lagSec = 4) => {
    return 1 - Math.exp(-Math.max(0, dtSec) / lagSec);
};

export const computeMetrics = ({ chemical, room, airborneVaporLiters, measuredConcPct }) => {
    const roomLiters = Math.max(1, room.volume * 1000);
    const concPct = (airborneVaporLiters / roomLiters) * 100;
    const lelPct = (concPct / Math.max(chemical.lfl, EPSILON)) * 100;
    const uelPct = (concPct / Math.max(chemical.ufl, EPSILON)) * 100;
    const measuredLelPct = (measuredConcPct / Math.max(chemical.lfl, EPSILON)) * 100;

    return {
        concPct,
        lelPct,
        uelPct,
        measuredLelPct,
        o2Pct: clamp(20.9 * (1 - concPct / 100), 0, 20.9),
        ppm: concPct * 10000,
    };
};

export const stepSimulation = ({
    state,
    dtSec,
    chemical,
    room,
    sourceAmount,
    sourceMode,
    ach,
    detectorLagSec = 4,
    transitionHoldSec = 2,
}) => {
    const dt = clamp(dtSec, 0, 0.1);
    if (!state || !chemical || !room || dt <= 0) {
        return state;
    }

    const sourceRate = sourceFlowRateLps({
        chemical,
        sourceMode,
        sourceAmount,
        sourceRemainingLiters: state.sourceRemainingLiters,
        elapsedSec: state.elapsedSec,
    });

    const emittedThisStep = sourceRate * dt;
    const boundedEmission = sourceMode === 'pulse'
        ? Math.min(emittedThisStep, Math.max(0, state.sourceRemainingLiters))
        : emittedThisStep;

    const roomRemovalPerSec = clamp(ach, 0, 30) / 3600;
    const passiveLossPerSec = 0.002;
    const removedThisStep = state.airborneVaporLiters * (roomRemovalPerSec + passiveLossPerSec) * dt;

    const nextAirborne = Math.max(0, state.airborneVaporLiters + boundedEmission - removedThisStep);
    const nextRemaining = sourceMode === 'pulse'
        ? Math.max(0, state.sourceRemainingLiters - boundedEmission)
        : Number.POSITIVE_INFINITY;

    const rawMetrics = computeMetrics({
        chemical,
        room,
        airborneVaporLiters: nextAirborne,
        measuredConcPct: state.measuredConcPct,
    });

    const detectorAlpha = detectorAlphaForStep(dt, detectorLagSec);
    const measuredConcPct = state.measuredConcPct + (rawMetrics.concPct - state.measuredConcPct) * detectorAlpha;

    const detectorMetrics = computeMetrics({
        chemical,
        room,
        airborneVaporLiters: nextAirborne,
        measuredConcPct,
    });

    const candidateZone = classifyHazardZone({
        concPct: measuredConcPct,
        lelPct: detectorMetrics.measuredLelPct,
        uelPct: detectorMetrics.uelPct,
    });

    let pendingZone = state.pendingZone;
    let pendingZoneAgeSec = state.pendingZoneAgeSec;
    let detectorZone = state.detectorZone;

    if (candidateZone !== state.detectorZone) {
        if (candidateZone !== state.pendingZone) {
            pendingZone = candidateZone;
            pendingZoneAgeSec = dt;
        } else {
            pendingZoneAgeSec += dt;
        }

        if (pendingZoneAgeSec >= transitionHoldSec) {
            detectorZone = pendingZone;
            pendingZone = detectorZone;
            pendingZoneAgeSec = 0;
        }
    } else {
        pendingZone = state.detectorZone;
        pendingZoneAgeSec = 0;
    }

    return {
        ...state,
        sourceMode,
        elapsedSec: state.elapsedSec + dt,
        sourceRemainingLiters: nextRemaining,
        airborneVaporLiters: nextAirborne,
        emittedVaporLiters: state.emittedVaporLiters + boundedEmission,
        measuredConcPct,
        detectorZone,
        pendingZone,
        pendingZoneAgeSec,
        metrics: {
            ...detectorMetrics,
            rawConcPct: rawMetrics.concPct,
        },
    };
};
