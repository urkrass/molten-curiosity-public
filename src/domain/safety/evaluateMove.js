import { evaluateLocation } from './evaluateLocation';
import { getConflictDetails, getConflictRuleId } from './conflictDetails';
import { explainConflict } from './explainConflict';

const SEVERITY_MAP = {
    'acid:base': 'high',
    'acid:toxic': 'high',
    'acid:water_reactive': 'high',
    'base:water_reactive': 'high',
    'flammable:oxidizer': 'high',
    'explosive:flammable': 'high',
    'explosive:oxidizer': 'high',
    'oxidizer:water_reactive': 'high',
    'flammable:water_reactive': 'high',
    'oxidizer:toxic': 'medium',
    'corrosive:oxidizer': 'medium',
    'corrosive:explosive': 'medium'
};

const getConflictSeverity = (conflict) => {
    const ruleId = getConflictRuleId(conflict.hazardA, conflict.hazardB);
    return SEVERITY_MAP[ruleId] || 'medium';
};

export const evaluateMoveSafety = ({ targetItems, movingItem, t } = {}) => {
    if (!movingItem) {
        return {
            ok: true,
            conflicts: [],
            severity: 'none',
            explanation: []
        };
    }

    const safeTargetItems = Array.isArray(targetItems) ? targetItems : [];
    const result = evaluateLocation(safeTargetItems, movingItem);

    if (result.isValid) {
        return {
            ok: true,
            conflicts: [],
            severity: 'none',
            explanation: []
        };
    }

    const conflicts = result.conflicts.map((conflict) => ({
        ...conflict,
        severity: getConflictSeverity(conflict)
    }));

    const severity = conflicts.some((c) => c.severity === 'high')
        ? 'high'
        : conflicts.some((c) => c.severity === 'medium')
            ? 'medium'
            : 'low';

    const explanation = conflicts.map((conflict) => {
        const details = getConflictDetails(conflict, t);
        return {
            ...details,
            message: explainConflict(conflict, t),
            severity: conflict.severity
        };
    });

    return {
        ok: false,
        conflicts,
        severity,
        explanation
    };
};
