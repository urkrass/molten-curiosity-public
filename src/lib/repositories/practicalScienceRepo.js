import { supabase } from '../supabase';

const SESSION_ACTIVE_STATUSES = ['planned', 'ready', 'active'];

const normalizeDocument = (row) => ({
    ...row,
    documentType: row.document_type || row.documentType,
    moduleId: row.module_id || row.moduleId || null,
    experimentId: row.experiment_id || row.experimentId || null,
    reviewDueAt: row.review_due_at || row.reviewDueAt || null,
    ownerUserId: row.owner_user_id || row.ownerUserId || null,
    filePath: row.file_path || row.filePath || null,
    createdBy: row.created_by || row.createdBy || null,
    approvedBy: row.approved_by || row.approvedBy || null,
});

const normalizeSession = (row) => ({
    ...row,
    sessionCode: row.session_code || row.sessionCode,
    moduleId: row.module_id || row.moduleId,
    modulePlanId: row.module_plan_id || row.modulePlanId || null,
    controlledDocumentId: row.controlled_document_id || row.controlledDocumentId || null,
    locationId: row.location_id || row.locationId || null,
    assignedTeacherUserId: row.assigned_teacher_user_id || row.assignedTeacherUserId || null,
    assignedTeacherName: row.assigned_teacher_name || row.assignedTeacherName || null,
    curriculumObjective: row.curriculum_objective || row.curriculumObjective || null,
    serviceOutcome: row.service_outcome || row.serviceOutcome || null,
    plannedFor: row.planned_for || row.plannedFor || null,
    emergencyReady: Boolean(row.emergency_ready ?? row.emergencyReady),
    teacherAuthorized: Boolean(row.teacher_authorized ?? row.teacherAuthorized),
    readinessConfirmedAt: row.readiness_confirmed_at || row.readinessConfirmedAt || null,
    readinessConfirmedBy: row.readiness_confirmed_by || row.readinessConfirmedBy || null,
    evidencePackGeneratedAt: row.evidence_pack_generated_at || row.evidencePackGeneratedAt || null,
    createdBy: row.created_by || row.createdBy || null,
    updatedBy: row.updated_by || row.updatedBy || null,
});

const normalizeMaterial = (row) => ({
    ...row,
    sessionId: row.session_id || row.sessionId,
    materialKey: row.material_key || row.materialKey,
    experimentId: row.experiment_id || row.experimentId || null,
    itemId: row.item_id || row.itemId || null,
    itemName: row.item_name || row.itemName,
    requiredQty: Number(row.required_qty ?? row.requiredQty ?? 0),
    plannedQty: Number(row.planned_qty ?? row.plannedQty ?? 0),
    issuedQty: Number(row.issued_qty ?? row.issuedQty ?? 0),
    returnedQty: Number(row.returned_qty ?? row.returnedQty ?? 0),
});

const normalizeBriefing = (row) => row ? ({
    ...row,
    sessionId: row.session_id || row.sessionId,
    attendeeCount: row.attendee_count ?? row.attendeeCount ?? null,
    absentStudents: row.absent_students || row.absentStudents || '',
    recordedBy: row.recorded_by || row.recordedBy || null,
    occurredAt: row.occurred_at || row.occurredAt || null,
}) : null;

const normalizeLearningEvidence = (row) => row ? ({
    ...row,
    sessionId: row.session_id || row.sessionId,
    evidenceType: row.evidence_type || row.evidenceType,
    competencyOutcome: row.competency_outcome || row.competencyOutcome || '',
    artifactUrl: row.artifact_url || row.artifactUrl || '',
    enteredBy: row.entered_by || row.enteredBy || null,
}) : null;

const normalizeWasteEvidence = (row) => row ? ({
    ...row,
    sessionId: row.session_id || row.sessionId,
    manifestId: row.manifest_id || row.manifestId || null,
    containerIds: Array.isArray(row.container_ids) ? row.container_ids : (row.container_ids || []),
    routeNotes: row.route_notes || row.routeNotes || '',
    disposalStatus: row.disposal_status || row.disposalStatus || 'documented',
    documentedBy: row.documented_by || row.documentedBy || null,
    documentedAt: row.documented_at || row.documentedAt || null,
}) : null;

