/**
 * Enhanced conflict explanations with educational content.
 * Provides detailed reasons and "learn more" information for each incompatibility.
 */

/**
 * Maps hazard pair combinations to detailed educational content.
 * Format: "hazardA:hazardB" -> { reason, learnMore }
 */
const CONFLICT_DETAILS = {
    'flammable:oxidizer': {
        reason: 'Oxidizers accelerate combustion → fire/explosion risk',
        learnMore: [
            'Oxidizers release oxygen, which feeds flames',
            'Even a small spark can trigger rapid combustion',
            'Keep flammables and oxidizers in separate storage zones'
        ]
    },
    'oxidizer:flammable': {
        reason: 'Oxidizers accelerate combustion → fire/explosion risk',
        learnMore: [
            'Oxidizers release oxygen, which feeds flames',
            'Even a small spark can trigger rapid combustion',
            'Keep flammables and oxidizers in separate storage zones'
        ]
    },
    'acid:base': {
        reason: 'Violent exothermic reaction → heat, spattering, toxic gas',
        learnMore: [
            'Neutralization reactions release significant heat',
            'Can cause containers to burst or overflow',
            'Store acids and bases in separate sections with spill containment'
        ]
    },
    'base:acid': {
        reason: 'Violent exothermic reaction → heat, spattering, toxic gas',
        learnMore: [
            'Neutralization reactions release significant heat',
            'Can cause containers to burst or overflow',
            'Store acids and bases in separate sections with spill containment'
        ]
    },
    'toxic:acid': {
        reason: 'Cyanides + acids → deadly HCN gas (hydrogen cyanide)',
        learnMore: [
            'Cyanide salts react with acids to produce hydrogen cyanide gas',
            'HCN is extremely toxic and can be fatal at low concentrations',
            'Never store cyanides near acids or in acid spill areas'
        ]
    },
    'acid:toxic': {
        reason: 'Cyanides + acids → deadly HCN gas (hydrogen cyanide)',
        learnMore: [
            'Cyanide salts react with acids to produce hydrogen cyanide gas',
            'HCN is extremely toxic and can be fatal at low concentrations',
            'Never store cyanides near acids or in acid spill areas'
        ]
    },
    'water_reactive:acid': {
        reason: 'Water-reactive materials + moisture → violent reaction',
        learnMore: [
            'Acids often contain water or produce moisture',
            'Water-reactive metals (Na, K) explode on contact with water',
            'Store water-reactive materials in dry, isolated locations'
        ]
    },
    'acid:water_reactive': {
        reason: 'Water-reactive materials + moisture → violent reaction',
        learnMore: [
            'Acids often contain water or produce moisture',
            'Water-reactive metals (Na, K) explode on contact with water',
            'Store water-reactive materials in dry, isolated locations'
        ]
    },
    'water_reactive:base': {
        reason: 'Water-reactive materials + moisture → violent reaction',
        learnMore: [
            'Bases often contain water or produce moisture',
            'Water-reactive metals (Na, K) explode on contact with water',
            'Store water-reactive materials in dry, isolated locations'
        ]
    },
    'base:water_reactive': {
        reason: 'Water-reactive materials + moisture → violent reaction',
        learnMore: [
            'Bases often contain water or produce moisture',
            'Water-reactive metals (Na, K) explode on contact with water',
            'Store water-reactive materials in dry, isolated locations'
        ]
    },
    'water_reactive:oxidizer': {
        reason: 'Water reactives + oxidizers → fire/explosion risk',
        learnMore: [
            'Oxidizers can accelerate reactions with water-reactive materials',
            'Heat generated can ignite flammable byproducts',
            'Keep water-reactive materials completely isolated'
        ]
    },
    'oxidizer:water_reactive': {
        reason: 'Water reactives + oxidizers → fire/explosion risk',
        learnMore: [
            'Oxidizers can accelerate reactions with water-reactive materials',
            'Heat generated can ignite flammable byproducts',
            'Keep water-reactive materials completely isolated'
        ]
    },
    'water_reactive:flammable': {
        reason: 'Water reactives + organics → ignition risk',
        learnMore: [
            'Reaction heat can ignite nearby flammable solvents',
            'Hydrogen gas produced is highly flammable',
            'Maintain strict separation between these classes'
        ]
    },
    'flammable:water_reactive': {
        reason: 'Water reactives + organics → ignition risk',
        learnMore: [
            'Reaction heat can ignite nearby flammable solvents',
            'Hydrogen gas produced is highly flammable',
            'Maintain strict separation between these classes'
        ]
    },
    'explosive:flammable': {
        reason: 'Explosives + flammables → catastrophic fire risk',
        learnMore: [
            'Explosives should be stored in dedicated magazines',
            'Any ignition source near explosives is extremely dangerous',
            'Follow strict regulatory requirements for explosive storage'
        ]
    },
    'flammable:explosive': {
        reason: 'Explosives + flammables → catastrophic fire risk',
        learnMore: [
            'Explosives should be stored in dedicated magazines',
            'Any ignition source near explosives is extremely dangerous',
            'Follow strict regulatory requirements for explosive storage'
        ]
    },
    'explosive:oxidizer': {
        reason: 'Explosives + oxidizers → extreme detonation risk',
        learnMore: [
            'Oxidizers dramatically increase explosive sensitivity',
            'Can lower ignition threshold significantly',
            'Never store oxidizers near explosive materials'
        ]
    },
    'oxidizer:explosive': {
        reason: 'Explosives + oxidizers → extreme detonation risk',
        learnMore: [
            'Oxidizers dramatically increase explosive sensitivity',
            'Can lower ignition threshold significantly',
            'Never store oxidizers near explosive materials'
        ]
    },
    'oxidizer:toxic': {
        reason: 'Oxidizers + toxics → enhanced toxic release risk',
        learnMore: [
            'Oxidizers can react with toxics to release toxic gases',
            'Increased fire risk can volatilize toxic compounds',
            'Segregate to prevent compound emergencies'
        ]
    },
    'toxic:oxidizer': {
        reason: 'Oxidizers + toxics → enhanced toxic release risk',
        learnMore: [
            'Oxidizers can react with toxics to release toxic gases',
            'Increased fire risk can volatilize toxic compounds',
            'Segregate to prevent compound emergencies'
        ]
    }
};

