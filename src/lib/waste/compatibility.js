const HAZARD_ALIASES = {
  organic: 'flammable',
  solvent: 'flammable',
  solvents: 'flammable',
  ignitable: 'flammable',
  corrosive_acid: 'acid',
  corrosive_base: 'base',
  cyanides: 'cyanide',
  sulfides: 'sulfide',
};

export const DEFAULT_WASTE_COMPLIANCE_POLICY = {
  label: 'RCRA-aligned internal policy',
  satelliteLimitMl: 208000,
  satelliteTransferDays: 3,
  satelliteWarningPercent: 80,
  satelliteCriticalPercent: 100,
  centralAccumulationDays: 90,
  centralWarningDays: 14,
  centralInspectionWarningDays: 2,
};

export const WASTE_HAZARD_RULES = [
  {
    code: 'flammable_vs_oxidizer',
    left: ['flammable', 'organic'],
    right: ['oxidizer'],
    severity: 'high',
    message: 'Flammable or organic waste must not be collected with oxidizers.',
  },
  {
    code: 'acid_vs_base',
    left: ['acid'],
    right: ['base'],
    severity: 'high',
    message: 'Acid waste must not be collected with base waste.',
  },
  {
    code: 'acid_vs_toxic_reactive',
    left: ['acid'],
    right: ['cyanide', 'sulfide', 'toxic'],
    severity: 'high',
    message: 'Acid waste must not be collected with cyanide, sulfide, or toxic reactive waste.',
  },
  {
    code: 'water_reactive_vs_aqueous',
    left: ['water_reactive'],
    right: ['aqueous', 'acid', 'base'],
    severity: 'high',
    message: 'Water-reactive waste must be isolated from aqueous, acid, and base waste.',
  },
  {
    code: 'organic_peroxide_vs_reactive',
    left: ['organic_peroxide'],
    right: ['flammable', 'oxidizer', 'acid', 'base', 'water_reactive', 'toxic'],
    severity: 'high',
    message: 'Organic peroxide waste requires isolated collection.',
  },
];

export const normalizeHazards = (values = []) => {
  const input = Array.isArray(values) ? values : [values];
  const normalized = input
    .flatMap((value) => String(value || '').split(/[,\s/]+/))
    .map((value) => value.trim().toLowerCase().replace(/[-\s]+/g, '_'))
    .filter(Boolean)
    .map((value) => HAZARD_ALIASES[value] || value);

  return Array.from(new Set(normalized));
};

export const combineHazards = (...sets) =>
  normalizeHazards(sets.flatMap((set) => (Array.isArray(set) ? set : [set])).filter(Boolean));

const intersects = (left = [], right = []) => {
  const rightSet = new Set(normalizeHazards(right));
  return normalizeHazards(left).some((value) => rightSet.has(value));
};

export const getWasteHazardConflicts = (leftHazards = [], rightHazards = []) => {
  const left = normalizeHazards(leftHazards);
  const right = normalizeHazards(rightHazards);

  if (!left.length || !right.length) return [];

  return WASTE_HAZARD_RULES.filter((rule) => (
    (intersects(left, rule.left) && intersects(right, rule.right)) ||
    (intersects(left, rule.right) && intersects(right, rule.left))
  )).map((rule) => ({
    code: rule.code,
    severity: rule.severity,
    message: rule.message,
    leftHazards: left.filter((hazard) => rule.left.includes(hazard) || rule.right.includes(hazard)),
    rightHazards: right.filter((hazard) => rule.left.includes(hazard) || rule.right.includes(hazard)),
  }));
};

export const getFillPercent = (current, max) => {
  if (!max || Number(max) <= 0) return 0;
  return Math.min(999, Math.round((Number(current || 0) / Number(max || 1)) * 100));
};

export const toDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const addDays = (value, days) => {
  const base = toDate(value);
  if (!base || !Number.isFinite(Number(days))) return null;
  const next = new Date(base);
  next.setDate(next.getDate() + Number(days));
  return next;
};

export const daysBetween = (fromValue, toValue = new Date()) => {
  const from = toDate(fromValue);
  const to = toDate(toValue);
  if (!from || !to) return null;
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
};

export const deriveDeadlineState = ({ startDate, limitDays, warningDays = 0, now = new Date() } = {}) => {
  const start = toDate(startDate);
  const limit = Number(limitDays || 0);

  if (!start || !limit) {
    return {
      status: 'missing',
      startDate: start,
      deadline: null,
      daysElapsed: start ? daysBetween(start, now) : null,
      daysRemaining: null,
    };
  }

  const deadline = addDays(start, limit);
  const daysElapsed = daysBetween(start, now);
  const daysRemaining = Math.ceil((deadline.getTime() - toDate(now).getTime()) / (1000 * 60 * 60 * 24));
  let status = 'current';

  if (daysRemaining < 0) {
    status = 'overdue';
  } else if (daysRemaining <= Number(warningDays || 0)) {
    status = 'warning';
  }

  return {
    status,
    startDate: start,
    deadline,
    daysElapsed,
    daysRemaining,
  };
};

export const evaluateWasteCompatibility = ({
  incomingHazards = [],
  existingHazards = [],
  allowedHazardGroups = [],
  incompatibleHazardGroups = [],
  allowedWasteStreamIds = [],
  wasteStreamId = null,
  destinationStatus = 'active',
} = {}) => {
  const incoming = normalizeHazards(incomingHazards);
  const existing = normalizeHazards(existingHazards);
  const allowedHazards = normalizeHazards(allowedHazardGroups);
  const blockedHazards = normalizeHazards(incompatibleHazardGroups);
  const blockers = [];
  const warnings = [];

  if (destinationStatus === 'blocked') {
    blockers.push('Destination is blocked.');
  }

  if (
    Array.isArray(allowedWasteStreamIds) &&
    allowedWasteStreamIds.length > 0 &&
    wasteStreamId &&
    !allowedWasteStreamIds.includes(wasteStreamId)
  ) {
    blockers.push('Waste stream is not allowed in this destination.');
  }

  if (allowedHazards.length > 0) {
    const outsideAllowed = incoming.filter((hazard) => !allowedHazards.includes(hazard));
    if (outsideAllowed.length > 0) {
      blockers.push(`Hazard group not allowed here: ${outsideAllowed.join(', ')}.`);
    }
  }

  const blockedIncoming = incoming.filter((hazard) => blockedHazards.includes(hazard));
  if (blockedIncoming.length > 0) {
    blockers.push(`Hazard group is explicitly incompatible with this destination: ${blockedIncoming.join(', ')}.`);
  }

  const conflicts = getWasteHazardConflicts(incoming, existing);
  conflicts.forEach((conflict) => blockers.push(conflict.message));

  if (!incoming.length) {
    warnings.push('No hazard groups were supplied for compatibility screening.');
  }

  return {
    ok: blockers.length === 0,
    severity: blockers.length > 0 ? 'high' : warnings.length > 0 ? 'medium' : 'none',
    blockers,
    warnings,
    conflicts,
    incomingHazards: incoming,
    existingHazards: existing,
    message: blockers[0] || warnings[0] || 'Compatible with this destination.',
  };
};
