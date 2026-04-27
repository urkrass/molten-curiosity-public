import { supabase } from '../supabase';

const normalizeLocation = (location) => ({
    ...location,
    type: location.type || location.storage_type || 'shelf',
    label: location.label || location.name
});

export const locationsRepo = {
    async getAll() {
        const { data, error } = await supabase
            .from('locations')
            .select('*')
            .order('name');
        if (error) throw error;
        return data.map(normalizeLocation);
    },

    async create(location) {
        const { data, error } = await supabase
            .from('locations')
            .insert([location])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async update(id, updates) {
        const { data, error } = await supabase
            .from('locations')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async delete(id) {
        const { error } = await supabase
            .from('locations')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
};
