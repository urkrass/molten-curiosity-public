export const COMPATIBILITY_MATRIX = {
    'GHS01': ['GHS02', 'GHS03', 'GHS04', 'GHS05'], // Explosives: Keep away from almost everything
    'GHS02': ['GHS01', 'GHS03', 'GHS04'],          // Flammables: No Oxidizers, Compr. Gases, Explosives
    'GHS03': ['GHS01', 'GHS02', 'GHS08', 'GHS09'], // Oxidizers: No Flammables, Explosives, Toxics
    'GHS04': ['GHS01', 'GHS02'],                   // Compressed Gas: No Heat/Fire risks
    'GHS05': ['GHS01'],                            // Corrosives: Careful with explosives
    'GHS06': ['GHS03'],                            // Toxic: No Oxidizers (risk of fire spreading fumes)
    // Simplified logic for MVP
};

export const getIncompatibleTypes = (ghsId) => {
    return COMPATIBILITY_MATRIX[ghsId] || [];
};

export const checkCompatibility = (itemGhsIds, locationGhsIds) => {
    const conflicts = [];

    // Check each GHS ID of the item against the location's existing hazards
    itemGhsIds.forEach(itemId => {
        const incompatibleWithItem = getIncompatibleTypes(itemId);

        locationGhsIds.forEach(locId => {
            if (incompatibleWithItem.includes(locId)) {
                conflicts.push({
                    source: itemId,
                    conflict: locId
                });
            }
        });
    });

    return conflicts;
};
