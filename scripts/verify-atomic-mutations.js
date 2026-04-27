import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load Environment
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
// Hardcoded Service Key (confirmed working in debug-db.js)
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyAtomicMutations() {
    console.log('--- Verifying Atomic Mutations ---');

    // 1. Setup: Create a test item and lot
    console.log('1. Setting up test data...');
    const { data: item, error: itemError } = await supabase
        .from('inventory')
        .insert({
            name: 'Atomic Test Reagent',
            category: 'Reagent',
            unit: 'ml',
            quantity: 0
        })
        .select()
        .single();
    if (itemError) throw itemError;

    const { data: lot, error: lotError } = await supabase
        .from('lots')
        .insert({
            item_id: item.id,
            quantity: 100,
            lot_number: 'ATOM-001',
            lifecycle_status: 'active'
        })
        .select()
        .single();
    if (lotError) throw lotError;

    console.log(`   Created Lot: ${lot.id} (Qty: 100)`);

    // 2. Test: Move Inventory
    console.log('\n2. Testing atomic_move_inventory...');
    // Get a location (assuming at least one exists, or create one)
    const { data: locations } = await supabase.from('locations').select('id').limit(2);
    const targetLocationId = locations[0]?.id;

    if (targetLocationId) {
        const { data: moveResult, error: moveError } = await supabase.rpc('atomic_move_inventory', {
            p_lot_id: lot.id,
            p_target_location_id: targetLocationId,
            p_reason: 'Automated Test Move'
        });
        if (moveError) {
            console.error('   Move Failed:', moveError);
        } else {
            console.log('   Move Success:', moveResult);
        }
    } else {
        console.warn('   Skipping Move Test: No locations found.');
    }

    // 3. Test: Consume Partial
    console.log('\n3. Testing atomic_consume_inventory (Partial)...');
    const { data: consumePartial, error: consumeError1 } = await supabase.rpc('atomic_consume_inventory', {
        p_lot_id: lot.id,
        p_quantity: 40,
        p_reason_code: 'experiment'
    });

    if (consumeError1) {
        console.error('   Consume Partial Failed:', consumeError1);
    } else {
        console.log('   Consume Partial Success:', consumePartial);
        if (consumePartial.new_quantity !== 60) console.error('   ❌ Mismatch: Expected 60');
    }

    // 4. Test: Consume Excess (Should Fail)
    console.log('\n4. Testing atomic_consume_inventory (Excess)...');
    const { data: consumeExcess, error: consumeError2 } = await supabase.rpc('atomic_consume_inventory', {
        p_lot_id: lot.id,
        p_quantity: 1000,
        p_reason_code: 'experiment'
    });

    if (consumeError2) {
        console.log('   ✅ Excess Consumption correctly failed:', consumeError2.message);
    } else {
        console.error('   ❌ Excess Consumption unexpectedly succeeded:', consumeExcess);
    }

    // 5. Cleanup
    console.log('\n5. Cleanup...');
    await supabase.from('lots').delete().eq('id', lot.id);
    await supabase.from('inventory').delete().eq('id', item.id);
    console.log('   Test data deleted.');
}

verifyAtomicMutations().catch(err => {
    console.error('Unexpected Error:', JSON.stringify(err, null, 2));
    process.exit(1);
});
