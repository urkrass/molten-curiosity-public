import { supabase } from './supabase';
import { INITIAL_ITEMS, INITIAL_LOCATIONS, INITIAL_MODULES, INITIAL_EXPERIMENTS } from '../data/initialData';

export const seedDatabase = async () => {
    console.log("🌱 Starting Database Seed...");

    if (!supabase) {
        console.error("Supabase client not initialized.");
        return;
    }

    // 1. Seed Locations
    console.log("...Seeding Locations");
    // Flatten the hierarchical structure if needed, or just insert raw if schema matches.
    // our mock locations are a flat array in INITIAL_LOCATIONS?
    // Actually mockData has `INITIAL_ITEMS` mapping to location strings.
    // We might need to generate location rows first.

    // For this prototype migration, we'll create a simple set of locations.
    const locationsToInsert = [
        { name: 'Flammables Cabinet', type: 'cabinet', storage_type: 'cabinet', constraints: { allowed_hazards: ['flammable'] } },
        { name: 'Acids Cabinet', type: 'cabinet', storage_type: 'cabinet', constraints: { allowed_hazards: ['acid', 'corrosive'] } },
        { name: 'General Storage', type: 'shelf', storage_type: 'shelf', constraints: { allowed_hazards: ['general'] } },
        { name: 'Cold Storage', type: 'fridge', storage_type: 'fridge', constraints: { allowed_hazards: ['general', 'flammable'] } }
    ];

    const { data: locationData, error: locError } = await supabase
        .from('locations')
        .insert(locationsToInsert)
        .select();

    if (locError) {
        console.error("Error inserting locations:", locError);
        return;
    }

    // Map location names to UUIDs
    const locationMap = {};
    locationData.forEach(l => locationMap[l.name] = l.id);

    // 2. Seed Inventory
    console.log("...Seeding Inventory");
    const inventoryPayload = INITIAL_ITEMS.map(item => ({
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        // Try to find a matching location ID, default to General Storage
        location_id: locationMap[item.location] || locationMap['General Storage'],
        expiry_date: item.expiry,
        ghs: item.ghsIds || [],
        hazard_groups: (item.hazardTags || []).map(tag => String(tag).toLowerCase()),
        sds_url: item.sdsUrl || null
    }));

    const { error: invError } = await supabase
        .from('inventory')
        .insert(inventoryPayload);

    if (invError) {
        console.error("Error inserting inventory:", invError);
    } else {
        console.log("✅ Inventory Seed Complete!");
    }

    // 3. Seed Waste Logs (for Dashboard)
    console.log("...Seeding Waste Logs");
    const wasteLogsPayload = [
        {
            waste_stream: 'Acetone Waste',
            item_name: 'Acetone Waste',
            amount: 1500,
            quantity: 1500,
            unit: 'mL',
            container_id: locationMap['Flammables Cabinet'] || null,
            notes: 'Lab 1 Cleanout',
            log_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() // 5 days ago
        },
        {
            waste_stream: 'Hydrochloric Acid Residue',
            item_name: 'Hydrochloric Acid Residue',
            amount: 500,
            quantity: 500,
            unit: 'mL',
            container_id: locationMap['Acids Cabinet'] || null,
            notes: 'Experiment 4B',
            log_date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
        }
    ].filter(l => l.container_id); // Only insert if we found the bin

    if (wasteLogsPayload.length > 0) {
        const { error: wasteError } = await supabase.from('waste_logs').insert(wasteLogsPayload);
        if (wasteError) console.error("Error inserting waste logs:", wasteError);
    }

    // 4. Seed Manifests
    console.log("...Seeding Manifests");
    const { error: manError } = await supabase.from('waste_manifests').insert([
        {
            tracking_number: 'TRK-2023-889',
            status: 'Completed',
            transporter: 'CleanEarth Inc.',
            shipped_date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
            scheduled_return_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
            container_ids: [] // Simplified
        }
    ]);
    if (manError) console.error("Error inserting manifests:", manError);

    // 5. Seed Curriculum
    console.log("...Seeding Curriculum");

    // A. Modules
    const moduleMap = {}; // name -> uuid
    const modulesPayload = INITIAL_MODULES.map(m => ({
        name: m.name,
        description: m.description,
        image_url: `https://placehold.co/600x400?text=${encodeURIComponent(m.name)}`
    }));

    const { data: modData, error: modError } = await supabase.from('modules').insert(modulesPayload).select();
    if (modError) {
        console.error("Error inserting modules:", modError);
    } else {
        modData.forEach(m => moduleMap[m.name] = m.id);

        // B. Experiments
        const expMap = {}; // name -> uuid
        let experimentsPayload = [];

        INITIAL_EXPERIMENTS.forEach(exp => {
            // Find module UUID by looking up the module name from INITIAL_MODULES
            // Mock data structure: exp.moduleId = 'mod-1', INITIAL_MODULES id='mod-1' -> name='Acid-Base Titration'
            const parentModule = INITIAL_MODULES.find(m => m.id === exp.moduleId);
            const moduleUUID = parentModule ? moduleMap[parentModule.name] : null;

            if (moduleUUID) {
                experimentsPayload.push({
                    module_id: moduleUUID,
                    name: exp.name,
                    description: exp.protocol ? exp.protocol[0] : "No description", // Simplified
                    difficulty: 'Intermediate',
                    procedure_steps: exp.protocol, // JSONB
                    // Storing mock ID temporarily in description or just rely on name matching for requirements?
                    // Let's rely on name matching logic for requirements seeding below
                });
            }
        });

        const { data: expData, error: expError } = await supabase.from('experiments').insert(experimentsPayload).select();

        if (expError) {
            console.error("Error inserting experiments:", expError);
        } else {
            expData.forEach(e => expMap[e.name] = e.id);

            // C. Requirements
            // Use INITIAL_ITEMS already imported at top of file
            let requirementsPayload = [];
            INITIAL_EXPERIMENTS.forEach(exp => {
                const expUUID = expMap[exp.name];
                if (expUUID && exp.requirements) {
                    exp.requirements.forEach(req => {
                        // Find item by ID in the already-imported INITIAL_ITEMS
                        const item = INITIAL_ITEMS.find(i => i.id === req.itemId);
                        if (item) {
                            requirementsPayload.push({
                                experiment_id: expUUID,
                                item_name: item.name, // Use name for DB lookup
                                quantity: req.quantity,
                                unit: req.unit,
                                type: req.type,
                                group_size: req.groupSize || 1
                            });
                        }
                    });
                }
            });

            if (requirementsPayload.length > 0) {
                const { error: reqError } = await supabase.from('experiment_requirements').insert(requirementsPayload);
                if (reqError) console.error("Error inserting requirements:", reqError);
                else console.log(`✅ Inserted ${requirementsPayload.length} experiment requirements`);
            }
        }
    }

    console.log("🎉 FULL DATABASE SEED COMPLETE!");
};
