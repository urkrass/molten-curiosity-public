
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function verifyIntegrity() {
    console.log('=== Starting Integrity Verification ===');

    // 1. Inject Bad Data (Negative Inventory)
    console.log('💉 Injecting bad data...');
    const { data: badItem, error: insertError } = await supabase
        .from('inventory')
        .insert({
            name: 'Corrupted Antimatter',
            quantity: -5,
            unit: 'grams',
            category: 'reagent',
            status: 'available',
            location: 'Shelf A'
        })
        .select()
        .single();

    if (insertError) {
        console.error('Failed to inject bad data (maybe ID mismatch?):', insertError);
        // Try simple insert if FKs fail, assume schema allows some flexibility or we need valid IDs
        // For now, let's assume we need to be careful. If this fails, we might need to fetch a valid location first.
    } else {
        console.log('✓ Injected item:', badItem.id);
    }

    // 2. Invoke Integrity Check
    console.log('🔎 Running integrity check...');
    // Login as admin for the invocation context (mocking the client call)
    const { data: { users } } = await supabase.auth.admin.listUsers();
    const admin = users.find(u => u.email === 'admin@example.com');
    if (!admin) {
        console.error('❌ Admin user not found! Did you restore users?');
        return;
    }

    // We can use the service client to invoke functionality, but to test RLS we should simulate properly.
    // For now, let's use the function invoke directly.
    const { data: result, error: invokeError } = await supabase.functions.invoke('admin-action', {
        body: { action: 'run_integrity_check' },
        headers: { Authorization: `Bearer ${serviceKey}` } // Use service key to bypass user auth for this specific test script if needed, OR sign in.
        // Actually, the function checks for "admin role". Service key usually bypasses RLS but the function code checks profile.
        // Let's rely on the function's internal check. wait, the function checks `user.id`.
        // We need to pass a valid user JWT. 
    });

    // Simpler: Just sign in as admin and use that client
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
    } else {
        console.log('✓ Function returned:', JSON.stringify(data, null, 2));

        // 3. Verify Result Content
        if (data.summary.failed > 0 && data.summary.checks['INV-001'].status === 'failed') {
            console.log('✅ SUCCESS: "Corrupted Antimatter" was caught by INV-001!');
        } else {
            console.error('❌ FAILURE: Bad data was NOT caught.');
        }

        // 4. Verify Database Persistence
        const { data: violations } = await supabase.from('integrity_violations').select('*');
        console.log('Start verify database persistence');
        console.log('Persistence check:', violations.length > 0 ? `✅ Saved ${violations.length} violations` : '❌ No violations saved');
    }
}

verifyIntegrity();
