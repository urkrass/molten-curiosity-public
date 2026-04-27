import React, { useEffect, useMemo, useState } from 'react';
import { BookCheck, ClipboardCheck, Download, FileStack, FlaskConical, ShieldCheck } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import { useModuleComplianceQuery, usePracticalScienceMutations } from '../../hooks/queries/usePracticalScience';
import { downloadPdf } from '../../utils/exporters';

const numberOrZero = (value) => {
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : 0;
};

const buildEvidencePack = ({ module, plan, compliance }) => {
    const session = compliance.session;
    const briefing = compliance.briefing;
    const closeout = compliance.closeout;
    const waste = compliance.wasteEvidence;
    const learning = compliance.learningEvidence;

    return {
        title: `${module.name} Session Evidence Pack`,
        filename: `${module.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-evidence-pack.pdf`,
        meta: [
            `Session code: ${session?.sessionCode || '-'}`,
            `Status: ${session?.status || '-'}`,
            `Planned for: ${session?.plannedFor || plan?.plannedFor || '-'}`,
            `Teacher: ${session?.assignedTeacherName || '-'}`,
            `Room: ${session?.location?.name || '-'}`,
            `Document: ${session?.document ? `${session.document.title} v${session.document.version}` : '-'}`,
            `Briefing: ${briefing?.summary || '-'}`,
            `Learning evidence: ${learning?.summary || '-'}`,
            `Waste route: ${waste?.routeNotes || '-'}`,
            `Closeout: ${closeout?.postSessionReview || '-'}`,
        ],
        columns: [
            { label: 'Material' },
            { label: 'Required' },
            { label: 'Issued' },
            { label: 'Returned' },
            { label: 'Status' },
        ],
        rows: (compliance.materials || []).map((material) => ([
            material.itemName,
            `${material.requiredQty} ${material.unit || ''}`.trim(),
            `${material.issuedQty} ${material.unit || ''}`.trim(),
            `${material.returnedQty} ${material.unit || ''}`.trim(),
            material.status || 'planned',
        ])),
    };
};

