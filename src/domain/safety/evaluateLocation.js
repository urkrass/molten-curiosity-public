import { HAZARD_GROUPS, GHS_TO_HAZARD_MAP } from './hazardTaxonomy';
import { getIncompatibleGroups } from './compatibilityRules';

/**
 * Normalizes an item's data into a flat list of Hazard Groups.
 * @param {Object} item - Inventory item (from DB or state)
 * @returns {string[]} list of HAZARD_GROUPS
 */
export const normalizeHazards = (item) => {
    let hazards = new Set();

    // map GHS codes (e.g. 'GHS03')
    if (item.ghs && Array.isArray(item.ghs)) {
        item.ghs.forEach(code => {
            const groups = GHS_TO_HAZARD_MAP[code];
            if (groups) groups.forEach(g => hazards.add(g));
        });
    }

    // map manual tags/groups if they exist (e.g. 'Acid', 'Base')
    // This allows specific overrides (GHS05 is generic Corrosive, tag specifies Acid)
    if (item.hazard_groups && Array.isArray(item.hazard_groups)) {
        item.hazard_groups.forEach(h => hazards.add(h.toLowerCase()));
    } else if (item.hazardTags && Array.isArray(item.hazardTags)) {
        // Legacy support
        item.hazardTags.forEach(tag => {
            const t = tag.toLowerCase();
            if (Object.values(HAZARD_GROUPS).includes(t)) hazards.add(t);
        });
    }

    // Explicit 'Acid' / 'Base' override via Category or Name if needed? 
    // Ideally data should be clean. For now, rely on tags.

    return Array.from(hazards);
};

/**
 * Evaluates a location (or theoretical list of items) for conflicts.
 * @param {Object[]} items - List of items to check against each other
 * @param {Object} [proposedItem] - Optional: A new item being added to the mix
 * @returns {Object} Result { isValid: boolean, conflicts: Array<{source, conflict, items: [id, id]}> }
 */
export const evaluateLocation = (items, proposedItem = null) => {
    const conflicts = [];
    const allItems = proposedItem ? [...items, proposedItem] : items;

    // Optimization: if small n, O(n^2) is fine.

    for (let i = 0; i < allItems.length; i++) {
        const itemA = allItems[i];
        const hazardsA = normalizeHazards(itemA);

        for (let j = i + 1; j < allItems.length; j++) {
            const itemB = allItems[j];
            const hazardsB = normalizeHazards(itemB);

            // Check A vs B
            hazardsA.forEach(hA => {
                const incompatibles = getIncompatibleGroups(hA);
                hazardsB.forEach(hB => {
                    if (incompatibles.includes(hB)) {
                        conflicts.push({
                            hazardA: hA,
                            hazardB: hB,
                            itemA: { id: itemA.id, name: itemA.name },
                            itemB: { id: itemB.id, name: itemB.name },
                            severity: 'high' // Default for now
                        });
                    }
                });
            });
        }
    }

    return {
        isValid: conflicts.length === 0,
        conflicts
    };
};

/**
 * Simple usage for checking if a single new set of hazards is compatible with an existing set.
 * Used for Drag-and-Drop quick checks where we don't have full Item objects, just types.
 * @param {string[]} newHazards - e.g. ['flammable']
 * @param {string[]} existingHazards - e.g. ['oxidizer']
 */
export const isCompatibleSet = (newHazards, existingHazards) => {
    for (const hA of newHazards) {
        const incompatibles = getIncompatibleGroups(hA);
        for (const hB of existingHazards) {
            if (incompatibles.includes(hB)) return false;
        }
    }
    return true;
};
