/**
 * Canonical Hazard Groups for Ambar (Molten Curiosity)
 * Used for validation, GHS mapping, and compatibility checks.
 */

export const HAZARD_GROUPS = {
    FLAMMABLE: 'flammable',
    OXIDIZER: 'oxidizer',
    ACID: 'acid',
    BASE: 'base',
    TOXIC: 'toxic',
    WATER_REACTIVE: 'water_reactive',
    GENERAL: 'general',
    COMPRESSED_GAS: 'compressed_gas',
    EXPLOSIVE: 'explosive',
    CORROSIVE: 'corrosive', // Generic corrosive if specific acid/base not known
    ORGANIC_PEROXIDE: 'organic_peroxide'
};

/**
 * Maps GHS Pictogram IDs to internal Hazard Groups.
 * Note: One GHS symbol can imply multiple groups, or broad groups.
 * This mapping helps normalize Supabase data (often GHS codes) into domain logic.
 */
export const GHS_TO_HAZARD_MAP = {
    'GHS01': [HAZARD_GROUPS.EXPLOSIVE, HAZARD_GROUPS.ORGANIC_PEROXIDE],
    'GHS02': [HAZARD_GROUPS.FLAMMABLE],
    'GHS03': [HAZARD_GROUPS.OXIDIZER],
    'GHS04': [HAZARD_GROUPS.COMPRESSED_GAS],
    'GHS05': [HAZARD_GROUPS.CORROSIVE], // Logic often needs refinement (Acid vs Base) via tags
    'GHS06': [HAZARD_GROUPS.TOXIC],
    'GHS07': [HAZARD_GROUPS.TOXIC], // Lower toxicity, but treated as toxic for segregation often
    'GHS08': [HAZARD_GROUPS.TOXIC], // Health hazard
    'GHS09': [HAZARD_GROUPS.GENERAL] // Environmental - usually safe to store with general unless otherwise specified
};
