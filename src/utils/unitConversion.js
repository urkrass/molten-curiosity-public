
// Basic Unit Conversion Utility

const MASS_UNITS = ['mg', 'g', 'kg'];
const VOLUME_UNITS = ['ml', 'l'];

const CONVERSION_RATES = {
    // Mass (base: g)
    'mg': 0.001,
    'g': 1,
    'kg': 1000,

    // Volume (base: l) - Wait, standard usually ml or l. Let's use ml as base for small lab usage? 
    // Or L. L is standard SI base for volume derived. 
    // Let's use L as base.
    'ml': 0.001,
    'l': 1
};

const TYPE_MAP = {
    'mg': 'mass', 'g': 'mass', 'kg': 'mass',
    'ml': 'volume', 'l': 'volume'
};

/**
 * Converts a value from one unit to another.
 * Returns null if units are incompatible.
 * 
 * @param {number} value - The numerical value to convert
 * @param {string} fromUnit - The unit string (e.g., 'g', 'kg')
 * @param {string} toUnit - The target unit string
 * @returns {number|null} - The converted value or null if incompatible
 */
export const convertUnit = (value, fromUnit, toUnit) => {
    if (value === null || value === undefined || isNaN(value)) return 0;
    if (!fromUnit || !toUnit) return null;

    const from = fromUnit.toLowerCase().trim();
    const to = toUnit.toLowerCase().trim();

    if (from === to) return value;

    const fromType = TYPE_MAP[from];
    const toType = TYPE_MAP[to];

    // Check compatibility
    if (!fromType || !toType || fromType !== toType) {
        return null; // Incompatible or unknown units
    }

    // Convert to base, then to target
    const baseValue = value * CONVERSION_RATES[from];
    const targetValue = baseValue / CONVERSION_RATES[to];

    return targetValue;
};

/**
 * Checks if two units are compatible
 */
export const areUnitsCompatible = (unit1, unit2) => {
    if (!unit1 || !unit2) return false;
    const u1 = unit1.toLowerCase().trim();
    const u2 = unit2.toLowerCase().trim();
    return TYPE_MAP[u1] === TYPE_MAP[u2];
};
