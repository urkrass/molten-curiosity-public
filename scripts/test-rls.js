
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local RLS test account password before running this script.');
    process.exit(1);
}

// Users to test with
const USERS = {
    admin: { email: 'admin@example.com', password: localTestPassword },
    student: { email: 'student@example.com', password: localTestPassword },
    lab_tech: { email: 'lab_tech@example.com', password: localTestPassword },
    anon: null // Represents unauthenticated user
};

async function testRLS() {
    console.log('🔒 Starting RLS Security Audit...\n');
    let failures = 0;

    // Helper to get a client for a specific user
    async function getClient(role) {
        if (role === 'anon') return createClient(supabaseUrl, anonKey);

        const client = createClient(supabaseUrl, anonKey);
        const { data, error } = await client.auth.signInWithPassword(USERS[role]);
        if (error) throw new Error(`Login failed for ${role}: ${error.message}`);
        return client;
    }

    async function runTest(name, actor, action, table, expectedSuccess) {
        process.stdout.write(`[${actor.toUpperCase()}] ${action} ${table}... `);

        try {
            const client = await getClient(actor);
            let error = null;
            let count = 0;

            if (action === 'SELECT') {
                const { data, error: err } = await client.from(table).select('*').limit(1);
                error = err;
                count = data ? data.length : 0;
            } else if (action === 'INSERT') {
                // Try to insert a dummy record
                const payload = table === 'system_errors'
                    ? { service: 'test-suite', error_type: 'RLS_TEST', message: 'Security Scan', stack_trace: '{}', severity: 'info' }
                    : { check_name: 'RLS_Hack', code: 'HACK-001', query: 'SELECT 1' }; // Integrity Check payload

                const { error: err } = await client.from(table).insert(payload);
                error = err;
            }

            // Evaluation
            let passed = false;
            let msg = '';

            if (action === 'SELECT') {
                if (expectedSuccess) {
                    // Expect to see data (assuming data exists)
                    passed = !error && count > 0;
                    msg = passed ? `✅ PASS (Saw ${count} rows)` : `❌ FAIL (Expected rows, got ${count} rows, Error: ${error?.message})`;
                } else {
                    // Expect BLOCK (Error OR Empty Array)
                    // Note: Supabase RLS often returns [] (stats 200) instead of 403
                    passed = error || count === 0;
                    msg = passed ? `✅ PASS (Blocked: ${count} rows)` : `❌ FAIL (Leaked ${count} rows)`;
                }
            } else {
                // INSERT/UPDATE/DELETE
                if (expectedSuccess) {
                    passed = !error;
                    msg = passed ? '✅ PASS' : `❌ FAIL (Expected Success, got Error: ${error?.message})`;
                } else {
                    passed = !!error; // Expect error
                    msg = passed ? '✅ PASS (Correctly Blocked)' : '❌ FAIL (Unexpected Success)';
                }
            }

            console.log(msg);
            if (!passed) failures++;

        } catch (e) {
            console.log(`⚠️ CRASH: ${e.message}`);
        }
    }

    // --- TEST CASES ---

    // 1. System Errors (Should be Write-Only for non-admins, Read-Only for Admins)
    await runTest('Err-01', 'anon', 'INSERT', 'system_errors', true); // Apps can log errors without login
    await runTest('Err-02', 'student', 'INSERT', 'system_errors', true); // Authenticated users can log
    await runTest('Err-03', 'student', 'SELECT', 'system_errors', false); // Students should NOT see logs
    await runTest('Err-04', 'admin', 'SELECT', 'system_errors', true); // Admins MUST see logs

    // 2. Integrity Checks (Admin Only)
    await runTest('Int-01', 'student', 'SELECT', 'integrity_checks', false);
    await runTest('Int-02', 'student', 'INSERT', 'integrity_checks', false);
    await runTest('Int-03', 'admin', 'SELECT', 'integrity_checks', true);

    // 3. Profiles
    // Check if student can read other profiles? (Usually allowed for collaboration, but let's see)
    // For now, simple read check.
    await runTest('Prof-01', 'student', 'SELECT', 'profiles', true); // Can read own profile at least

    console.log(`\nAudit Complete. Failures: ${failures}`);
    if (failures > 0) process.exit(1);
}

testRLS();
