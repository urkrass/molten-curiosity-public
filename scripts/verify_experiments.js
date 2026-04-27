import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey || supabaseKey);

async function verify() {
    console.log("Checking Modules...");
    const moduleIds = [
        '20000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000003',
        '20000000-0000-0000-0000-000000000004'
    ];

    const { data: modules, error: modError } = await supabase
        .from('modules')
        .select('id, name')
        .in('id', moduleIds);

    if (modError) {
        console.error("Error fetching modules:", modError);
    } else {
        console.log(`Found ${modules.length} out of ${moduleIds.length} target modules.`);
        modules.forEach(m => console.log(`- Module: ${m.name} (${m.id})`));
    }

    console.log("\nListing All Experiments...");
    const { data: allExperiments, error: expError } = await supabase
        .from('experiments')
        .select('id, name, module_id');

    if (expError) {
        console.error("Error fetching all experiments:", expError);
    } else {
        console.log(`Total Experiments in DB: ${allExperiments.length}`);
        allExperiments.forEach(e => console.log(`- [${e.id}] ${e.name} (Module: ${e.module_id})`));
    }
}

verify();
