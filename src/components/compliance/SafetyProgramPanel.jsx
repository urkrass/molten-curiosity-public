import React, { useMemo, useState } from 'react';
import { ClipboardCheck, FileStack, ShieldPlus, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useSafetyProgramQuery, usePracticalScienceMutations } from '../../hooks/queries/usePracticalScience';

const StatCard = ({ label, value }) => (
    <div className="rounded-xl border border-gray-100 bg-white px-4 py-3">
        <div className="text-xs uppercase tracking-wide text-gray-400">{label}</div>
        <div className="mt-1 text-xl font-semibold text-gray-900">{value}</div>
    </div>
);

export const SafetyProgramPanel = () => {
    const { user, hasAnyRole } = useAuth();
    const { success, error } = useToast();
    const { data, isLoading } = useSafetyProgramQuery();
    const mutations = usePracticalScienceMutations();

    const [inspectionDraft, setInspectionDraft] = useState({ title: '', inspectionType: 'routine', scheduledFor: '', notes: '' });
    const [actionDraft, setActionDraft] = useState({ title: '', description: '', dueAt: '' });
    const canEditProgram = hasAnyRole(['master_admin', 'admin', 'lab_tech', 'teacher']);

    const metrics = useMemo(() => ({
        approvedDocuments: (data?.documents || []).filter((document) => document.status === 'approved').length,
        overdueDocuments: (data?.documents || []).filter((document) => document.reviewDueAt && new Date(document.reviewDueAt) < new Date()).length,
        activeChp: (data?.chemicalHygienePlans || []).filter((plan) => plan.status === 'active').length,
        openInspections: (data?.inspections || []).filter((inspection) => inspection.status === 'open').length,
        openCorrectiveActions: (data?.correctiveActions || []).filter((action) => action.status !== 'closed').length,
    }), [data]);

    const saveInspection = async () => {
        try {
            await mutations.saveInspection.mutateAsync({
                inspection: {
                    ...inspectionDraft,
                    inspectionCode: `INSP-${Date.now().toString().slice(-6)}`,
                },
                userId: user?.id || null,
            });
            setInspectionDraft({ title: '', inspectionType: 'routine', scheduledFor: '', notes: '' });
            success('Inspection scheduled.');
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to schedule the inspection.');
        }
    };

    const saveCorrectiveAction = async () => {
        try {
            await mutations.saveCorrectiveAction.mutateAsync({
                action: {
                    ...actionDraft,
                    sourceType: 'manual',
                },
                userId: user?.id || null,
            });
            setActionDraft({ title: '', description: '', dueAt: '' });
            success('Corrective action created.');
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to create the corrective action.');
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                <StatCard label="Approved documents" value={metrics.approvedDocuments} />
                <StatCard label="Overdue reviews" value={metrics.overdueDocuments} />
                <StatCard label="Active CHP records" value={metrics.activeChp} />
                <StatCard label="Open inspections" value={metrics.openInspections} />
                <StatCard label="Open CAPA" value={metrics.openCorrectiveActions} />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <FileStack size={16} className="text-indigo-600" />
                        Controlled documents and CHP
                    </div>
                    {isLoading ? (
                        <div className="text-sm text-gray-400">Loading safety-program controls…</div>
                    ) : (
                        <div className="space-y-3">
                            {(data?.documents || []).slice(0, 5).map((document) => (
                                <div key={document.id} className="rounded-xl bg-gray-50 px-3 py-3">
                                    <div className="font-medium text-gray-900">{document.title}</div>
                                    <div className="text-xs text-gray-500 mt-1">
                                        {document.documentType} · v{document.version} · {document.status}
                                    </div>
                                </div>
                            ))}
                            {(data?.documents || []).length === 0 && (
                                <div className="text-sm text-gray-500">No controlled documents recorded yet.</div>
                            )}
                            {(data?.chemicalHygienePlans || []).slice(0, 3).map((plan) => (
                                <div key={plan.id} className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-3">
                                    <div className="font-medium text-emerald-900">{plan.document?.title || 'Chemical Hygiene Plan'}</div>
                                    <div className="text-xs text-emerald-700 mt-1">Review due: {plan.annual_review_due_at || '-'}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <ShieldPlus size={16} className="text-amber-600" />
                        Responsibility assignments
                    </div>
                    <div className="space-y-3">
                        {(data?.assignments || []).slice(0, 6).map((assignment) => (
                            <div key={assignment.id} className="rounded-xl bg-gray-50 px-3 py-3">
                                <div className="font-medium text-gray-900">{assignment.assignmentType.replace(/_/g, ' ')}</div>
                                <div className="text-xs text-gray-500 mt-1">Active: {assignment.active ? 'Yes' : 'No'}</div>
                            </div>
                        ))}
                        {(data?.assignments || []).length === 0 && (
                            <div className="text-sm text-gray-500">No named safety responsibilities have been assigned yet.</div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <ClipboardCheck size={16} className="text-indigo-600" />
                        Schedule inspection
                    </div>
                    <input className="input" placeholder="Inspection title" value={inspectionDraft.title} onChange={(event) => setInspectionDraft((current) => ({ ...current, title: event.target.value }))} />
                    <select className="input" value={inspectionDraft.inspectionType} onChange={(event) => setInspectionDraft((current) => ({ ...current, inspectionType: event.target.value }))}>
                        <option value="routine">Routine inspection</option>
                        <option value="session">Session follow-up</option>
                        <option value="incident_follow_up">Incident follow-up</option>
                        <option value="document_review">Document review</option>
                    </select>
                    <input type="date" className="input" value={inspectionDraft.scheduledFor} onChange={(event) => setInspectionDraft((current) => ({ ...current, scheduledFor: event.target.value }))} />
                    <textarea className="input min-h-[96px]" placeholder="Inspection notes" value={inspectionDraft.notes} onChange={(event) => setInspectionDraft((current) => ({ ...current, notes: event.target.value }))} />
                    <button type="button" className="btn btn-secondary w-full" onClick={saveInspection} disabled={!inspectionDraft.title || !canEditProgram}>
                        Save inspection
                    </button>
                    <div className="space-y-2">
                        {(data?.inspections || []).slice(0, 4).map((inspection) => (
                            <div key={inspection.id} className="rounded-xl bg-gray-50 px-3 py-3">
                                <div className="font-medium text-gray-900">{inspection.title}</div>
                                <div className="text-xs text-gray-500 mt-1">{inspection.inspectionType} · {inspection.status}</div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <Wrench size={16} className="text-rose-600" />
                        Corrective actions
                    </div>
                    <input className="input" placeholder="CAPA title" value={actionDraft.title} onChange={(event) => setActionDraft((current) => ({ ...current, title: event.target.value }))} />
                    <textarea className="input min-h-[96px]" placeholder="What needs correction or prevention?" value={actionDraft.description} onChange={(event) => setActionDraft((current) => ({ ...current, description: event.target.value }))} />
                    <input type="date" className="input" value={actionDraft.dueAt} onChange={(event) => setActionDraft((current) => ({ ...current, dueAt: event.target.value }))} />
                    <button type="button" className="btn btn-secondary w-full" onClick={saveCorrectiveAction} disabled={!actionDraft.title || !canEditProgram}>
                        Save corrective action
                    </button>
                    <div className="space-y-2">
                        {(data?.correctiveActions || []).slice(0, 4).map((action) => (
                            <div key={action.id} className="rounded-xl bg-gray-50 px-3 py-3">
                                <div className="font-medium text-gray-900">{action.title}</div>
                                <div className="text-xs text-gray-500 mt-1">{action.status} · due {action.dueAt || '-'}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