const normalizeCloseout = (row) => row ? ({
    ...row,
    sessionId: row.session_id || row.sessionId,
    materialReconciled: Boolean(row.material_reconciled ?? row.materialReconciled),
    wasteClosed: Boolean(row.waste_closed ?? row.wasteClosed),
    incidentsReviewed: Boolean(row.incidents_reviewed ?? row.incidentsReviewed),
    postSessionReview: row.post_session_review || row.postSessionReview || '',
    learningSummary: row.learning_summary || row.learningSummary || '',
    nonconformitySummary: row.nonconformity_summary || row.nonconformitySummary || '',
    closeoutStatus: row.closeout_status || row.closeoutStatus || 'open',
    closedBy: row.closed_by || row.closedBy || null,
    closedAt: row.closed_at || row.closedAt || null,
}) : null;

const normalizeAssignment = (row) => ({
    ...row,
    assignmentType: row.assignment_type || row.assignmentType,
    moduleId: row.module_id || row.moduleId || null,
    locationId: row.location_id || row.locationId || null,
    userId: row.user_id || row.userId,
    assignedBy: row.assigned_by || row.assignedBy || null,
});

const normalizeInspection = (row) => ({
    ...row,
    inspectionCode: row.inspection_code || row.inspectionCode || null,
    inspectionType: row.inspection_type || row.inspectionType || 'routine',
    moduleId: row.module_id || row.moduleId || null,
    locationId: row.location_id || row.locationId || null,
    inspectorUserId: row.inspector_user_id || row.inspectorUserId || null,
    scheduledFor: row.scheduled_for || row.scheduledFor || null,
});

const normalizeCorrectiveAction = (row) => ({
    ...row,
    sourceType: row.source_type || row.sourceType,
    sourceId: row.source_id || row.sourceId || null,
    assignedTo: row.assigned_to || row.assignedTo || null,
    dueAt: row.due_at || row.dueAt || null,
});

const buildSessionCode = (moduleId) => `SES-${String(moduleId || '').slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-6)}`;

const maybeSingle = async (query) => {
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    return data;
};

const buildMaterialPayloads = (sessionId, readiness) => {
    const requirements = Array.isArray(readiness?.requirements) ? readiness.requirements : [];
    const aggregate = new Map();

    requirements.forEach((req) => {
        const experimentId = req.experimentId || req.experiment_id || null;
        const key = `${req.experimentName || 'exp'}::${req.resolvedItemId || req.itemId || req.itemName || 'material'}`;
        const existing = aggregate.get(key) || {
            session_id: sessionId,
            material_key: key,
            experiment_id: experimentId,
            item_id: req.resolvedItemId || null,
            item_name: req.resolvedItemName || req.itemName || 'Unknown material',
            required_qty: 0,
            planned_qty: 0,
            unit: req.unit || '',
            status: 'planned',
            notes: req.prepNotes || req.prep_notes || null,
        };
        existing.required_qty += Number(req.requiredQty || 0);
        existing.planned_qty += Number(req.requiredQty || 0);
        aggregate.set(key, existing);
    });

    return Array.from(aggregate.values());
};

