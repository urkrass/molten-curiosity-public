import { supabase } from '../supabase';

const normalizeIncident = (incident) => ({
    ...incident,
    incidentType: incident.incident_type || incident.incidentType,
    caseType: incident.case_type || incident.caseType || 'near_miss',
    locationId: incident.location_id || incident.locationId || null,
    reportedBy: incident.reported_by || incident.reportedBy || null,
    occurredAt: incident.occurred_at || incident.occurredAt || null,
    reportedAt: incident.reported_at || incident.reportedAt || null,
    substancesInvolved: incident.substances_involved || incident.substancesInvolved || null,
    actionsTaken: incident.actions_taken || incident.actionsTaken || null,
    labSessionId: incident.lab_session_id || incident.labSessionId || null,
    reviewerUserId: incident.reviewer_user_id || incident.reviewerUserId || null,
    restrictedAccess: Boolean(incident.restricted_access ?? incident.restrictedAccess),
    resolutionNotes: incident.resolution_notes || incident.resolutionNotes || null,
    fileSize: incident.file_size || incident.fileSize || null,
    studentDetail: incident.student_detail || incident.studentDetail || null,
    employeeDetail: incident.employee_detail || incident.employeeDetail || null,
    nearMissDetail: incident.near_miss_detail || incident.nearMissDetail || null,
});

const normalizeAttachment = (attachment) => ({
    ...attachment,
    incidentId: attachment.incident_id || attachment.incidentId,
    filePath: attachment.file_path || attachment.filePath,
    fileName: attachment.file_name || attachment.fileName,
    mimeType: attachment.mime_type || attachment.mimeType,
    fileSize: attachment.file_size || attachment.fileSize,
    uploadedBy: attachment.uploaded_by || attachment.uploadedBy,
    uploadedAt: attachment.uploaded_at || attachment.uploadedAt
});

const normalizeCaseDetails = (caseType, detail) => {
    if (!detail) return null;
    if (caseType === 'student_incident') {
        return {
            ...detail,
            assignedStaffUserId: detail.assigned_staff_user_id || detail.assignedStaffUserId || null,
            legalSensitivity: detail.legal_sensitivity || detail.legalSensitivity || 'sealed',
        };
    }
    if (caseType === 'employee_incident') {
        return {
            ...detail,
            employeeName: detail.employee_name || detail.employeeName || '',
            exposureFollowUp: detail.exposure_follow_up || detail.exposureFollowUp || '',
            medicalFollowUpRequired: Boolean(detail.medical_follow_up_required ?? detail.medicalFollowUpRequired),
        };
    }
    return {
        ...detail,
        potentialSeverity: detail.potential_severity || detail.potentialSeverity || '',
        controlGap: detail.control_gap || detail.controlGap || '',
    };
};

const buildFilters = (query, filters) => {
    const { status, incidentType, caseType, severity, locationId, startDate, endDate } = filters || {};

    if (status && status !== 'all') {
        query = query.eq('status', status);
    }

    if (incidentType && incidentType !== 'all') {
        query = query.eq('incident_type', incidentType);
    }

    if (caseType && caseType !== 'all') {
        query = query.eq('case_type', caseType);
    }

    if (severity && severity !== 'all') {
        query = query.eq('severity', severity);
    }

    if (locationId) {
        query = query.eq('location_id', locationId);
    }

    if (startDate) {
        query = query.gte('occurred_at', startDate);
    }

    if (endDate) {
        query = query.lte('occurred_at', endDate);
    }

    return query;
};

