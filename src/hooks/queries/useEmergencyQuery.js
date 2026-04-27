import { useQuery } from '@tanstack/react-query';
import { emergencyRepo } from '../../lib/repositories/emergencyRepo';

export const EMERGENCY_QUERY_KEYS = {
    protocols: ['emergency', 'protocols'],
    contacts: ['emergency', 'contacts']
};

export const useEmergencyProtocolsQuery = () => {
    return useQuery({
        queryKey: EMERGENCY_QUERY_KEYS.protocols,
        queryFn: emergencyRepo.getProtocols,
        staleTime: 1000 * 60 * 10
    });
};

export const useEmergencyContactsQuery = () => {
    return useQuery({
        queryKey: EMERGENCY_QUERY_KEYS.contacts,
        queryFn: emergencyRepo.getContacts,
        staleTime: 1000 * 60 * 10
    });
};