export const PracticalScienceSessionPanel = ({
    module,
    plan,
    checklist,
    readiness,
    onStartLegacySession,
    onCompleteLegacySession,
}) => {
    const { user } = useAuth();
    const { locations } = useInventory();
    const { success, error } = useToast();
    const { data: compliance, isLoading } = useModuleComplianceQuery(module?.id, { enabled: Boolean(module?.id) });
    const mutations = usePracticalScienceMutations(module?.id);

    const approvedDocuments = useMemo(
        () => (compliance?.documents || []).filter((document) => document.status === 'approved'),
        [compliance?.documents]
    );

    const [selectedDocumentId, setSelectedDocumentId] = useState('');
    const [selectedLocationId, setSelectedLocationId] = useState('');
    const [briefing, setBriefing] = useState({ attendeeCount: '', summary: '', absentStudents: '' });
    const [learningEvidence, setLearningEvidence] = useState({ title: 'Student learning evidence', summary: '', competencyOutcome: '', artifactUrl: '' });
    const [wasteEvidence, setWasteEvidence] = useState({ manifestId: '', transporter: '', routeNotes: '', containerIds: '' });
    const [closeout, setCloseout] = useState({ materialReconciled: false, wasteClosed: false, incidentsReviewed: false, postSessionReview: '', learningSummary: '', nonconformitySummary: '' });
    const [materialDrafts, setMaterialDrafts] = useState([]);
    const [documentDraft, setDocumentDraft] = useState({ title: '', documentType: 'sop', version: '1.0', status: 'approved', reviewDueAt: '' });

    useEffect(() => {
        const session = compliance?.session;
        setSelectedDocumentId(session?.controlledDocumentId || approvedDocuments[0]?.id || '');
        setSelectedLocationId(session?.locationId || '');
        setBriefing({
            attendeeCount: compliance?.briefing?.attendeeCount || '',
            summary: compliance?.briefing?.summary || '',
            absentStudents: compliance?.briefing?.absentStudents || '',
        });
        setLearningEvidence({
            title: compliance?.learningEvidence?.title || 'Student learning evidence',
            summary: compliance?.learningEvidence?.summary || '',
            competencyOutcome: compliance?.learningEvidence?.competencyOutcome || '',
            artifactUrl: compliance?.learningEvidence?.artifactUrl || '',
        });
        setWasteEvidence({
            manifestId: compliance?.wasteEvidence?.manifestId || '',
            transporter: compliance?.wasteEvidence?.transporter || '',
            routeNotes: compliance?.wasteEvidence?.routeNotes || '',
            containerIds: Array.isArray(compliance?.wasteEvidence?.containerIds)
                ? compliance.wasteEvidence.containerIds.join(', ')
                : '',
        });
        setCloseout({
            materialReconciled: compliance?.closeout?.materialReconciled || false,
            wasteClosed: compliance?.closeout?.wasteClosed || false,
            incidentsReviewed: compliance?.closeout?.incidentsReviewed || false,
            postSessionReview: compliance?.closeout?.postSessionReview || '',
            learningSummary: compliance?.closeout?.learningSummary || '',
            nonconformitySummary: compliance?.closeout?.nonconformitySummary || '',
        });
        setMaterialDrafts((compliance?.materials || []).map((material) => ({
            ...material,
            issuedQty: material.issuedQty,
            returnedQty: material.returnedQty,
            status: material.status,
        })));
    }, [approvedDocuments, compliance]);

    const prepareSessionRecord = async () => {
        try {
            const session = await mutations.ensureSession.mutateAsync({
                moduleId: module.id,
                modulePlan: plan,
                module,
                userId: user?.id || null,
                userName: user?.fullName || user?.displayName || user?.email || 'Teacher',
                locationId: selectedLocationId || null,
                controlledDocumentId: selectedDocumentId || null,
            });
            await mutations.syncMaterials.mutateAsync({ sessionId: session.id, readiness });
            if (checklist && checklist.fumeHood && checklist.extinguisher && checklist.firstAid && checklist.reagentsLocked && checklist.studentsBriefed) {
                await mutations.recordReadiness.mutateAsync({
                    sessionId: session.id,
                    checklist,
                    userId: user?.id || null,
                });
            }
            success('Practical session record prepared.');
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to prepare the practical session record.');
        }
    };

    const saveEvidence = async () => {
        if (!compliance?.session) {
            error('Prepare the session record first.');
            return;
        }

        try {
            await Promise.all([
                mutations.saveBriefing.mutateAsync({
                    sessionId: compliance.session.id,
                    briefing,
                    userId: user?.id || null,
                }),
                mutations.saveLearningEvidence.mutateAsync({
                    sessionId: compliance.session.id,
                    evidence: learningEvidence,
                    userId: user?.id || null,
                }),
                mutations.saveWasteEvidence.mutateAsync({
                    sessionId: compliance.session.id,
                    wasteEvidence: {
                        ...wasteEvidence,
                        containerIds: wasteEvidence.containerIds
                            ? wasteEvidence.containerIds.split(',').map((value) => value.trim()).filter(Boolean)
                            : [],
                    },
                    userId: user?.id || null,
                }),
                mutations.saveCloseout.mutateAsync({
                    sessionId: compliance.session.id,
                    closeout: {
                        ...closeout,
                        closeoutStatus: closeout.materialReconciled && closeout.wasteClosed && closeout.incidentsReviewed ? 'closed' : 'open',
                    },
                    userId: user?.id || null,
                }),
                mutations.saveMaterials.mutateAsync({
                    sessionId: compliance.session.id,
                    materials: materialDrafts.map((material) => ({
                        ...material,
                        issuedQty: numberOrZero(material.issuedQty),
                        returnedQty: numberOrZero(material.returnedQty),
                    })),
                }),
            ]);
            success('Session evidence saved.');
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to save the session evidence.');
        }
    };

    const saveQuickDocument = async () => {
        try {
            const saved = await mutations.saveControlledDocument.mutateAsync({
                document: {
                    ...documentDraft,
                    moduleId: module.id,
                    effectiveAt: new Date().toISOString(),
                    ownerUserId: user?.id || null,
                    ownerName: user?.fullName || user?.displayName || user?.email || 'Document owner',
                    content: `Approved for ${module.name}`,
                },
                userId: user?.id || null,
            });
            setSelectedDocumentId(saved.id);
            setDocumentDraft({ title: '', documentType: 'sop', version: '1.0', status: 'approved', reviewDueAt: '' });
            success('Controlled document saved.');
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to save the controlled document.');
        }
    };

    const handleStart = async () => {
        if (!compliance?.session) {
            error('Prepare the session record first.');
            return;
        }

        try {
            await saveEvidence();
            if (!compliance?.signoff && checklist && checklist.fumeHood && checklist.extinguisher && checklist.firstAid && checklist.reagentsLocked && checklist.studentsBriefed) {
                await mutations.recordReadiness.mutateAsync({
                    sessionId: compliance.session.id,
                    checklist,
                    userId: user?.id || null,
                });
            }
            await mutations.startSession.mutateAsync({
                sessionId: compliance.session.id,
                payload: {
                    controlledDocumentId: selectedDocumentId,
                    locationId: selectedLocationId || null,
                    assignedTeacherUserId: plan?.teacherUserId || user?.id || null,
                    assignedTeacherName: user?.fullName || user?.displayName || user?.email || 'Teacher',
                    emergencyReady: Boolean(plan?.checks?.fumeHood && plan?.checks?.extinguisher && plan?.checks?.firstAid),
                    updatedBy: user?.id || null,
                },
            });
            if (onStartLegacySession) {
                await onStartLegacySession();
            } else {
                success('Practical session started.');
            }
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to start the practical session.');
        }
    };

    const handleComplete = async () => {
        if (!compliance?.session) {
            error('Prepare the session record first.');
            return;
        }

        try {
            await saveEvidence();
            await mutations.completeSession.mutateAsync({
                sessionId: compliance.session.id,
                payload: {
                    ...closeout,
                    updatedBy: user?.id || null,
                },
            });
            if (onCompleteLegacySession) {
                await onCompleteLegacySession();
            } else {
                success('Practical session closed.');
            }
        } catch (err) {
            console.error(err);
            error(err.message || 'Unable to close the practical session.');
        }
    };

    const downloadEvidencePack = async () => {
        if (!compliance?.session) {
            error('Prepare the session record first.');
            return;
        }
        downloadPdf(buildEvidencePack({ module, plan, compliance }));
        await mutations.markEvidencePackGenerated.mutateAsync(compliance.session.id);
    };

    return (
        <div className="card mt-8 p-6 border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50/50">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <FileStack size={18} className="text-indigo-600" />
                        Practical Science Service Record
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                        Auditable session record for readiness, delivery, learning evidence, and closeout.
                    </p>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <button type="button" className="btn btn-secondary" onClick={prepareSessionRecord} disabled={!plan?.plannedFor || mutations.ensureSession.isPending || isLoading}>
                        <ClipboardCheck size={14} /> Prepare Session Record
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={downloadEvidencePack} disabled={!compliance?.session}>
                        <Download size={14} /> Evidence Pack
                    </button>
                </div>
            </div>

            {!plan?.plannedFor ? (
                <div className="mt-4 rounded-xl border border-dashed border-gray-300 bg-white/70 px-4 py-6 text-sm text-gray-500">
                    Schedule the activity first. Once the plan date exists, you can create the auditable session record.
                </div>
            ) : (
                <>
                    <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                                <BookCheck size={16} className="text-indigo-600" />
                                Controlled Procedure
                            </div>
                            <select className="input" value={selectedDocumentId} onChange={(event) => setSelectedDocumentId(event.target.value)}>
                                <option value="">Select approved SOP / controlled document</option>
                                {approvedDocuments.map((document) => (
                                    <option key={document.id} value={document.id}>
                                        {document.title} v{document.version} ({document.documentType})
                                    </option>
                                ))}
                            </select>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <input className="input" placeholder="Quick SOP title" value={documentDraft.title} onChange={(event) => setDocumentDraft((current) => ({ ...current, title: event.target.value }))} />
                                <select className="input" value={documentDraft.documentType} onChange={(event) => setDocumentDraft((current) => ({ ...current, documentType: event.target.value }))}>
                                    <option value="sop">SOP</option>
                                    <option value="risk_assessment">Risk assessment</option>
                                    <option value="work_instruction">Work instruction</option>
                                    <option value="chp">Chemical hygiene plan</option>
                                </select>
                                <input className="input" placeholder="Version" value={documentDraft.version} onChange={(event) => setDocumentDraft((current) => ({ ...current, version: event.target.value }))} />
                                <input type="date" className="input" value={documentDraft.reviewDueAt} onChange={(event) => setDocumentDraft((current) => ({ ...current, reviewDueAt: event.target.value }))} />
                            </div>
                            <button type="button" className="btn btn-secondary w-full" onClick={saveQuickDocument} disabled={!documentDraft.title}>
                                Save Controlled Document
                            </button>
                        </div>

                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                                <ShieldCheck size={16} className="text-emerald-600" />
                                Session Control State
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="rounded-lg bg-gray-50 px-3 py-2">
                                    <div className="text-xs uppercase tracking-wide text-gray-400">Session code</div>
                                    <div className="font-semibold text-gray-900">{compliance?.session?.sessionCode || 'Not created'}</div>
                                </div>
                                <div className="rounded-lg bg-gray-50 px-3 py-2">
                                    <div className="text-xs uppercase tracking-wide text-gray-400">Status</div>
                                    <div className="font-semibold text-gray-900">{compliance?.session?.status || 'planned'}</div>
                                </div>
                            </div>
                            <select className="input" value={selectedLocationId} onChange={(event) => setSelectedLocationId(event.target.value)}>
                                <option value="">Select room / lab location</option>
                                {locations.map((location) => (
                                    <option key={location.id} value={location.id}>{location.name}</option>
                                ))}
                            </select>
                            <div className="text-xs text-gray-500">
                                Teacher authorization is taken from the assigned teacher on the module plan. Readiness signoff remains tied to the pre-session checklist above.
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-3">
                            <div className="text-sm font-semibold text-gray-900">Student briefing evidence</div>
                            <input type="number" min="0" className="input" placeholder="Attendee count" value={briefing.attendeeCount} onChange={(event) => setBriefing((current) => ({ ...current, attendeeCount: event.target.value }))} />
                            <textarea className="input min-h-[110px]" placeholder="What safety and procedure briefing was delivered?" value={briefing.summary} onChange={(event) => setBriefing((current) => ({ ...current, summary: event.target.value }))} />
                            <input className="input" placeholder="Absent students / exceptions" value={briefing.absentStudents} onChange={(event) => setBriefing((current) => ({ ...current, absentStudents: event.target.value }))} />
                        </div>

                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-3">
                            <div className="text-sm font-semibold text-gray-900">Learning evidence</div>
                            <input className="input" placeholder="Evidence title" value={learningEvidence.title} onChange={(event) => setLearningEvidence((current) => ({ ...current, title: event.target.value }))} />
                            <textarea className="input min-h-[88px]" placeholder="Observed student competence / learning evidence" value={learningEvidence.summary} onChange={(event) => setLearningEvidence((current) => ({ ...current, summary: event.target.value }))} />
                            <textarea className="input min-h-[88px]" placeholder="Competency or curriculum outcome reached" value={learningEvidence.competencyOutcome} onChange={(event) => setLearningEvidence((current) => ({ ...current, competencyOutcome: event.target.value }))} />
                            <input className="input" placeholder="Artifact URL (optional)" value={learningEvidence.artifactUrl} onChange={(event) => setLearningEvidence((current) => ({ ...current, artifactUrl: event.target.value }))} />
                        </div>
                    </div>

                    <div className="mt-6 rounded-xl border border-gray-100 bg-white p-4 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                            <FlaskConical size={16} className="text-indigo-600" />
                            Session materials
                        </div>
                        {materialDrafts.length === 0 ? (
                            <div className="text-sm text-gray-500">Prepare the session record to generate the material reconciliation rows.</div>
                        ) : (
                            <div className="space-y-3">
                                {materialDrafts.map((material) => (
                                    <div key={material.id || material.materialKey} className="grid grid-cols-1 lg:grid-cols-[2fr_1fr_1fr_1fr] gap-3 items-center">
                                        <div>
                                            <div className="font-medium text-gray-900">{material.itemName}</div>
                                            <div className="text-xs text-gray-500">Required: {material.requiredQty} {material.unit || ''}</div>
                                        </div>
                                        <input type="number" min="0" className="input" value={material.issuedQty} onChange={(event) => setMaterialDrafts((current) => current.map((entry) => entry.materialKey === material.materialKey ? { ...entry, issuedQty: event.target.value } : entry))} />
                                        <input type="number" min="0" className="input" value={material.returnedQty} onChange={(event) => setMaterialDrafts((current) => current.map((entry) => entry.materialKey === material.materialKey ? { ...entry, returnedQty: event.target.value } : entry))} />
                                        <select className="input" value={material.status || 'planned'} onChange={(event) => setMaterialDrafts((current) => current.map((entry) => entry.materialKey === material.materialKey ? { ...entry, status: event.target.value } : entry))}>
                                            <option value="planned">Planned</option>
                                            <option value="issued">Issued</option>
                                            <option value="returned">Returned</option>
                                            <option value="short">Short</option>
                                        </select>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-3">
                            <div className="text-sm font-semibold text-gray-900">Waste route and closeout evidence</div>
                            <input className="input" placeholder="Manifest ID (optional)" value={wasteEvidence.manifestId} onChange={(event) => setWasteEvidence((current) => ({ ...current, manifestId: event.target.value }))} />
                            <input className="input" placeholder="Transporter" value={wasteEvidence.transporter} onChange={(event) => setWasteEvidence((current) => ({ ...current, transporter: event.target.value }))} />
                            <input className="input" placeholder="Container IDs (comma-separated)" value={wasteEvidence.containerIds} onChange={(event) => setWasteEvidence((current) => ({ ...current, containerIds: event.target.value }))} />
                            <textarea className="input min-h-[110px]" placeholder="How was the waste route documented?" value={wasteEvidence.routeNotes} onChange={(event) => setWasteEvidence((current) => ({ ...current, routeNotes: event.target.value }))} />
                        </div>

                        <div className="rounded-xl border border-gray-100 bg-white p-4 space-y-3">
                            <div className="text-sm font-semibold text-gray-900">Post-session review</div>
                            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={closeout.materialReconciled} onChange={(event) => setCloseout((current) => ({ ...current, materialReconciled: event.target.checked }))} /> Material reconciliation complete</label>
                            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={closeout.wasteClosed} onChange={(event) => setCloseout((current) => ({ ...current, wasteClosed: event.target.checked }))} /> Waste route documented and closed</label>
                            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={closeout.incidentsReviewed} onChange={(event) => setCloseout((current) => ({ ...current, incidentsReviewed: event.target.checked }))} /> Incidents and near-misses reviewed</label>
                            <textarea className="input min-h-[88px]" placeholder="Operational review" value={closeout.postSessionReview} onChange={(event) => setCloseout((current) => ({ ...current, postSessionReview: event.target.value }))} />
                            <textarea className="input min-h-[88px]" placeholder="Learning summary" value={closeout.learningSummary} onChange={(event) => setCloseout((current) => ({ ...current, learningSummary: event.target.value }))} />
                            <textarea className="input min-h-[88px]" placeholder="Nonconformities / CAPA triggers" value={closeout.nonconformitySummary} onChange={(event) => setCloseout((current) => ({ ...current, nonconformitySummary: event.target.value }))} />
                        </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                        <button type="button" className="btn btn-secondary" onClick={saveEvidence} disabled={!compliance?.session}>
                            Save Evidence
                        </button>
                        <button type="button" className="btn btn-primary" onClick={handleStart} disabled={!compliance?.session || !selectedDocumentId}>
                            Start Practical Session
                        </button>
                        <button type="button" className="btn btn-primary" onClick={handleComplete} disabled={!compliance?.session}>
                            Close Practical Session
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};