/**
 * Gets the sorted hazard pair key (alphabetical order for consistency).
 */
const getConflictKey = (hazardA, hazardB) => {
    return [hazardA, hazardB].sort().join(':');
};

/**
 * Generates detailed conflict information for a given hazard pair.
 * 
 * @param {Object} conflict - Conflict object from evaluateLocation
 * @param {Function} t - i18n translation function (optional)
 * @returns {Object} { title, reason, learnMore, itemA, itemB }
 */
export const getConflictDetails = (conflict, t = null) => {
    const { hazardA, hazardB, itemA, itemB } = conflict;

    // Try to find specific conflict details
    const key = getConflictKey(hazardA, hazardB);
    const details = CONFLICT_DETAILS[key];

    if (details) {
        return {
            title: t ? t('storage_game.conflict.title', { defaultValue: 'Incompatible Storage' }) : 'Incompatible Storage',
            itemA,
            itemB,
            hazardA,
            hazardB,
            reason: t ? t(`storage_game.conflict.${key}.reason`, { defaultValue: details.reason }) : details.reason,
            learnMore: details.learnMore.map((bullet, idx) =>
                t ? t(`storage_game.conflict.${key}.learn_${idx}`, { defaultValue: bullet }) : bullet
            )
        };
    }

    // Fallback for unmapped conflicts
    return {
        title: t ? t('storage_game.conflict.title', { defaultValue: 'Incompatible Storage' }) : 'Incompatible Storage',
        itemA,
        itemB,
        hazardA,
        hazardB,
        reason: t
            ? t('storage_game.conflict.generic', {
                hazardA,
                hazardB,
                defaultValue: `${hazardA} and ${hazardB} should not be stored together`
            })
            : `${hazardA} and ${hazardB} should not be stored together`,
        learnMore: [
            t ? t('storage_game.conflict.check_sds', { defaultValue: 'Check SDS for specific storage requirements' }) : 'Check SDS for specific storage requirements'
        ]
    };
};

/**
 * Returns a unique identifier for a conflict rule.
 * Used to track which rules have been learned.
 */
export const getConflictRuleId = (hazardA, hazardB) => {
    return getConflictKey(hazardA, hazardB);
};

/**
 * Gets a short rule description for the "rules learned" panel.
 * 
 * @param {string} ruleId - Rule identifier (e.g., 'acid:base')
 * @param {Function} t - i18n translation function (optional)
 * @returns {string} Short rule description
 */
export const getRuleDescription = (ruleId, t = null) => {
    const details = CONFLICT_DETAILS[ruleId];

    if (!details) {
        return t ? t(`storage_game.rule.${ruleId}`, { defaultValue: `Don't mix ${ruleId.replace(':', ' and ')}` })
            : `Don't mix ${ruleId.replace(':', ' and ')}`;
    }

    const [hazardA, hazardB] = ruleId.split(':');

    // Create concise rule statement
    const ruleStatements = {
        'acid:base': 'Acids and bases react violently',
        'flammable:oxidizer': 'Oxidizers and flammables don\'t mix',
        'acid:toxic': 'Cyanides + acids → HCN gas risk',
        'acid:water_reactive': 'Water-reactive materials need dry isolation',
        'base:water_reactive': 'Water-reactive materials need dry isolation',
        'flammable:water_reactive': 'Isolate water-reactive from organics',
        'oxidizer:water_reactive': 'Isolate water-reactive from oxidizers',
        'explosive:flammable': 'Never store explosives with flammables',
        'explosive:oxidizer': 'Never store explosives with oxidizers',
        'oxidizer:toxic': 'Separate oxidizers from toxics'
    };

    return t ? t(`storage_game.rule.${ruleId}`, { defaultValue: ruleStatements[ruleId] || details.reason })
        : (ruleStatements[ruleId] || details.reason);
};
