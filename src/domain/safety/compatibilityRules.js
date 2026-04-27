import { HAZARD_GROUPS } from './hazardTaxonomy';

/**
 * Compatibility Rules Definition
 * Format: { [SourceGroup]: [IncompatibleGroups...] }
 * Relationships are generally symmetric in reality, but defined explicitly here for lookup speed.
 */
export const COMPATIBILITY_MATRIX = {
    // Based on common laboratory storage segregation guidance.
    [HAZARD_GROUPS.FLAMMABLE]: [
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.ORGANIC_PEROXIDE,
        HAZARD_GROUPS.EXPLOSIVE,
        HAZARD_GROUPS.WATER_REACTIVE
    ],
    [HAZARD_GROUPS.OXIDIZER]: [
        HAZARD_GROUPS.FLAMMABLE,
        HAZARD_GROUPS.ORGANIC_PEROXIDE,
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.TOXIC,
        HAZARD_GROUPS.EXPLOSIVE,
        HAZARD_GROUPS.CORROSIVE
    ],
    [HAZARD_GROUPS.ACID]: [
        HAZARD_GROUPS.BASE,
        HAZARD_GROUPS.TOXIC, // e.g. Cyanide + Acid -> Hydrogen Cyanide
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.ORGANIC_PEROXIDE
    ],
    [HAZARD_GROUPS.BASE]: [
        HAZARD_GROUPS.ACID,
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.ORGANIC_PEROXIDE
    ],
    [HAZARD_GROUPS.WATER_REACTIVE]: [
        HAZARD_GROUPS.ACID,
        HAZARD_GROUPS.BASE,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.FLAMMABLE,
        HAZARD_GROUPS.TOXIC,
        HAZARD_GROUPS.GENERAL, // Isolate from everything due to moisture risk
        HAZARD_GROUPS.CORROSIVE,
        HAZARD_GROUPS.ORGANIC_PEROXIDE,
        HAZARD_GROUPS.COMPRESSED_GAS,
        HAZARD_GROUPS.EXPLOSIVE
    ],
    [HAZARD_GROUPS.EXPLOSIVE]: [
        HAZARD_GROUPS.FLAMMABLE,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.ACID,
        HAZARD_GROUPS.BASE,
        HAZARD_GROUPS.TOXIC,
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.ORGANIC_PEROXIDE,
        HAZARD_GROUPS.CORROSIVE,
        HAZARD_GROUPS.COMPRESSED_GAS
    ],
    [HAZARD_GROUPS.TOXIC]: [
        HAZARD_GROUPS.ACID,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.WATER_REACTIVE
    ],
    [HAZARD_GROUPS.CORROSIVE]: [
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.EXPLOSIVE
    ],
    [HAZARD_GROUPS.COMPRESSED_GAS]: [
        HAZARD_GROUPS.FLAMMABLE,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.EXPLOSIVE
    ],
    [HAZARD_GROUPS.ORGANIC_PEROXIDE]: [
        HAZARD_GROUPS.FLAMMABLE,
        HAZARD_GROUPS.OXIDIZER,
        HAZARD_GROUPS.ACID,
        HAZARD_GROUPS.BASE,
        HAZARD_GROUPS.WATER_REACTIVE,
        HAZARD_GROUPS.TOXIC,
        HAZARD_GROUPS.CORROSIVE,
        HAZARD_GROUPS.EXPLOSIVE
    ]
};

/**
 * Returns a list of hazard groups that must NOT be stored with the given group.
 * @param {string} hazardGroup 
 * @returns {string[]} List of incompatible groups
 */
export const getIncompatibleGroups = (hazardGroup) => {
    return COMPATIBILITY_MATRIX[hazardGroup] || [];
};
