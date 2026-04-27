import { supabase } from '../supabase';

const normalizeProtocol = (protocol) => ({
    ...protocol,
    titleKey: protocol.title_key || protocol.titleKey,
    descriptionKey: protocol.description_key || protocol.descriptionKey,
    stepsKey: protocol.steps_key || protocol.stepsKey
});

const normalizeContact = (contact) => ({
    ...contact,
    labelKey: contact.label_key || contact.labelKey
});

export const emergencyRepo = {
    async getProtocols() {
        const { data, error } = await supabase
            .from('emergency_protocols')
            .select('*')
            .eq('active', true)
            .order('sort_order', { ascending: true });
        if (error) throw error;
        return data.map(normalizeProtocol);
    },

    async getContacts() {
        const { data, error } = await supabase
            .from('emergency_contacts')
            .select('*')
            .eq('active', true)
            .order('priority', { ascending: true });
        if (error) throw error;
        return data.map(normalizeContact);
    }
};