export const incidentsRepo = {
    async listIncidents({ page = 1, pageSize = 25, ...filters } = {}) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25;
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
            .from('incidents')
            .select('*, location:locations(id,name), reporter:profiles(full_name,display_name,role), student_detail:student_incidents(*), employee_detail:employee_incidents(*), near_miss_detail:near_misses(*)', { count: 'exact' })
            .order('occurred_at', { ascending: false });

        query = buildFilters(query, filters);

        const { data, error, count } = await query.range(from, to);
        if (error) throw error;

        return {
            data: data.map((row) => {
                const incident = normalizeIncident(row);
                const details = incident.caseType === 'student_incident'
                    ? incident.studentDetail
                    : incident.caseType === 'employee_incident'
                        ? incident.employeeDetail
                        : incident.nearMissDetail;
                return {
                    ...incident,
                    caseDetails: normalizeCaseDetails(incident.caseType, details),
                };
            }),
            count: count ?? 0,
            page: safePage,
            pageSize: safePageSize
        };
    },

    async getIncident(id) {
        const { data, error } = await supabase
            .from('incidents')
            .select('*, location:locations(id,name), reporter:profiles(full_name,display_name,role), student_detail:student_incidents(*), employee_detail:employee_incidents(*), near_miss_detail:near_misses(*)')
            .eq('id', id)
            .single();
        if (error) throw error;
        const incident = normalizeIncident(data);
        const details = incident.caseType === 'student_incident'
            ? incident.studentDetail
            : incident.caseType === 'employee_incident'
                ? incident.employeeDetail
                : incident.nearMissDetail;
        return {
            ...incident,
            caseDetails: normalizeCaseDetails(incident.caseType, details),
        };
    },

    async getIncidentLinks(incidentId) {
        const { data, error } = await supabase
            .from('incident_links')
            .select('*')
            .eq('incident_id', incidentId)
            .order('created_at', { ascending: true });
        if (error) throw error;
        return data;
    },

    async getIncidentAttachments(incidentId) {
        const { data, error } = await supabase
            .from('incident_attachments')
            .select('*')
            .eq('incident_id', incidentId)
            .order('uploaded_at', { ascending: false });
        if (error) throw error;
        return data.map(normalizeAttachment);
    },

    async createIncident(payload) {
        const registryPayload = {
            id: payload.id || crypto.randomUUID(),
            incident_type: payload.incident_type || payload.incidentType,
            case_type: payload.case_type || payload.caseType || 'near_miss',
            severity: payload.severity || 'medium',
            status: payload.status || 'open',
            location_id: payload.location_id || payload.locationId || null,
            lab_session_id: payload.lab_session_id || payload.labSessionId || null,
            occurred_at: payload.occurred_at || payload.occurredAt || new Date().toISOString(),
            reported_at: payload.reported_at || payload.reportedAt || new Date().toISOString(),
            reported_by: payload.reported_by || payload.reportedBy || null,
            summary: payload.summary || null,
            substances_involved: payload.substances_involved || payload.substancesInvolved || null,
            actions_taken: payload.actions_taken || payload.actionsTaken || null,
            injuries: payload.injuries || null,
            evacuation: Boolean(payload.evacuation),
            notes: payload.notes || null,
            reviewer_user_id: payload.reviewer_user_id || payload.reviewerUserId || null,
            restricted_access: Boolean(payload.restricted_access ?? payload.restrictedAccess),
        };

        const { error } = await supabase
            .from('incidents')
            .insert([registryPayload]);
        if (error) throw error;

        const incidentId = registryPayload.id;
        const caseType = registryPayload.case_type;
        const caseDetails = payload.caseDetails || {};

        if (caseType === 'student_incident') {
            const { error: detailError } = await supabase.from('student_incidents').upsert([{
                incident_id: incidentId,
                student_name: caseDetails.studentName || null,
                student_count: Number(caseDetails.studentCount || 1),
                assigned_staff_user_id: caseDetails.assignedStaffUserId || null,
                legal_sensitivity: caseDetails.legalSensitivity || 'sealed',
                retention_until: caseDetails.retentionUntil || null,
            }], { onConflict: 'incident_id' });
            if (detailError) throw detailError;
        } else if (caseType === 'employee_incident') {
            const { error: detailError } = await supabase.from('employee_incidents').upsert([{
                incident_id: incidentId,
                employee_name: caseDetails.employeeName || null,
                exposure_follow_up: caseDetails.exposureFollowUp || null,
                medical_follow_up_required: Boolean(caseDetails.medicalFollowUpRequired),
                retention_until: caseDetails.retentionUntil || null,
            }], { onConflict: 'incident_id' });
            if (detailError) throw detailError;
        } else {
            const { error: detailError } = await supabase.from('near_misses').upsert([{
                incident_id: incidentId,
                potential_severity: caseDetails.potentialSeverity || null,
                control_gap: caseDetails.controlGap || null,
            }], { onConflict: 'incident_id' });
            if (detailError) throw detailError;
        }

        return this.getIncident(incidentId);
    },

    async updateIncident(id, updates) {
        const registryUpdates = { ...updates };
        delete registryUpdates.caseDetails;

        const { data, error } = await supabase
            .from('incidents')
            .update(registryUpdates)
            .eq('id', id)
            .select('*')
            .single();
        if (error) throw error;

        if (updates.caseDetails) {
            const caseType = registryUpdates.case_type || registryUpdates.caseType || data.case_type;
            if (caseType === 'student_incident') {
                const { error: detailError } = await supabase.from('student_incidents').update({
                    student_name: updates.caseDetails.studentName || null,
                    student_count: Number(updates.caseDetails.studentCount || 1),
                    assigned_staff_user_id: updates.caseDetails.assignedStaffUserId || null,
                    legal_sensitivity: updates.caseDetails.legalSensitivity || 'sealed',
                    retention_until: updates.caseDetails.retentionUntil || null,
                }).eq('incident_id', id);
                if (detailError) throw detailError;
            } else if (caseType === 'employee_incident') {
                const { error: detailError } = await supabase.from('employee_incidents').update({
                    employee_name: updates.caseDetails.employeeName || null,
                    exposure_follow_up: updates.caseDetails.exposureFollowUp || null,
                    medical_follow_up_required: Boolean(updates.caseDetails.medicalFollowUpRequired),
                    retention_until: updates.caseDetails.retentionUntil || null,
                }).eq('incident_id', id);
                if (detailError) throw detailError;
            } else {
                const { error: detailError } = await supabase.from('near_misses').update({
                    potential_severity: updates.caseDetails.potentialSeverity || null,
                    control_gap: updates.caseDetails.controlGap || null,
                }).eq('incident_id', id);
                if (detailError) throw detailError;
            }
        }

        return this.getIncident(id);
    },

    async createIncidentLinks(links = []) {
        if (!links.length) return [];
        const { data, error } = await supabase
            .from('incident_links')
            .insert(links)
            .select('*');
        if (error) throw error;
        return data;
    },

    async addIncidentAttachment({ incidentId, filePath, fileName, mimeType, fileSize, uploadedBy }) {
        const { data, error } = await supabase
            .from('incident_attachments')
            .insert([{
                incident_id: incidentId,
                file_path: filePath,
                file_name: fileName,
                mime_type: mimeType,
                file_size: fileSize,
                uploaded_by: uploadedBy || null
            }])
            .select('*')
            .single();
        if (error) throw error;
        return data;
    }
};
