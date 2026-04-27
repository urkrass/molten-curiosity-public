/**
 * Generates user-friendly messages for safety conflicts.
 */

export const explainConflict = (conflict, t) => {
    // If 't' (translate function) is provided, use keys. Else return default English.
    const { hazardA, hazardB, itemA, itemB } = conflict;

    const key = `safety.conflict.${hazardA}.${hazardB}`; // safety.conflict.acid.base
    const fallback = `${itemA.name} (${hazardA}) cannot be stored with ${itemB.name} (${hazardB}).`;

    if (t) {
        return t(key, {
            itemA: itemA.name,
            itemB: itemB.name,
            hazardA,
            hazardB,
            defaultValue: fallback
        });
    }

    return fallback;
};
