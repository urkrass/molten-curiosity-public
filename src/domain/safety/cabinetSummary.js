import { normalizeHazards } from './evaluateLocation';

/**
 * Computes the "emergent identity" of a cabinet based on its contents.
 * Returns a set of unique hazard groups present in the cabinet.
 * 
 * @param {Object[]} items - Array of chemical items in the cabinet
 * @returns {string[]} Array of unique hazard group identifiers
 */
export const getCabinetSummary = (items) => {
    if (!items || items.length === 0) {
        return [];
    }

    const hazardSet = new Set();

    items.forEach(item => {
        const hazards = normalizeHazards(item);
        hazards.forEach(h => hazardSet.add(h));
    });

    return Array.from(hazardSet).sort();
};

/**
 * Returns a visual representation of cabinet contents for UI display.
 * Groups hazards and provides icon/color hints.
 * 
 * @param {Object[]} items - Array of chemical items in the cabinet
 * @returns {Object} { hazards: string[], isEmpty: boolean, itemCount: number }
 */
export const getCabinetProfile = (items) => {
    const hazards = getCabinetSummary(items);

    return {
        hazards,
        isEmpty: items.length === 0,
        itemCount: items.length
    };
};

/**
 * Maps hazard groups to display properties (color, icon, label).
 * Used for rendering cabinet state strips.
 */
export const HAZARD_DISPLAY = {
    flammable: {
        color: 'red',
        icon: 'flame',
        label: 'Flammable'
    },
    oxidizer: {
        color: 'yellow',
        icon: 'circle-dot',
        label: 'Oxidizer'
    },
    acid: {
        color: 'stone',
        icon: 'droplet',
        label: 'Acid'
    },
    base: {
        color: 'blue',
        icon: 'beaker',
        label: 'Base'
    },
    toxic: {
        color: 'purple',
        icon: 'skull',
        label: 'Toxic'
    },
    water_reactive: {
        color: 'orange',
        icon: 'zap',
        label: 'Water Reactive'
    },
    explosive: {
        color: 'red',
        icon: 'bomb',
        label: 'Explosive'
    },
    compressed_gas: {
        color: 'gray',
        icon: 'wind',
        label: 'Gas'
    },
    corrosive: {
        color: 'amber',
        icon: 'droplets',
        label: 'Corrosive'
    },
    organic_peroxide: {
        color: 'rose',
        icon: 'flame',
        label: 'Peroxide'
    },
    general: {
        color: 'emerald',
        icon: 'check-circle',
        label: 'General'
    }
};
