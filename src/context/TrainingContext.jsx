import React, { createContext, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, isAfter, parseISO } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const TrainingContext = createContext();

export const useTraining = () => {
    const context = useContext(TrainingContext);
    if (!context) {
        throw new Error('useTraining must be used within a TrainingProvider');
    }
    return context;
};

const normalizeModule = (module) => ({
    ...module,
    titleKey: module.title_key || module.titleKey || null,
    summaryKey: module.summary_key || module.summaryKey || null,
    contentKey: module.content_key || module.contentKey || null,
    riskLevel: module.risk_level || module.riskLevel || 'low'
});

const normalizeCompletion = (completion) => ({
    ...completion,
    moduleId: completion.module_id || completion.moduleId,
    userId: completion.user_id || completion.userId,
    completedAt: completion.completed_at || completion.completedAt,
    expiresAt: completion.expires_at || completion.expiresAt,
    verifiedBy: completion.verified_by || completion.verifiedBy
});

const normalizeRequirement = (requirement) => ({
    ...requirement,
    moduleId: requirement.module_id || requirement.moduleId,
    expiresAfterDays: requirement.expires_after_days ?? requirement.expiresAfterDays ?? null
});

const normalizeChecklist = (checklist) => ({
    ...checklist,
    titleKey: checklist.title_key || checklist.titleKey || null,
    role: String(checklist.role || '').toLowerCase()
});

const normalizeItem = (item) => ({
    ...item,
    checklistId: item.checklist_id || item.checklistId,
    itemKey: item.item_key || item.itemKey,
    descriptionKey: item.description_key || item.descriptionKey || null,
    orderIndex: item.order_index ?? item.orderIndex ?? 0
});

const normalizeProgress = (progress) => ({
    ...progress,
    userId: progress.user_id || progress.userId,
    itemId: progress.item_id || progress.itemId,
    completedAt: progress.completed_at || progress.completedAt
});

const normalizeGate = (gate) => ({
    ...gate,
    actionKey: gate.action_key || gate.actionKey,
    labelKey: gate.label_key || gate.labelKey || null,
    requiredModuleSlugs: gate.required_module_slugs || gate.requiredModuleSlugs || [],
    requireAck: Boolean(gate.require_ack ?? gate.requireAck),
    roles: Array.isArray(gate.roles)
        ? gate.roles.map((role) => String(role).toLowerCase())
        : null
});