export const practicalScienceRepo = {
    async getModuleCompliance(moduleId) {
        const documentsQuery = supabase
            .from('controlled_documents')
            .select('*')
            .eq('module_id', moduleId)
            .order('status', { ascending: true })
            .order('effective_at', { ascending: false, nullsFirst: false });

        const sessionQuery = supabase
            .from('lab_sessions')
            .select('*, location:locations(id,name), document:controlled_documents(id,title,version,status,document_type)')
            .eq('module_id', moduleId)
            .order('created_at', { ascending: false })
            .limit(1);

        const [documentsRows, sessionRow, assignmentsRows, chpRows] = await Promise.all([
            documentsQuery.then(({ data, error }) => {
                if (error) throw error;
                return data || [];
            }),
            maybeSingle(sessionQuery),
            supabase.from('responsibility_assignments').select('*').or(`module_id.eq.${moduleId},module_id.is.null`).then(({ data, error }) => {
                if (error) throw error;
                return data || [];
            }),
            supabase.from('chemical_hygiene_plans').select('*, document:controlled_documents(id,title,version,status)').or(`module_id.eq.${moduleId},module_id.is.null`).then(({ data, error }) => {
                if (error) throw error;
                return data || [];
            }),
        ]);

        const session = sessionRow ? normalizeSession(sessionRow) : null;

        if (!session) {
            return {
                session: null,
                documents: documentsRows.map(normalizeDocument),
                materials: [],
                signoff: null,
                briefing: null,
                learningEvidence: null,
                wasteEvidence: null,
                closeout: null,
                incidents: [],
                assignments: assignmentsRows.map(normalizeAssignment),
                chemicalHygienePlans: chpRows,
            };
        }

        const [materialsRows, signoffRow, briefingRow, learningRow, wasteRow, closeoutRow, incidentsRows] = await Promise.all([
            supabase.from('session_materials').select('*').eq('session_id', session.id).order('item_name').then(({ data, error }) => {
                if (error) throw error;
                return data || [];
            }),
            maybeSingle(supabase.from('session_readiness_signoffs').select('*').eq('session_id', session.id).eq('signoff_type', 'pre_session').limit(1)),
            maybeSingle(supabase.from('session_briefings').select('*').eq('session_id', session.id).limit(1)),
            maybeSingle(supabase.from('session_learning_evidence').select('*').eq('session_id', session.id).eq('evidence_type', 'session_outcome').limit(1)),
            maybeSingle(supabase.from('waste_disposal_evidence').select('*, manifest:waste_manifests(id,manifest_number,status)').eq('session_id', session.id).limit(1)),
            maybeSingle(supabase.from('session_closeouts').select('*').eq('session_id', session.id).limit(1)),
            supabase.from('incidents').select('*').eq('lab_session_id', session.id).order('occurred_at', { ascending: false }).then(({ data, error }) => {
                if (error) throw error;
                return data || [];
            }),
        ]);

        return {
            session,
            documents: documentsRows.map(normalizeDocument),
            materials: materialsRows.map(normalizeMaterial),
            signoff: signoffRow,
            briefing: normalizeBriefing(briefingRow),
            learningEvidence: normalizeLearningEvidence(learningRow),
            wasteEvidence: normalizeWasteEvidence(wasteRow),
            closeout: normalizeCloseout(closeoutRow),
            incidents: incidentsRows,
            assignments: assignmentsRows.map(normalizeAssignment),
            chemicalHygienePlans: chpRows,
        };
    },

    async ensureSessionForModule({ moduleId, modulePlan, module, userId, userName, locationId, controlledDocumentId }) {
        const existing = await maybeSingle(
            supabase
                .from('lab_sessions')
                .select('*')
                .eq('module_id', moduleId)
                .in('status', SESSION_ACTIVE_STATUSES)
                .order('created_at', { ascending: false })
                .limit(1)
        );

        const payload = {
            module_id: moduleId,
            module_plan_id: modulePlan?.id || null,
            controlled_document_id: controlledDocumentId || existing?.controlled_document_id || null,
            location_id: locationId || existing?.location_id || null,
            assigned_teacher_user_id: modulePlan?.teacherUserId || modulePlan?.teacher_user_id || existing?.assigned_teacher_user_id || userId || null,
            assigned_teacher_name: userName || existing?.assigned_teacher_name || null,
            curriculum_objective: module?.description || existing?.curriculum_objective || null,
            planned_for: modulePlan?.plannedFor || modulePlan?.planned_for || existing?.planned_for || null,
            updated_by: userId || null,
        };

        if (existing) {
            const { data, error } = await supabase.from('lab_sessions').update(payload).eq('id', existing.id).select('*').single();
            if (error) throw error;
            return normalizeSession(data);
        }

        const { data, error } = await supabase.from('lab_sessions').insert([{
            ...payload,
            session_code: buildSessionCode(moduleId),
            created_by: userId || null,
        }]).select('*').single();
        if (error) throw error;
        return normalizeSession(data);
    },

    async syncSessionMaterials(sessionId, readiness) {
        const payloads = buildMaterialPayloads(sessionId, readiness);
        if (payloads.length === 0) return [];
        const { data, error } = await supabase
            .from('session_materials')
            .upsert(payloads, { onConflict: 'session_id,material_key' })
            .select('*');
        if (error) throw error;
        return (data || []).map(normalizeMaterial);
    },

    async saveSessionMaterialAdjustments(sessionId, materials = []) {
        const updates = materials.map((material) => supabase
            .from('session_materials')
            .update({
                issued_qty: Number(material.issuedQty || 0),
                returned_qty: Number(material.returnedQty || 0),
                status: material.status || 'planned',
                notes: material.notes || null,
            })
            .eq('id', material.id)
        );
        await Promise.all(updates);
        return sessionId;
    },

    async recordReadinessSignoff(sessionId, checklist, userId) {
        const payload = {
            session_id: sessionId,
            signoff_type: 'pre_session',
            completed_by: userId || null,
            completed_at: new Date().toISOString(),
            checklist,
            notes: checklist?.briefingNotes || null,
        };
        const { data, error } = await supabase.from('session_readiness_signoffs').upsert([payload], { onConflict: 'session_id,signoff_type' }).select('*').single();
        if (error) throw error;
        return data;
    },

    async saveBriefing(sessionId, briefing, userId) {
        const payload = {
            session_id: sessionId,
            audience: briefing.audience || 'students',
            attendee_count: briefing.attendeeCount ? Number(briefing.attendeeCount) : null,
            summary: briefing.summary || null,
            absent_students: briefing.absentStudents || null,
            recorded_by: userId || null,
            occurred_at: briefing.occurredAt || new Date().toISOString(),
        };
        const { data, error } = await supabase.from('session_briefings').upsert([payload], { onConflict: 'session_id' }).select('*').single();
        if (error) throw error;
        return normalizeBriefing(data);
    },

    async saveLearningEvidence(sessionId, evidence, userId) {
        const payload = {
            session_id: sessionId,
            evidence_type: 'session_outcome',
            title: evidence.title || 'Session outcome',
            summary: evidence.summary || null,
            competency_outcome: evidence.competencyOutcome || null,
            artifact_url: evidence.artifactUrl || null,
            entered_by: userId || null,
        };
        const { data, error } = await supabase.from('session_learning_evidence').upsert([payload], { onConflict: 'session_id,evidence_type' }).select('*').single();
        if (error) throw error;
        return normalizeLearningEvidence(data);
    },

    async saveWasteEvidence(sessionId, wasteEvidence, userId) {
        const payload = {
            session_id: sessionId,
            manifest_id: wasteEvidence.manifestId || null,
            container_ids: wasteEvidence.containerIds || [],
            transporter: wasteEvidence.transporter || null,
            route_notes: wasteEvidence.routeNotes || null,
            disposal_status: wasteEvidence.disposalStatus || 'documented',
            documented_by: userId || null,
            documented_at: new Date().toISOString(),
        };
        const { data, error } = await supabase.from('waste_disposal_evidence').upsert([payload], { onConflict: 'session_id' }).select('*').single();
        if (error) throw error;
        return normalizeWasteEvidence(data);
    },

    async saveCloseout(sessionId, closeout, userId) {
        const payload = {
            session_id: sessionId,
            material_reconciled: Boolean(closeout.materialReconciled),
            waste_closed: Boolean(closeout.wasteClosed),
            incidents_reviewed: Boolean(closeout.incidentsReviewed),
            post_session_review: closeout.postSessionReview || null,
            learning_summary: closeout.learningSummary || null,
            nonconformity_summary: closeout.nonconformitySummary || null,
            closeout_status: closeout.closeoutStatus || 'open',
            closed_by: closeout.closeoutStatus === 'closed' ? userId || null : null,
            closed_at: closeout.closeoutStatus === 'closed' ? new Date().toISOString() : null,
        };
        const { data, error } = await supabase.from('session_closeouts').upsert([payload], { onConflict: 'session_id' }).select('*').single();
        if (error) throw error;
        return normalizeCloseout(data);
    },

    async startSession(sessionId, payload) {
        const [signoff, briefing, document] = await Promise.all([
            maybeSingle(supabase.from('session_readiness_signoffs').select('*').eq('session_id', sessionId).eq('signoff_type', 'pre_session').limit(1)),
            maybeSingle(supabase.from('session_briefings').select('*').eq('session_id', sessionId).limit(1)),
            payload.controlledDocumentId
                ? maybeSingle(supabase.from('controlled_documents').select('*').eq('id', payload.controlledDocumentId).limit(1))
                : Promise.resolve(null),
        ]);

        if (!signoff) throw new Error('Readiness signoff is required before the session can start.');
        if (!briefing?.summary) throw new Error('Student briefing evidence is required before the session can start.');
        if (!document || document.status !== 'approved') throw new Error('An approved SOP or controlled document is required before the session can start.');
        if (!payload.assignedTeacherUserId) throw new Error('An authorized teacher must be assigned before the session can start.');

        const { data, error } = await supabase
            .from('lab_sessions')
            .update({
                controlled_document_id: payload.controlledDocumentId,
                location_id: payload.locationId || null,
                assigned_teacher_user_id: payload.assignedTeacherUserId,
                assigned_teacher_name: payload.assignedTeacherName || null,
                emergency_ready: Boolean(payload.emergencyReady),
                teacher_authorized: true,
                status: 'active',
                readiness_confirmed_at: signoff.completed_at,
                readiness_confirmed_by: signoff.completed_by,
                started_at: new Date().toISOString(),
                updated_by: payload.updatedBy || null,
            })
            .eq('id', sessionId)
            .select('*')
            .single();
        if (error) throw error;
        return normalizeSession(data);
    },

    async completeSession(sessionId, payload) {
        if (!payload.materialReconciled || !payload.wasteClosed || !payload.incidentsReviewed) {
            throw new Error('Material reconciliation, waste closeout, and incident review must be completed before closing the session.');
        }

        const { data, error } = await supabase
            .from('lab_sessions')
            .update({
                service_outcome: payload.learningSummary || payload.postSessionReview || null,
                status: 'closed',
                closed_at: new Date().toISOString(),
                updated_by: payload.updatedBy || null,
            })
            .eq('id', sessionId)
            .select('*')
            .single();
        if (error) throw error;
        return normalizeSession(data);
    },

    async markEvidencePackGenerated(sessionId) {
        const { error } = await supabase
            .from('lab_sessions')
            .update({ evidence_pack_generated_at: new Date().toISOString() })
            .eq('id', sessionId);
        if (error) throw error;
        return sessionId;
    },

    async saveControlledDocument(document, userId) {
        const payload = {
            document_type: document.documentType || 'sop',
            title: document.title,
            document_code: document.documentCode || null,
            module_id: document.moduleId || null,
            experiment_id: document.experimentId || null,
            version: document.version || '1.0',
            status: document.status || 'draft',
            effective_at: document.effectiveAt || null,
            review_due_at: document.reviewDueAt || null,
            owner_user_id: document.ownerUserId || userId || null,
            owner_name: document.ownerName || null,
            approval_notes: document.approvalNotes || null,
            file_path: document.filePath || null,
            content: document.content || null,
            created_by: userId || null,
            approved_by: document.status === 'approved' ? userId || null : null,
        };
        const query = document.id
            ? supabase.from('controlled_documents').update(payload).eq('id', document.id)
            : supabase.from('controlled_documents').insert([payload]);
        const { data, error } = await query.select('*').single();
        if (error) throw error;
        return normalizeDocument(data);
    },

    async saveInspection(inspection, userId) {
        const payload = {
            inspection_code: inspection.inspectionCode || null,
            title: inspection.title,
            inspection_type: inspection.inspectionType || 'routine',
            module_id: inspection.moduleId || null,
            location_id: inspection.locationId || null,
            status: inspection.status || 'open',
            scheduled_for: inspection.scheduledFor || null,
            completed_at: inspection.completedAt || null,
            inspector_user_id: inspection.inspectorUserId || userId || null,
            notes: inspection.notes || null,
            created_by: userId || null,
        };
        const query = inspection.id
            ? supabase.from('lab_inspections').update(payload).eq('id', inspection.id)
            : supabase.from('lab_inspections').insert([payload]);
        const { data, error } = await query.select('*').single();
        if (error) throw error;
        return normalizeInspection(data);
    },

    async saveCorrectiveAction(action, userId) {
        const payload = {
            source_type: action.sourceType || 'manual',
            source_id: action.sourceId || null,
            title: action.title,
            description: action.description || null,
            status: action.status || 'open',
            assigned_to: action.assignedTo || null,
            due_at: action.dueAt || null,
            created_by: userId || null,
        };
        const query = action.id
            ? supabase.from('corrective_actions').update(payload).eq('id', action.id)
            : supabase.from('corrective_actions').insert([payload]);
        const { data, error } = await query.select('*').single();
        if (error) throw error;
        return normalizeCorrectiveAction(data);
    },

    async getSafetyProgramSnapshot() {
        const [documents, chps, inspections, findings, actions, assignments] = await Promise.all([
            supabase.from('controlled_documents').select('*').order('review_due_at', { ascending: true, nullsFirst: false }),
            supabase.from('chemical_hygiene_plans').select('*, document:controlled_documents(id,title,version,status)').order('annual_review_due_at', { ascending: true, nullsFirst: false }),
            supabase.from('lab_inspections').select('*, location:locations(id,name)').order('scheduled_for', { ascending: true, nullsFirst: false }),
            supabase.from('inspection_findings').select('*').order('created_at', { ascending: false }),
            supabase.from('corrective_actions').select('*').order('due_at', { ascending: true, nullsFirst: false }),
            supabase.from('responsibility_assignments').select('*').eq('active', true).order('assignment_type'),
        ].map((promise) => promise.then(({ data, error }) => {
            if (error) throw error;
            return data || [];
        })));

        return {
            documents: documents.map(normalizeDocument),
            chemicalHygienePlans: chps,
            inspections: inspections.map(normalizeInspection),
            findings,
            correctiveActions: actions.map(normalizeCorrectiveAction),
            assignments: assignments.map(normalizeAssignment),
        };
    },
};
