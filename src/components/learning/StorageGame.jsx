import React, { useMemo, useState, useEffect } from 'react';
import {
    DndContext,
    DragOverlay,
    PointerSensor,
    useSensor,
    useSensors,
    useDraggable,
    useDroppable
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import {
    AlertTriangle,
    RotateCcw,
    CheckCircle2,
    Archive,
    Info,
    Beaker,
    Flame,
    Droplet,
    Skull,
    Zap,
    Wind,
    ChevronDown,
    ChevronUp,
    Lightbulb,
    Trophy,
    CircleDot,
    Droplets
} from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { normalizeHazards } from '../../domain/safety/evaluateLocation';
import { getConflictDetails, getConflictRuleId, getRuleDescription } from '../../domain/safety/conflictDetails';
import { getCabinetProfile, HAZARD_DISPLAY } from '../../domain/safety/cabinetSummary';
import { getIncompatibleGroups } from '../../domain/safety/compatibilityRules';

const SHELF_CAPACITY = 3;
const POINTS_PER_ITEM = 8;
const CONFLICT_PENALTY = 20;
const COMPLETION_BONUS = 40;

const SHELVES = [
    { id: 0, key: 'top' },
    { id: 1, key: 'middle' },
    { id: 2, key: 'bottom' }
];

const CABINETS = [
    { id: 'cab-1', name: 'Cabinet A' },
    { id: 'cab-2', name: 'Cabinet B' },
    { id: 'cab-3', name: 'Cabinet C' },
    { id: 'cab-4', name: 'Cabinet D' }
];

const CHEMICALS = [
    { id: 'c1', name: 'Acetone', label: 'Acetone', type: 'flammable', hazard_groups: ['flammable'], formula: 'C₃H₆O' },
    { id: 'c2', name: 'Ethanol', label: 'Ethanol', type: 'flammable', hazard_groups: ['flammable'], formula: 'C₂H₅OH' },
    { id: 'c3', name: 'Potassium Permanganate', label: 'Potassium Permanganate', type: 'oxidizer', hazard_groups: ['oxidizer'], formula: 'KMnO₄' },
    { id: 'c4', name: 'Hydrogen Peroxide 30%', label: 'Hydrogen Peroxide', type: 'oxidizer', hazard_groups: ['oxidizer'], formula: 'H₂O₂' },
    { id: 'c5', name: 'Hydrochloric Acid', label: 'Hydrochloric Acid', type: 'acid', hazard_groups: ['acid'], formula: 'HCl' },
    { id: 'c6', name: 'Sulfuric Acid', label: 'Sulfuric Acid', type: 'acid', hazard_groups: ['acid'], formula: 'H₂SO₄' },
    { id: 'c7', name: 'Sodium Hydroxide', label: 'Sodium Hydroxide', type: 'base', hazard_groups: ['base'], formula: 'NaOH' },
    { id: 'c8', name: 'Ammonium Hydroxide', label: 'Ammonium Hydroxide', type: 'base', hazard_groups: ['base'], formula: 'NH₄OH' },
    { id: 'c9', name: 'Potassium Cyanide', label: 'Potassium Cyanide', type: 'toxic', hazard_groups: ['toxic'], formula: 'KCN' },
    { id: 'c10', name: 'Sodium Chloride', label: 'Sodium Chloride', type: 'general', hazard_groups: ['general'], formula: 'NaCl' },
    { id: 'c11', name: 'Sodium Metal', label: 'Sodium Metal', type: 'water_reactive', hazard_groups: ['water_reactive'], formula: 'Na' }
];

const SCENARIOS = [
    {
        id: 'flammable_oxidizer',
        chemicalIds: ['c1', 'c2', 'c3', 'c4'],
        focusRules: ['flammable:oxidizer']
    },
    {
        id: 'acid_base',
        chemicalIds: ['c5', 'c6', 'c7', 'c8'],
        focusRules: ['acid:base']
    },
    {
        id: 'cyanide_acid',
        chemicalIds: ['c5', 'c9', 'c10'],
        focusRules: ['acid:toxic']
    },
    {
        id: 'water_reactive',
        chemicalIds: ['c1', 'c5', 'c7', 'c11'],
        focusRules: ['acid:water_reactive', 'base:water_reactive', 'flammable:water_reactive']
    },
    {
        id: 'full_storeroom',
        chemicalIds: CHEMICALS.map((chem) => chem.id),
        focusRules: []
    }
];

const buildInitialPlacements = () => {
    const initial = {};
    CHEMICALS.forEach((chem) => {
        initial[chem.id] = null;
    });
    return initial;
};

const buildPairConflicts = ({ itemA, itemB, shelfIdxA, shelfIdxB }) => {
    const distance = Math.abs(shelfIdxA - shelfIdxB);
    if (distance > 1) return [];

    const hazardsA = normalizeHazards(itemA);
    const hazardsB = normalizeHazards(itemB);
    const relation = distance === 0 ? 'same_shelf' : (shelfIdxA < shelfIdxB ? 'above' : 'below');

    const conflicts = [];
    hazardsA.forEach((hazardA) => {
        const incompatibles = getIncompatibleGroups(hazardA);
        hazardsB.forEach((hazardB) => {
            if (incompatibles.includes(hazardB)) {
                conflicts.push({
                    hazardA,
                    hazardB,
                    itemA: { id: itemA.id, name: itemA.name },
                    itemB: { id: itemB.id, name: itemB.name },
                    shelfA: shelfIdxA,
                    shelfB: shelfIdxB,
                    relation,
                    distance
                });
            }
        });
    });

    return conflicts;
};

const HazardIcon = ({ hazardType, size = 14 }) => {
    const icons = {
        flammable: Flame,
        oxidizer: CircleDot,
        acid: Droplet,
        base: Beaker,
        toxic: Skull,
        water_reactive: Zap,
        compressed_gas: Wind,
        corrosive: Droplets,
        general: CheckCircle2
    };

    const Icon = icons[hazardType] || Info;
    return <Icon size={size} />;
};

const Bottle = ({ chem, isDragging }) => {
    const display = HAZARD_DISPLAY[chem.type] || HAZARD_DISPLAY.general;

    const label = chem.label || chem.name;

    return (
        <div
            className={clsx(
                'w-16 h-20 relative flex flex-col items-center justify-between p-2 bg-white border-2 rounded-lg select-none transition-all',
                isDragging ? 'shadow-2xl ring-4 ring-indigo-400 z-50 cursor-grabbing scale-110' : 'cursor-grab hover:border-indigo-300 shadow-sm',
                `border-${display.color}-200 bg-${display.color}-50/10`
            )}
            title={`${chem.name} (${chem.type})`}
        >
            <div className="text-[8px] font-bold text-gray-400 self-start leading-none opacity-50">
                {chem.formula}
            </div>
            <HazardIcon hazardType={chem.type} size={16} />
            <div className="w-full text-center text-[9px] font-bold text-gray-700 leading-tight break-words">
                {label}
            </div>
        </div>
    );
};

const DraggableBottle = ({ chem }) => {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: chem.id });
    const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={clsx('touch-none', isDragging && 'opacity-60')}
            {...attributes}
            {...listeners}
        >
            <Bottle chem={chem} isDragging={isDragging} />
        </div>
    );
};

