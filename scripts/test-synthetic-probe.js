
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(supabaseUrl, anonKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function testSynthetic() {
    console.log('Logging in as admin...');
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: localTestPassword
    });

    if (loginError) {
        console.error('Login failed:', loginError);
        return;
    }

    console.log('Invoking admin-action: synthetic_probe...');

    const { data, error } = await supabase.functions.invoke('admin-action', {
        body: { action: 'synthetic_probe' }
    });

    if (error) {
        console.error('Function invocation failed!');
        if (error.context && typeof error.context.json === 'function') {
            try {
                // Clone response because it might be locked? No, usually fine.
                const body = await error.context.json();
                console.error('Error Body:', JSON.stringify(body, null, 2));
            } catch (e) {
                console.error('Could not parse error body:', e);
                // Try text
                try {
                    const text = await error.context.text();
                    console.error('Error Text:', text);
                } catch (e2) { }
            }
        } else {
            console.error('Error details:', error);
        }
    } else {
        console.log('Function returned:', JSON.stringify(data, null, 2));

        if (data.runId) {
            console.log(`Verifying Run ID: ${data.runId} in DB...`);
            const { data: dbRun, error: dbError } = await supabase
                .from('synthetic_runs')
                .select('*, synthetic_steps(*)')
                .eq('id', data.runId)
                .single();

            if (dbError) {
                console.error('❌ DB Verification Failed:', dbError.message);
            } else {
                console.log('✅ DB Verification Passed!');
                console.log('Run Status:', dbRun.status);
                console.log('Steps:', dbRun.synthetic_steps.map(s => `${s.step_name}: ${s.status}`).join(', '));
            }
        }
    }
}

testSynthetic();
