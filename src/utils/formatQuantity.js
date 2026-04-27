const COUNT_UNITS = new Set([
    'pcs',
    'piece',
    'pieces',
    'box',
    'boxes',
    'pack',
    'packs',
    'roll',
    'rolls'
]);

const normalizeUnit = (unit) => {
    if (!unit) return '';
    return String(unit).trim().toLowerCase();
};

const roundTo = (value, decimals) => {
    const factor = Math.pow(10, decimals);
    return Math.round((value + Number.EPSILON) * factor) / factor;
};

export const formatQuantity = (value, unit, decimals = 2) => {
    if (value === null || value === undefined || value === '') return '0';

    const numeric = Number(value);
    if (Number.isNaN(numeric)) return String(value);

    const normalizedUnit = normalizeUnit(unit);
    if (COUNT_UNITS.has(normalizedUnit)) {
        return String(Math.round(numeric));
    }

    const rounded = roundTo(numeric, decimals);
    return String(rounded);
};