export const StorageGame = () => {
    const { t } = useTranslation();
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

    const [scenarioIndex, setScenarioIndex] = useState(0);
    const [mode, setMode] = useState('practice');
    const [placements, setPlacements] = useState(buildInitialPlacements);
    const [activeId, setActiveId] = useState(null);
    const [activeCabinetId, setActiveCabinetId] = useState(CABINETS[0].id);
    const [rulesLearned, setRulesLearned] = useState(new Set());
    const [completedScenarios, setCompletedScenarios] = useState(new Set());
    const [showRulesPanel, setShowRulesPanel] = useState(false);

    const scenario = SCENARIOS[scenarioIndex] || SCENARIOS[0];
    const activeChemicalIds = useMemo(() => new Set(scenario.chemicalIds), [scenario]);
    const activeChemicals = useMemo(() => {
        return CHEMICALS.filter((chem) => activeChemicalIds.has(chem.id));
    }, [activeChemicalIds]);

    const showHints = mode === 'practice';

    useEffect(() => {
        setPlacements(buildInitialPlacements());
        setActiveId(null);
        setActiveCabinetId(CABINETS[0].id);
    }, [scenarioIndex]);

    const activeCabinet = useMemo(() => {
        return CABINETS.find((cabinet) => cabinet.id === activeCabinetId) || CABINETS[0];
    }, [activeCabinetId]);

    const getShelfLabel = (idx) => {
        const shelf = SHELVES.find((item) => item.id === idx);
        const defaults = {
            top: 'Top Shelf',
            middle: 'Middle Shelf',
            bottom: 'Bottom Shelf'
        };

        if (!shelf) return `Shelf ${idx + 1}`;
        return t(`storage_game.shelf.${shelf.key}`, { defaultValue: defaults[shelf.key] });
    };

    const getAdjacencyLabel = (distance) => {
        if (distance === 0) {
            return t('storage_game.relation.same_shelf', { defaultValue: 'same shelf' });
        }

        return t('storage_game.relation.adjacent_shelf', { defaultValue: 'adjacent shelf' });
    };

    const getVerticalRelationLabel = (relation) => {
        const defaults = {
            same_shelf: 'same shelf',
            above: 'above',
            below: 'below'
        };

        if (relation === 'above') {
            return t('storage_game.relation.above', { defaultValue: defaults.above });
        }

        if (relation === 'below') {
            return t('storage_game.relation.below', { defaultValue: defaults.below });
        }

        return t('storage_game.relation.same_shelf', { defaultValue: defaults.same_shelf });
    };

    const itemsByCabinet = useMemo(() => {
        const map = {};
        CABINETS.forEach((cabinet) => {
            map[cabinet.id] = [];
        });

        activeChemicals.forEach((chem) => {
            const placement = placements[chem.id];
            if (placement) {
                map[placement.cabId].push(chem);
            }
        });

        return map;
    }, [activeChemicals, placements]);

    const cabinetConflicts = useMemo(() => {
        const conflictsByCabinet = {};

        CABINETS.forEach((cabinet) => {
            const items = itemsByCabinet[cabinet.id] || [];
            const conflicts = [];
            const seen = new Set();

            for (let i = 0; i < items.length; i += 1) {
                for (let j = i + 1; j < items.length; j += 1) {
                    const itemA = items[i];
                    const itemB = items[j];
                    const placementA = placements[itemA.id];
                    const placementB = placements[itemB.id];

                    if (!placementA || !placementB) continue;

                    const pairConflicts = buildPairConflicts({
                        itemA,
                        itemB,
                        shelfIdxA: placementA.shelfIdx,
                        shelfIdxB: placementB.shelfIdx
                    });

                    pairConflicts.forEach((conflict) => {
                        const key = `${itemA.id}:${itemB.id}:${conflict.hazardA}:${conflict.hazardB}:${conflict.shelfA}:${conflict.shelfB}`;
                        if (seen.has(key)) return;
                        seen.add(key);
                        conflicts.push(conflict);
                    });
                }
            }

            if (conflicts.length > 0) {
                conflictsByCabinet[cabinet.id] = conflicts;
            }
        });

        return conflictsByCabinet;
    }, [itemsByCabinet, placements]);

    const totalConflicts = useMemo(() => {
        return Object.values(cabinetConflicts).reduce((sum, conflicts) => sum + conflicts.length, 0);
    }, [cabinetConflicts]);

    const itemsPlaced = useMemo(() => {
        return activeChemicals.filter((chem) => placements[chem.id]).length;
    }, [activeChemicals, placements]);

    const cabinetsInUse = useMemo(() => {
        const ids = new Set();
        activeChemicals.forEach((chem) => {
            const placement = placements[chem.id];
            if (placement) ids.add(placement.cabId);
        });
        return ids.size;
    }, [activeChemicals, placements]);

    const gameComplete = itemsPlaced === activeChemicals.length && totalConflicts === 0;

    const score = useMemo(() => {
        const base = itemsPlaced * POINTS_PER_ITEM;
        const penalty = totalConflicts * CONFLICT_PENALTY;
        const bonus = gameComplete ? COMPLETION_BONUS : 0;
        return Math.max(0, base - penalty + bonus);
    }, [itemsPlaced, totalConflicts, gameComplete]);

    const safetyRating = useMemo(() => {
        if (totalConflicts === 0) return 'A';
        if (totalConflicts <= 2) return 'B';
        if (totalConflicts <= 4) return 'C';
        return 'F';
    }, [totalConflicts]);

    useEffect(() => {
        const conflicts = Object.values(cabinetConflicts).flat();
        if (conflicts.length === 0) return;

        setRulesLearned((prev) => {
            const next = new Set(prev);
            conflicts.forEach((conflict) => {
                next.add(getConflictRuleId(conflict.hazardA, conflict.hazardB));
            });
            return next;
        });
    }, [cabinetConflicts]);

    useEffect(() => {
        if (!gameComplete) return;

        setCompletedScenarios((prev) => {
            if (prev.has(scenario.id)) return prev;
            const next = new Set(prev);
            next.add(scenario.id);
            return next;
        });
    }, [gameComplete, scenario.id]);

    const handleReset = () => {
        setPlacements(buildInitialPlacements());
        setActiveId(null);
        setActiveCabinetId(CABINETS[0].id);
    };

    const getShelfItems = (cabId, shelfIdx, excludeId = null) => {
        return activeChemicals.filter((chem) => {
            const placement = placements[chem.id];
            if (!placement || placement.cabId !== cabId) return false;
            if (excludeId && chem.id === excludeId) return false;
            return placement.shelfIdx === shelfIdx;
        });
    };

    const isShelfFull = (cabId, shelfIdx, excludeId = null) => {
        return getShelfItems(cabId, shelfIdx, excludeId).length >= SHELF_CAPACITY;
    };

    const getAdjacentItems = (cabId, shelfIdx, excludeId = null) => {
        return activeChemicals.filter((chem) => {
            const placement = placements[chem.id];
            if (!placement || placement.cabId !== cabId) return false;
            if (excludeId && chem.id === excludeId) return false;
            return Math.abs(placement.shelfIdx - shelfIdx) <= 1;
        });
    };

    const getShelfCompatibility = (cabId, shelfIdx, chemId) => {
        if (!chemId) return { isValid: true, message: null, conflicts: [] };

        if (isShelfFull(cabId, shelfIdx, chemId)) {
            return {
                isValid: false,
                message: t('storage_game.shelf_full', { defaultValue: 'Shelf is full' }),
                conflicts: []
            };
        }

        const chem = activeChemicals.find((item) => item.id === chemId);
        if (!chem) return { isValid: true, message: null, conflicts: [] };

        const adjacentItems = getAdjacentItems(cabId, shelfIdx, chemId);
        const conflicts = [];

        adjacentItems.forEach((item) => {
            const placement = placements[item.id];
            if (!placement) return;
            conflicts.push(...buildPairConflicts({
                itemA: chem,
                itemB: item,
                shelfIdxA: shelfIdx,
                shelfIdxB: placement.shelfIdx
            }));
        });

        if (conflicts.length === 0) {
            return {
                isValid: true,
                message: t('storage_game.no_conflicts', { defaultValue: 'Safe spacing' }),
                conflicts: []
            };
        }

        const [firstConflict] = conflicts;
        const relationLabel = getAdjacencyLabel(firstConflict.distance);
        return {
            isValid: false,
            message: t('storage_game.conflict_with', {
                name: firstConflict.itemB.name,
                relation: relationLabel,
                defaultValue: `Conflicts with ${firstConflict.itemB.name} (${relationLabel})`
            }),
            conflicts
        };
    };

    const handleDragStart = ({ active }) => {
        setActiveId(active?.id || null);
    };

    const handleDragCancel = () => {
        setActiveId(null);
    };

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);

        if (!over || !active?.id) return;

        if (over.id === 'bench') {
            setPlacements((prev) => ({ ...prev, [active.id]: null }));
            return;
        }

        const data = over.data?.current;
        if (!data || !data.cabId || typeof data.shelfIdx !== 'number') return;

        const { cabId, shelfIdx } = data;
        if (isShelfFull(cabId, shelfIdx, active.id)) return;

        setPlacements((prev) => ({
            ...prev,
            [active.id]: { cabId, shelfIdx }
        }));
    };

    const activeItems = itemsByCabinet[activeCabinet.id] || [];
    const activeConflicts = cabinetConflicts[activeCabinet.id] || [];
    const unplacedItems = activeChemicals.filter((chem) => !placements[chem.id]);
    const activeChem = activeChemicals.find((chem) => chem.id === activeId);

    const ScenarioPanel = () => {
        const title = t(`storage_game.scenarios.${scenario.id}.title`, { defaultValue: 'Scenario' });
        const description = t(`storage_game.scenarios.${scenario.id}.description`, { defaultValue: '' });
        const goal = t(`storage_game.scenarios.${scenario.id}.goal`, { defaultValue: '' });
        const isFinalScenario = scenarioIndex === SCENARIOS.length - 1;
        const canAdvance = gameComplete && !isFinalScenario;
        const trainingComplete = isFinalScenario && gameComplete;

        return (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <div className="text-[11px] uppercase tracking-widest text-slate-400 font-semibold">
                            {t('storage_game.scenario', { defaultValue: 'Scenario' })} {scenarioIndex + 1} / {SCENARIOS.length}
                        </div>
                        <div className="text-lg font-bold text-slate-900">{title}</div>
                        {description && <p className="text-xs text-slate-500 mt-1">{description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setMode('practice')}
                            className={clsx(
                                'px-3 py-1 rounded-full text-xs font-semibold border transition-all',
                                mode === 'practice'
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            )}
                        >
                            {t('storage_game.practice', { defaultValue: 'Practice' })}
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('assessment')}
                            className={clsx(
                                'px-3 py-1 rounded-full text-xs font-semibold border transition-all',
                                mode === 'assessment'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            )}
                        >
                            {t('storage_game.assessment', { defaultValue: 'Assessment' })}
                        </button>
                    </div>
                </div>

                {goal && (
                    <div className="mt-3 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">
                            {t('storage_game.goal', { defaultValue: 'Goal' })}:
                        </span>{' '}
                        {goal}
                    </div>
                )}

                <div className="mt-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-600">
                        {t('storage_game.reference_label', { defaultValue: 'Reference' })}:
                    </span>{' '}
                    {t('storage_game.reference', { defaultValue: 'OSHA Hazard Communication + NFPA storage segregation guidance' })}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        {t('storage_game.focus_rules', { defaultValue: 'Focus rules' })}
                    </span>
                    {scenario.focusRules.length > 0 ? (
                        scenario.focusRules.map((ruleId) => {
                            const learned = rulesLearned.has(ruleId);
                            return (
                                <span
                                    key={ruleId}
                                    className={clsx(
                                        'px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                                        learned
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-slate-50 text-slate-600 border-slate-200'
                                    )}
                                >
                                    {getRuleDescription(ruleId, t)}
                                </span>
                            );
                        })
                    ) : (
                        <span className="text-xs text-slate-500">
                            {t('storage_game.all_rules', { defaultValue: 'All compatibility rules' })}
                        </span>
                    )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        {t('storage_game.progress', { defaultValue: 'Progress' })}
                    </span>
                    {SCENARIOS.map((item, index) => {
                        const isActive = index === scenarioIndex;
                        const isCompleted = completedScenarios.has(item.id);
                        const canSelect = isActive || isCompleted;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => canSelect && setScenarioIndex(index)}
                                className={clsx(
                                    'h-6 w-6 rounded-full text-[10px] font-bold border transition-all',
                                    isActive
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : isCompleted
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                                )}
                                disabled={!canSelect}
                                title={t(`storage_game.scenarios.${item.id}.title`, { defaultValue: `Scenario ${index + 1}` })}
                            >
                                {index + 1}
                            </button>
                        );
                    })}
                </div>

                {mode === 'assessment' && (
                    <div className="mt-2 text-[11px] text-slate-500">
                        {t('storage_game.assessment_hint', { defaultValue: 'Assessment mode hides hints and reasons until the end.' })}
                    </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-3">
                    <div className={clsx(
                        'text-xs font-semibold',
                        gameComplete ? 'text-emerald-600' : 'text-slate-500'
                    )}>
                        {gameComplete
                            ? t('storage_game.scenario_complete', { defaultValue: 'Scenario complete.' })
                            : t('storage_game.scenario_incomplete', { defaultValue: 'Place every chemical safely to advance.' })}
                    </div>
                    <div className="flex items-center gap-2">
                        {canAdvance && (
                            <button
                                type="button"
                                onClick={() => setScenarioIndex((idx) => Math.min(idx + 1, SCENARIOS.length - 1))}
                                className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                            >
                                {t('storage_game.next_scenario', { defaultValue: 'Next scenario' })}
                            </button>
                        )}
                        {trainingComplete && (
                            <span className="text-xs font-semibold text-emerald-600">
                                {t('storage_game.training_complete', { defaultValue: 'Training complete' })}
                            </span>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const RulesLearnedPanel = () => {
        const rulesArray = Array.from(rulesLearned);

        return (
            <div className={clsx(
                'bg-white rounded-lg border-2 border-indigo-200 shadow-sm p-4 transition-all',
                showRulesPanel ? 'opacity-100' : 'opacity-50 hover:opacity-100'
            )}>
                <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => setShowRulesPanel(!showRulesPanel)}
                >
                    <h3 className="font-bold text-sm text-indigo-900 flex items-center gap-2">
                        <Lightbulb size={16} className="text-indigo-600" />
                        {t('storage_game.rules_learned', { defaultValue: 'Rules Learned' })}
                        <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full text-xs">{rulesArray.length}</span>
                    </h3>
                    {showRulesPanel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>

                {showRulesPanel && (
                    <div className="mt-3 space-y-2">
                        {rulesArray.length === 0 ? (
                            <p className="text-xs text-gray-500 italic">
                                {t('storage_game.no_rules_yet', { defaultValue: 'Try different combinations to learn compatibility rules!' })}
                            </p>
                        ) : (
                            rulesArray.map((ruleId) => (
                                <div key={ruleId} className="flex items-start gap-2 text-xs bg-indigo-50 rounded p-2">
                                    <CheckCircle2 size={12} className="text-indigo-600 flex-shrink-0 mt-0.5" />
                                    <span className="text-indigo-900">{getRuleDescription(ruleId, t)}</span>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        );
    };

    const ConflictInspector = () => {
        return (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
                <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <AlertTriangle size={16} className={clsx(totalConflicts > 0 ? 'text-red-500' : 'text-emerald-500')} />
                        {t('storage_game.conflict_inspector', { defaultValue: 'Conflict Inspector' })}
                    </h3>
                    <span className={clsx(
                        'px-2 py-0.5 rounded-full text-xs font-semibold',
                        totalConflicts > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                    )}>
                        {totalConflicts > 0 ? totalConflicts : t('storage_game.clear', { defaultValue: 'Clear' })}
                    </span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                    {t('storage_game.conflict_hint', { defaultValue: 'Open a cabinet to review incompatible neighbors.' })}
                </p>

                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                        <span>{t('storage_game.open_cabinet', { defaultValue: 'Open Cabinet' })}: {activeCabinet.name}</span>
                        <span className="text-[11px] text-slate-500">
                            {t('storage_game.items_count', { count: activeItems.length, defaultValue: `${activeItems.length} items` })}
                        </span>
                    </div>
                    {activeConflicts.length === 0 ? (
                        <p className="text-xs text-slate-500 mt-2">
                            {t('storage_game.conflict_none', { defaultValue: 'No conflicts in this cabinet.' })}
                        </p>
                    ) : (
                        <div className="mt-3 space-y-3">
                            {activeConflicts.map((conflict, index) => {
                                const details = getConflictDetails(conflict, t);
                                const relation = getVerticalRelationLabel(conflict.relation);
                                return (
                                    <div key={`${conflict.itemA.id}-${conflict.itemB.id}-${index}`} className="bg-white border border-red-100 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-red-700">{details.title}</div>
                                        <div className="text-[11px] text-slate-600 mt-1">
                                            {conflict.itemA.name} ({getShelfLabel(conflict.shelfA)}) + {conflict.itemB.name} ({getShelfLabel(conflict.shelfB)})
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                            {t('storage_game.relation_label', { defaultValue: 'Relation' })}: {relation}
                                        </div>
                                        {showHints ? (
                                            <>
                                                <div className="text-[11px] text-red-600 mt-2">{details.reason}</div>
                                                <div className="text-[10px] text-slate-400 mt-1">
                                                    {t('storage_game.reference_label', { defaultValue: 'Reference' })}: {t('storage_game.reference', { defaultValue: 'OSHA Hazard Communication + NFPA storage segregation guidance' })}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="text-[11px] text-slate-500 mt-2">
                                                {t('storage_game.assessment_hidden', { defaultValue: 'Reason hidden in assessment mode.' })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const CabinetDoor = ({ cabinet }) => {
        const items = itemsByCabinet[cabinet.id] || [];
        const profile = getCabinetProfile(items);
        const conflictCount = cabinetConflicts[cabinet.id]?.length || 0;
        const isActive = cabinet.id === activeCabinetId;

        return (
            <button
                type="button"
                onClick={() => setActiveCabinetId(cabinet.id)}
                className={clsx(
                    'group relative w-full rounded-xl border-2 p-3 text-left transition-all shadow-sm',
                    isActive ? 'border-indigo-400 bg-white shadow-lg' : 'border-slate-200 bg-white/70 hover:border-slate-300'
                )}
            >
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span className="uppercase tracking-widest">{cabinet.name}</span>
                    <span className={clsx(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        conflictCount > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                    )}>
                        {items.length}
                    </span>
                </div>

                <div className={clsx(
                    'mt-3 h-20 rounded-lg border-2 transition-all flex items-center justify-center',
                    isActive ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200 bg-slate-100'
                )}>
                    <div className="flex items-center gap-2 text-slate-500">
                        <Archive size={18} />
                        <span className="text-xs font-semibold">
                            {isActive
                                ? t('storage_game.door_open', { defaultValue: 'Open' })
                                : t('storage_game.door_closed', { defaultValue: 'Closed' })}
                        </span>
                    </div>
                </div>

                {profile.hazards.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                        {profile.hazards.slice(0, 3).map((hazard) => {
                            const display = HAZARD_DISPLAY[hazard] || HAZARD_DISPLAY.general;
                            return (
                                <span
                                    key={hazard}
                                    className={clsx(
                                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold',
                                        `bg-${display.color}-100 text-${display.color}-700`
                                    )}
                                >
                                    <HazardIcon hazardType={hazard} size={10} />
                                    {display.label}
                                </span>
                            );
                        })}
                        {profile.hazards.length > 3 && (
                            <span className="text-[9px] font-bold text-slate-500">+{profile.hazards.length - 3}</span>
                        )}
                    </div>
                )}

                {conflictCount > 0 && (
                    <div className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full h-6 w-6 flex items-center justify-center text-xs shadow">
                        {conflictCount}
                    </div>
                )}
            </button>
        );
    };

    const ShelfDropzone = ({ cabId, shelfIdx, items }) => {
        const shelfId = `shelf:${cabId}:${shelfIdx}`;
        const { setNodeRef, isOver } = useDroppable({ id: shelfId, data: { cabId, shelfIdx } });
        const compatibility = activeId ? getShelfCompatibility(cabId, shelfIdx, activeId) : null;

        return (
            <div
                ref={setNodeRef}
                className={clsx(
                    'relative rounded-xl border-2 px-3 py-4 min-h-[88px] transition-all bg-white',
                    isOver && compatibility?.isValid && 'border-emerald-300 bg-emerald-50',
                    isOver && !compatibility?.isValid && 'border-red-300 bg-red-50',
                    !isOver && 'border-slate-200'
                )}
            >
                <div className="absolute -top-2 left-3 text-[10px] uppercase tracking-widest font-bold text-slate-400 bg-white px-2">
                    {getShelfLabel(shelfIdx)}
                </div>
                <div className="flex flex-wrap gap-2 items-end">
                    {items.map((chem) => (
                        <DraggableBottle key={chem.id} chem={chem} />
                    ))}
                </div>
                {showHints && isOver && compatibility?.message && (
                    <div className={clsx(
                        'absolute -bottom-2 left-3 right-3 text-center text-[10px] font-bold px-2 py-1 rounded-full',
                        compatibility.isValid ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    )}>
                        {compatibility.message}
                    </div>
                )}
            </div>
        );
    };

    const BenchDropzone = () => {
        const { setNodeRef, isOver } = useDroppable({ id: 'bench' });

        return (
            <div
                ref={setNodeRef}
                className={clsx(
                    'relative rounded-2xl border-2 border-slate-200 bg-slate-100/80 p-4 transition-all',
                    isOver && 'border-indigo-300 bg-indigo-50'
                )}
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
                        {t('storage_game.bench', { defaultValue: 'Workbench' })}
                    </div>
                    <div className="text-[11px] text-slate-500">
                        {t('storage_game.bench_hint', { defaultValue: 'Drop here to clear a shelf' })}
                    </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-3">
                    {unplacedItems.map((chem) => (
                        <DraggableBottle key={chem.id} chem={chem} />
                    ))}
                </div>

                {unplacedItems.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="text-gray-400 font-bold text-lg opacity-50">
                            {t('storage_game.bench_clear', { defaultValue: 'Bench Clear' })}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 select-none pb-20">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-t-2xl">
                    <div>
                        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                            <Archive className="text-indigo-600" />
                            {t('storage_game.title', { defaultValue: 'Storage Challenge: Storeroom Layout' })}
                        </h2>
                        <p className="text-gray-600 text-sm mt-1">
                            {t('storage_game.subtitle', { defaultValue: 'Separate incompatible chemicals by shelf. Adjacent shelves count as together.' })}
                        </p>
                    </div>
                    <button
                        onClick={handleReset}
                        className="px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 hover:text-indigo-600 font-medium text-sm flex items-center gap-2 transition-colors"
                    >
                        <RotateCcw size={16} /> {t('storage_game.reset', { defaultValue: 'Reset' })}
                    </button>
                </div>

                <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                            {t('storage_game.placed', { defaultValue: 'Placed:' })}
                        </span>
                        <span className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full font-bold">
                            {itemsPlaced} / {activeChemicals.length}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                            {t('storage_game.cabinets_used', { defaultValue: 'Cabinets:' })}
                        </span>
                        <span className="px-3 py-1 rounded-full font-bold bg-slate-100 text-slate-700">
                            {cabinetsInUse} / {CABINETS.length}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                            {t('storage_game.conflicts', { defaultValue: 'Conflicts:' })}
                        </span>
                        <span className={clsx(
                            'px-3 py-1 rounded-full font-bold',
                            totalConflicts === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        )}>
                            {totalConflicts}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                            {t('storage_game.score', { defaultValue: 'Score:' })}
                        </span>
                        <span className="bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-bold">
                            {score}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                            {t('storage_game.safety', { defaultValue: 'Safety:' })}
                        </span>
                        <span className={clsx(
                            'px-3 py-1 rounded-full font-bold text-lg',
                            safetyRating === 'A' && 'bg-emerald-100 text-emerald-700',
                            safetyRating === 'B' && 'bg-blue-100 text-blue-700',
                            safetyRating === 'C' && 'bg-amber-100 text-amber-700',
                            safetyRating === 'F' && 'bg-red-100 text-red-700'
                        )}>
                            {safetyRating}
                        </span>
                    </div>
                </div>

                <div className="p-8 bg-slate-50 min-h-[680px] rounded-b-2xl">
                    <AnimatePresence mode="wait">
                        {gameComplete && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="mb-6 bg-gradient-to-r from-emerald-50 to-green-50 border-2 border-emerald-300 rounded-xl p-6 shadow-lg"
                            >
                                <div className="flex items-center gap-4">
                                    <Trophy size={48} className="text-emerald-600" />
                                    <div>
                                        <h3 className="text-xl font-bold text-emerald-900">
                                            {t('storage_game.complete', { defaultValue: 'All chemicals safely stored!' })}
                                        </h3>
                                        <p className="text-emerald-700 text-sm mt-1">
                                            {t('storage_game.final_score', { defaultValue: 'Final Score:' })} <span className="font-bold text-lg">{score}</span> |
                                            Safety Rating: <span className="font-bold text-lg">{safetyRating}</span>
                                        </p>
                                        <p className="text-emerald-600 text-xs mt-2">
                                            {t('storage_game.rules_learned_count', {
                                                count: rulesLearned.size,
                                                defaultValue: `You learned ${rulesLearned.size} compatibility rules!`
                                            })}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <DndContext
                        sensors={sensors}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        onDragCancel={handleDragCancel}
                    >
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                            <div className="xl:col-span-8 order-2 xl:order-1">
                                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-amber-50/40 to-slate-200">
                                    <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-200/60 to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-400/30 to-transparent" />

                                    <div className="relative p-6 space-y-6">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-600">
                                                    {t('storage_game.room_wall', { defaultValue: 'Storeroom Wall' })}
                                                </h3>
                                                <p className="text-xs text-slate-500">
                                                    {t('storage_game.adjacent_rule', { defaultValue: 'Adjacent shelves are treated as together for compatibility.' })}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-white/70 border border-white/60 rounded-full px-3 py-1 shadow-sm">
                                                <Archive size={14} className="text-slate-500" />
                                                {t('storage_game.active_cabinet', { defaultValue: 'Active Cabinet' })}: {activeCabinet.name}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            {CABINETS.map((cabinet) => (
                                                <CabinetDoor key={cabinet.id} cabinet={cabinet} />
                                            ))}
                                        </div>

                                        <p className="text-xs text-slate-500">
                                            {t('storage_game.open_cabinet_hint', { defaultValue: 'Select a cabinet door to view shelves.' })}
                                        </p>

                                        <div className="rounded-2xl border border-slate-200 bg-white/90 shadow-sm p-5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                                    <Archive size={16} className="text-slate-500" />
                                                    {t('storage_game.open_cabinet', { defaultValue: 'Open Cabinet' })}: {activeCabinet.name}
                                                </div>
                                                <div className="text-xs text-slate-500">
                                                    {t('storage_game.items_count', { count: activeItems.length, defaultValue: `${activeItems.length} items` })}
                                                </div>
                                            </div>

                                            {activeConflicts.length > 0 && (
                                                <div className="mt-2 text-xs text-red-600 flex items-center gap-2">
                                                    <AlertTriangle size={14} />
                                                    {t('storage_game.conflicts_detected', {
                                                        count: activeConflicts.length,
                                                        defaultValue: `${activeConflicts.length} conflicts detected`
                                                    })}
                                                </div>
                                            )}

                                            <div className="mt-5 grid gap-4">
                                                {SHELVES.map((shelf) => (
                                                    <ShelfDropzone
                                                        key={`${activeCabinet.id}-${shelf.id}`}
                                                        cabId={activeCabinet.id}
                                                        shelfIdx={shelf.id}
                                                        items={getShelfItems(activeCabinet.id, shelf.id)}
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        <BenchDropzone />
                                    </div>
                                </div>
                            </div>

                            <div className="xl:col-span-4 order-1 xl:order-2">
                                <div className="xl:sticky xl:top-6 xl:max-h-[calc(100vh-8rem)] xl:overflow-auto space-y-4">
                                    <ScenarioPanel />
                                    <ConflictInspector />
                                    <RulesLearnedPanel />
                                </div>
                            </div>
                        </div>

                        <DragOverlay adjustScale={false} className="pointer-events-none">
                            {activeChem ? <Bottle chem={activeChem} isDragging /> : null}
                        </DragOverlay>
                    </DndContext>
                </div>
            </div>
        </div>
    );
};
