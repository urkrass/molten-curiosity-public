import { supabase } from '../supabase';

const DEFAULT_NAME = 'default';

export const labLayoutsRepo = {
    async getLayout(name = DEFAULT_NAME) {
        const { data, error } = await supabase
            .from('lab_layouts')
            .select('*')
            .eq('name', name)
            .maybeSingle();

        if (error) throw error;
        return data || null;
    },

    async saveLayout({ name = DEFAULT_NAME, layout, userId }) {
        const payload = {
            name,
            layout,
            updated_at: new Date().toISOString(),
            updated_by: userId || null
        };

        const { data, error } = await supabase
            .from('lab_layouts')
            .upsert([payload], { onConflict: 'name' })
            .select()
            .single();

        if (error) throw error;
        return data;
    }
};
