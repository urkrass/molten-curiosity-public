import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { incidentsRepo } from '../../lib/repositories/incidentsRepo';

export const INCIDENT_QUERY_KEYS = {
    list: (filters) => ['incidents', 'list', filters],
    detail: (id) => ['incidents', 'detail', id],
    links: (id) => ['incidents', 'links', id],
    attachments: (id) => ['incidents', 'attachments', id]
};

export const useIncidentsQuery = (filters) => {
    return useQuery({
        queryKey: INCIDENT_QUERY_KEYS.list(filters),
        queryFn: () => incidentsRepo.listIncidents(filters),
        placeholderData: (previous) => previous,
        staleTime: 1000 * 30
    });
};

export const useIncidentDetailQuery = (incidentId) => {
    return useQuery({
        queryKey: INCIDENT_QUERY_KEYS.detail(incidentId),
        queryFn: () => incidentsRepo.getIncident(incidentId),
        enabled: Boolean(incidentId),
        staleTime: 1000 * 30
    });
};

export const useIncidentLinksQuery = (incidentId) => {
    return useQuery({
        queryKey: INCIDENT_QUERY_KEYS.links(incidentId),
        queryFn: () => incidentsRepo.getIncidentLinks(incidentId),
        enabled: Boolean(incidentId),
        staleTime: 1000 * 30
    });
};

export const useIncidentAttachmentsQuery = (incidentId) => {
    return useQuery({
        queryKey: INCIDENT_QUERY_KEYS.attachments(incidentId),
        queryFn: () => incidentsRepo.getIncidentAttachments(incidentId),
        enabled: Boolean(incidentId),
        staleTime: 1000 * 30
    });
};

export const useIncidentMutations = () => {
    const queryClient = useQueryClient();

    const createIncident = useMutation({
        mutationFn: incidentsRepo.createIncident,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents'] });
        }
    });

    const updateIncident = useMutation({
        mutationFn: ({ id, updates }) => incidentsRepo.updateIncident(id, updates),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: INCIDENT_QUERY_KEYS.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: ['incidents'] });
        }
    });

    const createLinks = useMutation({
        mutationFn: incidentsRepo.createIncidentLinks,
        onSuccess: (_data, variables) => {
            if (variables?.length) {
                queryClient.invalidateQueries({ queryKey: ['incidents'] });
            }
        }
    });

    const createAttachment = useMutation({
        mutationFn: incidentsRepo.addIncidentAttachment,
        onSuccess: (_data, variables) => {
            if (variables?.incidentId) {
                queryClient.invalidateQueries({ queryKey: INCIDENT_QUERY_KEYS.attachments(variables.incidentId) });
            }
        }
    });

    return {
        createIncident,
        updateIncident,
        createLinks,
        createAttachment
    };
};
