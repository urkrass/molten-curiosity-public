import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { practicalScienceRepo } from '../../lib/repositories/practicalScienceRepo';

export const PRACTICAL_SCIENCE_QUERY_KEYS = {
    moduleCompliance: (moduleId) => ['practical-science', 'module-compliance', moduleId],
    safetyProgram: ['practical-science', 'safety-program'],
};

export const useModuleComplianceQuery = (moduleId, options = {}) => {
    return useQuery({
        queryKey: PRACTICAL_SCIENCE_QUERY_KEYS.moduleCompliance(moduleId),
        queryFn: () => practicalScienceRepo.getModuleCompliance(moduleId),
        enabled: Boolean(moduleId) && (options.enabled ?? true),
        staleTime: 1000 * 30,
    });
};

export const useSafetyProgramQuery = (options = {}) => {
    return useQuery({
        queryKey: PRACTICAL_SCIENCE_QUERY_KEYS.safetyProgram,
        queryFn: practicalScienceRepo.getSafetyProgramSnapshot,
        staleTime: 1000 * 30,
        enabled: options.enabled ?? true,
    });
};

export const usePracticalScienceMutations = (moduleId = null) => {
    const queryClient = useQueryClient();
    const invalidateModule = () => moduleId
        ? queryClient.invalidateQueries({ queryKey: PRACTICAL_SCIENCE_QUERY_KEYS.moduleCompliance(moduleId) })
        : Promise.resolve();
    const invalidateSafety = () => queryClient.invalidateQueries({ queryKey: PRACTICAL_SCIENCE_QUERY_KEYS.safetyProgram });

    const withInvalidation = (mutationFn, invalidate = async () => {}) => useMutation({
        mutationFn,
        onSuccess: async () => {
            await invalidate();
        },
    });

    return {
        ensureSession: withInvalidation(practicalScienceRepo.ensureSessionForModule, async () => {
            await invalidateModule();
        }),
        syncMaterials: withInvalidation(({ sessionId, readiness }) => practicalScienceRepo.syncSessionMaterials(sessionId, readiness), async () => {
            await invalidateModule();
        }),
        saveMaterials: withInvalidation(({ sessionId, materials }) => practicalScienceRepo.saveSessionMaterialAdjustments(sessionId, materials), async () => {
            await invalidateModule();
        }),
        saveBriefing: withInvalidation(({ sessionId, briefing, userId }) => practicalScienceRepo.saveBriefing(sessionId, briefing, userId), async () => {
            await invalidateModule();
        }),
        saveLearningEvidence: withInvalidation(({ sessionId, evidence, userId }) => practicalScienceRepo.saveLearningEvidence(sessionId, evidence, userId), async () => {
            await invalidateModule();
        }),
        saveWasteEvidence: withInvalidation(({ sessionId, wasteEvidence, userId }) => practicalScienceRepo.saveWasteEvidence(sessionId, wasteEvidence, userId), async () => {
            await invalidateModule();
        }),
        saveCloseout: withInvalidation(({ sessionId, closeout, userId }) => practicalScienceRepo.saveCloseout(sessionId, closeout, userId), async () => {
            await invalidateModule();
        }),
        recordReadiness: withInvalidation(({ sessionId, checklist, userId }) => practicalScienceRepo.recordReadinessSignoff(sessionId, checklist, userId), async () => {
            await invalidateModule();
        }),
        startSession: withInvalidation(({ sessionId, payload }) => practicalScienceRepo.startSession(sessionId, payload), async () => {
            await invalidateModule();
        }),
        completeSession: withInvalidation(({ sessionId, payload }) => practicalScienceRepo.completeSession(sessionId, payload), async () => {
            await invalidateModule();
        }),
        saveControlledDocument: withInvalidation(({ document, userId }) => practicalScienceRepo.saveControlledDocument(document, userId), async () => {
            await invalidateModule();
            await invalidateSafety();
        }),
        saveInspection: withInvalidation(({ inspection, userId }) => practicalScienceRepo.saveInspection(inspection, userId), invalidateSafety),
        saveCorrectiveAction: withInvalidation(({ action, userId }) => practicalScienceRepo.saveCorrectiveAction(action, userId), invalidateSafety),
        markEvidencePackGenerated: withInvalidation(practicalScienceRepo.markEvidencePackGenerated, async () => {
            await invalidateModule();
        }),
    };
};
