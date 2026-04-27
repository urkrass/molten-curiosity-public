import { evaluateMoveSafety } from '../../domain/safety/evaluateMove';

export const buildMoveSafetyItem = (source) => {
    const item = source?.item || source;
    if (!item) return null;

    const id = item.id || source?.item_id;
    if (!id) return null;

    return {
        id,
        name: item.name || source?.itemName || source?.item_name || 'Unknown item',
        ghs: item.ghs || [],
        hazard_groups: item.hazard_groups || [],
        hazardTags: item.hazardTags || []
    };
};

export const buildMoveSafetyTargetItems = (lots = []) => {
    const map = new Map();

    lots.forEach((lot) => {
        const item = buildMoveSafetyItem(lot);
        if (item && !map.has(item.id)) {
            map.set(item.id, item);
        }
    });

    return Array.from(map.values());
};

export const evaluateAuthoritativeMoveSafety = ({ lot, targetLots, t } = {}) => evaluateMoveSafety({
    movingItem: buildMoveSafetyItem(lot),
    targetItems: buildMoveSafetyTargetItems(targetLots),
    t
});

export const assertMoveSafetyAllowed = ({ safetyResult, acknowledged = false } = {}) => {
    if (safetyResult?.severity === 'high') {
        throw new Error('Move blocked by safety policy');
    }

    if (safetyResult?.severity && safetyResult.severity !== 'none' && !acknowledged) {
        throw new Error('Safety acknowledgement required');
    }
};

export const enforceAuthoritativeMoveSafety = async ({
    lot,
    targetLocationId,
    acknowledged = false,
    lotsRepository
} = {}) => {
    const targetLots = await lotsRepository.getByLocation(targetLocationId, { lifecycleStatus: 'active' });
    const safetyResult = evaluateAuthoritativeMoveSafety({ lot, targetLots });
    assertMoveSafetyAllowed({ safetyResult, acknowledged });
    return safetyResult;
};
