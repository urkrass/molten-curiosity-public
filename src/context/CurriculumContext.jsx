import React, { createContext, useContext, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, parseISO, startOfDay } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useInventory } from './InventoryContext';
import { lotsRepo } from '../lib/repositories/lotsRepo';
import { useAuth } from './AuthContext';

const CurriculumContext = createContext();

export const useCurriculum = () => useContext(CurriculumContext);

const normalizeModule = (module) => ({
    ...module,
    gradeLevel: module.gradeLevel || module.grade_level || 'All'
});

const normalizeRequirement = (req) => ({
    ...req,
    itemId: req.item_id || req.itemId || null,
    itemName: req.item_name || req.itemName || null,
    type: req.requirement_type || req.type || 'fixed',
    groupSize: req.group_size || req.groupSize || 3,
    hazardNotes: req.hazard_notes || req.hazardNotes || null,
    prepNotes: req.prep_notes || req.prepNotes || null,
    isConsumable: typeof req.is_consumable === 'boolean'
        ? req.is_consumable
        : (typeof req.isConsumable === 'boolean' ? req.isConsumable : true)
});

const normalizeExperiment = (exp) => ({
    ...exp,
    moduleId: exp.module_id || exp.moduleId,
    requirements: Array.isArray(exp.requirements)
        ? exp.requirements.map(normalizeRequirement)
        : []
});

const normalizePlan = (plan) => {
    const rawClassSize = Number(plan.class_size ?? plan.classSize ?? 30);
    const classSize = Number.isFinite(rawClassSize) && rawClassSize > 0 ? rawClassSize : 30;
    return {
        ...plan,
        moduleId: plan.module_id || plan.moduleId,
        plannedFor: plan.planned_for || plan.plannedFor || null,
        classSize,
        teacherUserId: plan.teacher_user_id || plan.teacherUserId || null,
        readinessState: plan.readiness_state || 'pending',
        checks: {
            fumeHood: Boolean(plan.check_fume_hood),
            extinguisher: Boolean(plan.check_extinguisher),
            firstAid: Boolean(plan.check_first_aid),
            reagentsLocked: Boolean(plan.check_reagents_locked),
            studentsBriefed: Boolean(plan.check_students_briefed),
            briefingNotes: plan.briefing_notes || '',
            completedAt: plan.checklists_completed_at || null,
            completedBy: plan.checklists_completed_by || null
        }
    };
};

const calculateRequiredQty = (req, classSize) => {
    if (req.type === 'fixed') return req.quantity || 0;
    if (req.type === 'per-student') return (req.quantity || 0) * classSize;
    if (req.type === 'per-group') {
        const groups = Math.ceil(classSize / (req.groupSize || 3));
        return (req.quantity || 0) * groups;
    }
    return req.quantity || 0;
};

const getDateValue = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value;
    const parsed = parseISO(String(value));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const sumLots = (lots) => lots.reduce((total, lot) => total + (Number(lot.quantity) || 0), 0);

