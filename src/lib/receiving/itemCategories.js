export const RECEIVING_UNIT_OPTIONS_BY_KIND = {
    chemical: ['mL', 'L', 'g', 'kg'],
    equipment: ['unit', 'set'],
    glassware: ['unit', 'set'],
    disposable: ['unit', 'pack']
};

export const deriveLineKind = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    if (normalized === 'reagent' || normalized === 'chemical') return 'chemical';
    if (normalized === 'glassware') return 'glassware';
    if (normalized === 'equipment' || normalized === 'instrument' || normalized === 'tool') return 'equipment';
    if (normalized === 'disposable' || normalized === 'consumable') return 'disposable';
    return 'chemical';
};

export const normalizeReceivingCategory = (value) => String(value || 'reagent').trim().toLowerCase();

export const inferTemporaryItemCategory = (name = '') => {
    const text = String(name || '').toLowerCase();

    if (/\b(beaker|flask|pipette|burette|cylinder|funnel|glass rod|watch glass|test tube|tube)\b/.test(text)) {
        return 'glassware';
    }

    if (/\b(microscope|burner|balance|thermometer|sensor|stand|clamp|rack|tongs|spatula|goggles|forceps|scissors|meter)\b/.test(text)) {
        return 'equipment';
    }

    if (/\b(tip|tips|wipe|wipes|glove|gloves|paper|filter|disposable|consumable)\b/.test(text)) {
        return 'disposable';
    }

    return 'reagent';
};

export const getReceivingUnitSuggestions = (lineDraft, inlineItemDraft) => {
    const category = deriveLineKind(
        lineDraft?.itemCategorySnapshot
        || lineDraft?.lineKind
        || inlineItemDraft?.category
    );
    return RECEIVING_UNIT_OPTIONS_BY_KIND[category] || RECEIVING_UNIT_OPTIONS_BY_KIND.chemical;
};