export const TrainingProvider = ({ children }) => {
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const userRoles = Array.isArray(user?.roles)
        ? user.roles.map((role) => String(role).toLowerCase())
        : (user?.role ? [String(user.role).toLowerCase()] : []);

    const { data: modulesData = [] } = useQuery({
        queryKey: ['training_modules'],
        queryFn: async () => {
            const { data, error } = await supabase.from('training_modules').select('*').eq('active', true);
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 5
    });

    const { data: requirementsData = [] } = useQuery({
        queryKey: ['training_requirements'],
        queryFn: async () => {
            const { data, error } = await supabase.from('training_requirements').select('*');
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 5
    });

    const { data: completionsData = [] } = useQuery({
        queryKey: ['training_completions', user?.id],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('training_completions')
                .select('*')
                .eq('user_id', user?.id || '');
            if (error) throw error;
            return data;
        },
        enabled: Boolean(user?.id),
        staleTime: 1000 * 60
    });

    const { data: checklistsData = [] } = useQuery({
        queryKey: ['onboarding_checklists'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('onboarding_checklists')
                .select('*')
                .eq('active', true);
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 10
    });

    const { data: onboardingItemsData = [] } = useQuery({
        queryKey: ['onboarding_items'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('onboarding_items')
                .select('*');
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 10
    });

    const { data: progressData = [] } = useQuery({
        queryKey: ['onboarding_progress', user?.id],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('onboarding_progress')
                .select('*')
                .eq('user_id', user?.id || '');
            if (error) throw error;
            return data;
        },
        enabled: Boolean(user?.id),
        staleTime: 1000 * 60
    });

    const { data: actionGatesData = [] } = useQuery({
        queryKey: ['action_gates'],
        queryFn: async () => {
            const { data, error } = await supabase.from('action_gates').select('*').eq('active', true);
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 10
    });

    const { data: questionsData = [] } = useQuery({
        queryKey: ['training_questions'],
        queryFn: async () => {
            const { data, error } = await supabase.from('training_questions').select('*');
            if (error) throw error;
            return data;
        },
        staleTime: 1000 * 60 * 60
    });

    const modules = useMemo(() => modulesData.map(normalizeModule), [modulesData]);
    const requirements = useMemo(() => requirementsData.map(normalizeRequirement), [requirementsData]);
    const completions = useMemo(() => completionsData.map(normalizeCompletion), [completionsData]);
    const checklists = useMemo(() => checklistsData.map(normalizeChecklist), [checklistsData]);
    const onboardingItems = useMemo(() => onboardingItemsData.map(normalizeItem), [onboardingItemsData]);
    const progress = useMemo(() => progressData.map(normalizeProgress), [progressData]);
    const actionGates = useMemo(() => actionGatesData.map(normalizeGate), [actionGatesData]);

    const questionsBySlug = useMemo(() => {
        const map = new Map();
        if (Array.isArray(questionsData)) {
            questionsData.forEach((q) => {
                if (!map.has(q.module_slug)) {
                    map.set(q.module_slug, []);
                }
                map.get(q.module_slug).push(q);
            });
        }
        return map;
    }, [questionsData]);

    const modulesBySlug = useMemo(() => {
        const map = new Map();
        if (Array.isArray(modules)) {
            modules.forEach((module) => {
                map.set(module.slug, module);
            });
        }
        return map;
    }, [modules]);

    const requirementsByRole = useMemo(() => {
        const map = new Map();
        requirements.forEach((req) => {
            if (!map.has(req.role)) {
                map.set(req.role, []);
            }
            map.get(req.role).push(req);
        });
        return map;
    }, [requirements]);

    const completionsByModuleId = useMemo(() => {
        const map = new Map();
        completions.forEach((completion) => {
            map.set(completion.moduleId, completion);
        });
        return map;
    }, [completions]);

    const actionGatesByKey = useMemo(() => {
        const map = new Map();
        actionGates.forEach((gate) => {
            map.set(gate.actionKey, gate);
        });
        return map;
    }, [actionGates]);

    const isCompletionValid = (completion) => {
        if (!completion) return false;
        if (!completion.expiresAt) return true;
        const expiryDate = parseISO(completion.expiresAt);
        return !isAfter(new Date(), expiryDate);
    };

    const getRequirementsForRoles = (moduleId, roles = []) => {
        return roles.flatMap((role) => {
            const roleRequirements = requirementsByRole.get(role) || [];
            return roleRequirements.filter((req) => req.moduleId === moduleId);
        });
    };

    const getModuleStatus = (module) => {
        const applicableRequirements = getRequirementsForRoles(module.id, userRoles);
        const completion = completionsByModuleId.get(module.id) || null;
        const completed = isCompletionValid(completion);
        const expired = completion && completion.expiresAt ? !isCompletionValid(completion) : false;
        const expiryCandidates = applicableRequirements
            .map((req) => req.expiresAfterDays)
            .filter((days) => Number.isFinite(days) && days > 0);

        return {
            module,
            requirement: applicableRequirements[0] || null,
            requirements: applicableRequirements,
            completed,
            expired,
            completedAt: completion?.completedAt || null,
            expiresAt: completion?.expiresAt || null,
            required: applicableRequirements.some((req) => req.required),
            expiresAfterDays: expiryCandidates.length > 0 ? Math.min(...expiryCandidates) : null
        };
    };

    const completeTrainingModule = async (moduleId) => {
        if (!user?.id) throw new Error('User not authenticated');
        const module = modules.find((m) => m.id === moduleId);
        if (!module) throw new Error('Training module not found');

        const requirementsForModule = getRequirementsForRoles(moduleId, userRoles);
        const expiryCandidates = requirementsForModule
            .map((req) => req.expiresAfterDays)
            .filter((days) => Number.isFinite(days) && days > 0);
        const days = expiryCandidates.length > 0 ? Math.min(...expiryCandidates) : 365;
        const expiresAt = days ? addDays(new Date(), days).toISOString() : null;

        const payload = {
            user_id: user.id,
            module_id: moduleId,
            completed_at: new Date().toISOString(),
            expires_at: expiresAt
        };

        const { error } = await supabase
            .from('training_completions')
            .upsert([payload], { onConflict: 'user_id,module_id' });

        if (error) throw error;
        await queryClient.invalidateQueries({ queryKey: ['training_completions', user.id] });
    };

    const getGateStatus = (actionKey) => {
        const gate = actionGatesByKey.get(actionKey);
        if (!gate || !gate.active) {
            return { allowed: true, missingModules: [], gate: null };
        }

        if (gate.roles && userRoles.length > 0 && !gate.roles.some((role) => userRoles.includes(role))) {
            return { allowed: true, missingModules: [], gate };
        }

        const requiredModules = gate.requiredModuleSlugs
            .map((slug) => modulesBySlug.get(slug) || { id: null, slug });

        const missingModules = requiredModules.filter((module) => {
            if (!module.id) return true;
            const completion = completionsByModuleId.get(module.id);
            return !isCompletionValid(completion);
        });

        return {
            allowed: missingModules.length === 0,
            missingModules,
            gate
        };
    };

    const ensureActionAllowed = async (actionKey, { acknowledged = false } = {}) => {
        const { allowed, missingModules, gate } = getGateStatus(actionKey);

        if (allowed) {
            return { allowed: true, missingModules: [], gate };
        }

        const requiresAck = gate?.requireAck;
        if (requiresAck && acknowledged) {
            return { allowed: true, missingModules, gate, acknowledged: true };
        }

        const moduleLabels = missingModules.map((module) => module.slug).join(', ');
        const error = new Error(moduleLabels ? `Training required: ${moduleLabels}` : 'Training required');
        error.code = 'TRAINING_REQUIRED';
        error.missingModules = missingModules;
        error.actionKey = actionKey;
        error.requireAck = Boolean(requiresAck);
        throw error;
    };

    const getChecklistForRole = (role) => {
        const normalizedRole = String(role || '').toLowerCase();
        const checklist = checklists.find((item) => item.role === normalizedRole) || null;
        if (!checklist) return { checklist: null, items: [] };
        const items = onboardingItems
            .filter((item) => item.checklistId === checklist.id)
            .sort((a, b) => a.orderIndex - b.orderIndex)
            .map((item) => ({
                ...item,
                completed: progress.some((p) => p.itemId === item.id)
            }));
        return { checklist, items };
    };

    const getChecklistsForAssignedRoles = () => {
        return userRoles
            .map((role) => ({
                role,
                ...getChecklistForRole(role)
            }))
            .filter((entry) => entry.checklist);
    };

    const toggleOnboardingItem = async (itemId, completed) => {
        if (!user?.id) throw new Error('User not authenticated');

        if (completed) {
            const { error } = await supabase
                .from('onboarding_progress')
                .upsert([{ user_id: user.id, item_id: itemId }], { onConflict: 'user_id,item_id' });
            if (error) throw error;
        } else {
            const { error } = await supabase
                .from('onboarding_progress')
                .delete()
                .eq('user_id', user.id)
                .eq('item_id', itemId);
            if (error) throw error;
        }

        await queryClient.invalidateQueries({ queryKey: ['onboarding_progress', user.id] });
    };

    const getOnboardingStatus = () => {
        if (userRoles.length === 0) return { totalRequired: 0, completedRequired: 0, progressPercent: 0 };
        const allItems = getChecklistsForAssignedRoles().flatMap((entry) => entry.items);
        const requiredItems = allItems.filter((item) => item.required);
        const completedRequired = requiredItems.filter((item) => item.completed).length;
        const totalRequired = requiredItems.length;
        const progressPercent = totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 100;
        return { totalRequired, completedRequired, progressPercent };
    };

    const getQuestionsForModule = (moduleSlug) => {
        return questionsBySlug.get(moduleSlug) || [];
    };

    const value = {
        modules,
        requirements,
        completions,
        actionGates,
        getModuleStatus,
        completeTrainingModule,
        getGateStatus,
        ensureActionAllowed,
        getChecklistForRole,
        getChecklistsForAssignedRoles,
        toggleOnboardingItem,
        getOnboardingStatus,
        getQuestionsForModule
    };

    return (
        <TrainingContext.Provider value={value}>
            {children}
        </TrainingContext.Provider>
    );
};
