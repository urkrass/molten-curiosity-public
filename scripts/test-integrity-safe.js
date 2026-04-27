
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function verifyIntegritySafe() {
    console.log('=== Starting SAFE Integrity Verification ===');

    // 1. Inject Test Data (Valid Data)
    console.log('💉 Injecting test data...');
    const { data: testItem, error: insertError } = await supabase
        .from('inventory')
        .insert({
            name: 'Integrity Test Item',
            quantity: 10,
            unit: 'units',
            category: 'reagent',
            location: 'Shelf A'
        })
        .select()
        .single();

    if (insertError) {
        console.error('Failed to inject test data:', insertError);
        return;
    }
    console.log('✓ Injected item:', testItem.id);

    // 2. Add a Temporary Test Check manually
    console.log('🛠️ Registering test check TEST-001...');
    const { error: checkError } = await supabase
        .from('integrity_checks')
        .insert({
            check_name: 'Test Check',
            code: 'TEST-001',
            description: 'Flags the test item to verify pipeline.',
            severity: 'info',
            query: `select id::text, jsonb_build_object('name', name) as details from public.inventory where name = 'Integrity Test Item'`,
            fix_hint: 'Run cleanup script',
            remediation_action: { tool: 'cleanup', args: {} }
        });

    if (checkError) {
        // Ignore duplicate key error if re-running
        if (!checkError.message.includes('duplicate key')) {
            console.error('Failed to register check:', checkError);
            return;
        }
    }

    // 3. Invoke Integrity Check via Admin Action
    console.log('🔎 Running integrity check...');
    // Sign in as admin
    const { data: sessionData } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: localTestPassword
    });

    if (!sessionData.session) {
        console.error('❌ Login failed');
        return;
    }

    const client = createClient(supabaseUrl, "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0", {
        global: { headers: { Authorization: `Bearer ${sessionData.session.access_token}` } }
    });

    const { data, error } = await client.functions.invoke('admin-action', {
        body: { action: 'run_integrity_check' }
    });

    if (error) {
        console.error('❌ Function failed:', error);
        // Try to get error text
        if (error.context && typeof error.context.text === 'function') {
            console.log('Response:', await error.context.text());
        }
    } else {
        console.log('✓ Function returned:', JSON.stringify(data, null, 2));

        // 4. Verify Result
        if (data && data.summary && data.summary.failed > 0 && data.summary.checks['TEST-001']?.status === 'failed') {
            console.log('✅ SUCCESS: TEST-001 caught the test item!');
        } else {
            console.error('❌ FAILURE: Test item was NOT caught.');
        }

        // 5. Cleanup
        await supabase.from('inventory').delete().eq('id', testItem.id);
        await supabase.from('integrity_checks').delete().eq('code', 'TEST-001');
        console.log('🧹 Cleanup done.');
    }
}

verifyIntegritySafe();