export const CurriculumProvider = ({ children }) => {
    const queryClient = useQueryClient();
    const { items, locations } = useInventory();
    const { user, hasAnyRole } = useAuth();
    const canReadCurriculum = Boolean(user?.id) && hasAnyRole(['master_admin', 'admin', 'lab_tech', 'director', 'teacher']);

    const { data: modulesData = [] } = useQuery({
        queryKey: ['curriculum_modules'],
        queryFn: async () => {
            const { data, error } = await supabase.from('modules').select('*');
            if (error) throw error;
            return data;
        },
        staleTime: Infinity,
        enabled: canReadCurriculum
    });

    const { data: experimentsData = [] } = useQuery({
        queryKey: ['curriculum_experiments'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('experiments')
                .select('*');
            if (error) throw error;
            return data;
        },
        staleTime: Infinity,
        enabled: canReadCurriculum
    });

    const { data: requirementsData = [] } = useQuery({
        queryKey: ['curriculum_requirements'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('experiment_requirements')
                .select('*');
            if (error) throw error;
            return data;
        },
        staleTime: Infinity,
        enabled: canReadCurriculum
    });

    const { data: plansData = [] } = useQuery({
        queryKey: ['module_plans'],
        queryFn: async () => {
            const { data, error } = await supabase.from('module_plans').select('*');
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 5,
        enabled: canReadCurriculum
    });

    const modules = useMemo(() => modulesData.map(normalizeModule), [modulesData]);
    const requirementsByExperiment = useMemo(() => {
        const map = new Map();
        requirementsData.forEach((req) => {
            const key = String(req.experiment_id || req.experimentId || '');
            if (!key) return;
            if (!map.has(key)) {
                map.set(key, []);
            }
            map.get(key).push(req);
        });
        return map;
    }, [requirementsData]);

    const experiments = useMemo(() => {
        return experimentsData.map((exp) => {
            const key = String(exp.id || exp.experiment_id || '');
            const requirements = requirementsByExperiment.get(key) || [];
            return normalizeExperiment({
                ...exp,
                requirements
            });
        });
    }, [experimentsData, requirementsByExperiment]);
    const modulePlans = useMemo(() => plansData.map(normalizePlan), [plansData]);

    const [defaultClassSize, setDefaultClassSize] = useState(30);

    const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
    const itemsByName = useMemo(() => new Map(items.map((item) => [item.name?.toLowerCase(), item])), [items]);
    const locationsById = useMemo(() => new Map(locations.map((loc) => [loc.id, loc])), [locations]);

    const requiredItemIds = useMemo(() => {
        const ids = new Set();
        experiments.forEach((exp) => {
            exp.requirements.forEach((req) => {
                if (req.itemId && itemsById.has(req.itemId)) {
                    ids.add(req.itemId);
                    return;
                }
                const rawName = req.itemName || (typeof req.itemId === 'string' ? req.itemId : null);
                if (rawName) {
                    const match = itemsByName.get(rawName.toLowerCase());
                    if (match) ids.add(match.id);
                }
            });
        });
        return Array.from(ids);
    }, [experiments, itemsById, itemsByName]);

    const { data: curriculumLots = [] } = useQuery({
        queryKey: ['curriculum_lots', requiredItemIds],
        queryFn: () => lotsRepo.getActiveByItemIds(requiredItemIds),
        enabled: canReadCurriculum && requiredItemIds.length > 0,
        staleTime: 1000 * 60
    });

    const lotsByItemId = useMemo(() => {
        const map = new Map();
        curriculumLots.forEach((lot) => {
            if (!map.has(lot.item_id)) {
                map.set(lot.item_id, []);
            }
            map.get(lot.item_id).push(lot);
        });
        return map;
    }, [curriculumLots]);

    const getModuleExperiments = (moduleId) => experiments.filter(exp => exp.moduleId === moduleId);

    const getModulePlan = (moduleId) => modulePlans.find(plan => plan.moduleId === moduleId) || null;

    const saveModulePlan = async ({ moduleId, plannedFor, classSize, notes }) => {
        const payload = {
            module_id: moduleId,
            planned_for: plannedFor || null,
            class_size: classSize || defaultClassSize,
            notes: notes || null,
            teacher_user_id: user?.id || null,
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabase
            .from('module_plans')
            .upsert([payload], { onConflict: 'module_id' })
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['module_plans'] });
        return normalizePlan(data);
    };

    const submitSessionChecklist = async (moduleId, checklist) => {
        const payload = {
            check_fume_hood: checklist.fumeHood,
            check_extinguisher: checklist.extinguisher,
            check_first_aid: checklist.firstAid,
            check_reagents_locked: checklist.reagentsLocked,
            check_students_briefed: checklist.studentsBriefed,
            briefing_notes: checklist.briefingNotes || null,
            checklists_completed_at: new Date().toISOString(),
            checklists_completed_by: user?.id || null,
            readiness_state: 'ready',
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabase
            .from('module_plans')
            .update(payload)
            .eq('module_id', moduleId)
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['module_plans'] });
        return normalizePlan(data);
    };

    const startSession = async (moduleId) => {
        const { data, error } = await supabase
            .from('module_plans')
            .update({ readiness_state: 'active', updated_at: new Date().toISOString() })
            .eq('module_id', moduleId)
            .select()
            .single();
        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['module_plans'] });
        return normalizePlan(data);
    };

    const completeSession = async (moduleId) => {
        const { data, error } = await supabase
            .from('module_plans')
            .update({ readiness_state: 'completed', updated_at: new Date().toISOString() })
            .eq('module_id', moduleId)
            .select()
            .single();
        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['module_plans'] });
        return normalizePlan(data);
    };

    const createModule = async (moduleData) => {
        // payload: { name, description, grade_level }
        const { data, error } = await supabase
            .from('modules')
            .insert([moduleData])
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_modules'] });
        return normalizeModule(data);
    };

    const createExperiment = async (experimentData) => {
        // payload: { module_id, name, protocol, media, safety }
        const { data, error } = await supabase
            .from('experiments')
            .insert([experimentData])
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_experiments'] });
        return normalizeExperiment(data);
    };

    const addRequirement = async (requirementData) => {
        // payload: { experiment_id, item_id, item_name, requirement_type, quantity, unit, group_size, is_consumable }
        const { data, error } = await supabase
            .from('experiment_requirements')
            .insert([requirementData])
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_requirements'] });
        return normalizeRequirement(data);
    };

    const updateExperiment = async (id, experimentData) => {
        const { data, error } = await supabase
            .from('experiments')
            .update(experimentData)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_experiments'] });
        return normalizeExperiment(data);
    };

    const updateRequirement = async (id, updates) => {
        const { data, error } = await supabase
            .from('experiment_requirements')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_requirements'] });
        return normalizeRequirement(data);
    };

    const deleteRequirement = async (id) => {
        const { error } = await supabase
            .from('experiment_requirements')
            .delete()
            .eq('id', id);

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['curriculum_requirements'] });
    };

    const resolveRequirementItem = (req) => {
        if (req.itemId && itemsById.has(req.itemId)) {
            return { item: itemsById.get(req.itemId), itemId: req.itemId };
        }

        const rawName = req.itemName || (typeof req.itemId === 'string' ? req.itemId : null);
        if (rawName) {
            const match = itemsByName.get(rawName.toLowerCase());
            if (match) {
                return { item: match, itemId: match.id };
            }
        }

        return { item: null, itemId: req.itemId || null };
    };

    const buildPrepList = (requirements) => {
        const aggregated = new Map();

        requirements.forEach((req) => {
            const key = req.resolvedItemId || req.itemName || req.itemId;
            if (!key) return;

            if (!aggregated.has(key)) {
                aggregated.set(key, {
                    itemId: req.resolvedItemId || null,
                    itemName: req.resolvedItemName || req.itemName || 'Unknown',
                    requiredQty: 0,
                    unit: req.unit || '',
                    preferredLocationId: req.item?.preferredStorage || null,
                    eligibleLots: [],
                    eligibleLotsMap: new Map(),
                    isConsumable: req.isConsumable
                });
            }

            const entry = aggregated.get(key);
            entry.requiredQty += req.requiredQty || 0;
            (req.eligibleLots || []).forEach((lot) => {
                if (!entry.eligibleLotsMap.has(lot.id)) {
                    entry.eligibleLotsMap.set(lot.id, lot);
                }
            });
            entry.isConsumable = entry.isConsumable || req.isConsumable;
        });

        const prep = { order: [], move: [], aliquot: [] };

        aggregated.forEach((entry) => {
            entry.eligibleLots = Array.from(entry.eligibleLotsMap.values());
            entry.availableQty = sumLots(entry.eligibleLots);
            entry.shortage = Math.max(0, entry.requiredQty - entry.availableQty);
            delete entry.eligibleLotsMap;

            if (entry.shortage > 0) {
                prep.order.push(entry);
                return;
            }

            if (entry.preferredLocationId) {
                const inPreferred = entry.eligibleLots.some(
                    (lot) => lot.location_id === entry.preferredLocationId
                );
                if (!inPreferred && entry.eligibleLots.length > 0) {
                    prep.move.push({
                        ...entry,
                        fromLocations: Array.from(new Set(entry.eligibleLots.map((lot) => lot.locationName || 'Unknown'))),
                        toLocation: locationsById.get(entry.preferredLocationId)?.name || 'Unknown'
                    });
                }
            }

            if (entry.isConsumable && entry.eligibleLots.length === 1) {
                const [lot] = entry.eligibleLots;
                if (lot && Number(lot.quantity) >= entry.requiredQty * 2) {
                    prep.aliquot.push({
                        ...entry,
                        lotId: lot.id,
                        lotLocation: lot.locationName || 'Unknown'
                    });
                }
            }
        });

        return prep;
    };

    const calculateReadiness = (moduleId, options = {}) => {
        const plan = getModulePlan(moduleId);
        const opts = typeof options === 'number' ? { classSize: options } : options;
        const classSizeValue = Number(opts.classSize);
        const classSize = Number.isFinite(classSizeValue) && classSizeValue > 0
            ? classSizeValue
            : (plan?.classSize || defaultClassSize);
        const plannedFor = opts.plannedFor ?? plan?.plannedFor ?? null;
        const planDate = startOfDay(getDateValue(plannedFor) || new Date());
        const expiringSoonDate = addDays(planDate, 30);

        const moduleExperiments = getModuleExperiments(moduleId);
        const requirements = [];

        moduleExperiments.forEach((exp) => {
            exp.requirements.forEach((req) => {
                const requiredQty = calculateRequiredQty(req, classSize);
                const { item, itemId } = resolveRequirementItem(req);
                const itemLots = itemId ? (lotsByItemId.get(itemId) || []) : [];
                const requirementUnit = req.unit || item?.unit || null;

                const eligibleLotsAll = itemLots.filter((lot) => {
                    const expiryDate = lot.expiry_at ? startOfDay(parseISO(lot.expiry_at)) : null;
                    return !expiryDate || expiryDate >= planDate;
                });

                const expiredLots = itemLots.filter((lot) => {
                    const expiryDate = lot.expiry_at ? startOfDay(parseISO(lot.expiry_at)) : null;
                    return expiryDate && expiryDate < planDate;
                });

                const eligibleLots = eligibleLotsAll.filter((lot) => {
                    if (!requirementUnit) return true;
                    const lotUnit = lot.unit || item?.unit || requirementUnit;
                    return lotUnit === requirementUnit;
                });

                const availableQty = sumLots(eligibleLots);
                const shortage = Math.max(0, requiredQty - availableQty);
                const coverageRatio = requiredQty > 0 ? Math.min(1, availableQty / requiredQty) : 1;
                const status = shortage === 0
                    ? 'Ready'
                    : availableQty > 0
                        ? 'Partial'
                        : 'Missing';

                const expiringSoonCount = eligibleLots.filter((lot) => {
                    if (!lot.expiry_at) return false;
                    const expiryDate = startOfDay(parseISO(lot.expiry_at));
                    return expiryDate <= expiringSoonDate;
                }).length;

                const nextExpiryAt = eligibleLots
                    .map((lot) => lot.expiry_at)
                    .filter(Boolean)
                    .sort()[0] || null;

                const unitMismatch = requirementUnit
                    ? eligibleLotsAll.length > 0 && eligibleLots.length === 0
                    : false;

                requirements.push({
                    ...req,
                    experimentName: exp.name,
                    requiredQty,
                    availableQty,
                    shortage,
                    coverageRatio,
                    status,
                    unit: requirementUnit || req.unit || item?.unit || '',
                    resolvedItemId: itemId,
                    resolvedItemName: item?.name || req.itemName || req.itemId || 'Unknown',
                    item,
                    eligibleLots,
                    expiredLots,
                    expiringSoonCount,
                    nextExpiryAt,
                    unitMismatch,
                    plannedFor: plannedFor || null
                });
            });
        });

        const readinessScore = requirements.length > 0
            ? Math.min(...requirements.map(r => r.coverageRatio))
            : 1;
        const shortageCount = requirements.filter(r => r.shortage > 0).length;
        const isReady = shortageCount === 0;
        const prepList = buildPrepList(requirements);

        return {
            moduleId,
            readinessScore,
            readinessPercentage: Math.round(readinessScore * 100),
            requirements,
            shortageCount,
            isReady,
            classSize,
            plannedFor,
            prepList
        };
    };

    const value = {
        modules,
        experiments,
        modulePlans,
        defaultClassSize,
        setDefaultClassSize,
        getModuleExperiments,
        getModulePlan,
        saveModulePlan,
        submitSessionChecklist,
        startSession,
        completeSession,
        calculateReadiness,
        createModule,
        createExperiment,
        updateExperiment,
        addRequirement,
        updateRequirement,
        deleteRequirement
    };

    return (
        <CurriculumContext.Provider value={value}>
            {children}
        </CurriculumContext.Provider>
    );
};
