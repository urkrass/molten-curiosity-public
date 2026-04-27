
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(supabaseUrl, anonKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function testFunction() {
    console.log('Logging in as admin...');
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: localTestPassword
    });

    if (loginError) {
        console.error('Login failed:', loginError);
        return;
    }

    console.log('Invoking admin-action: run_health_check...');

    // We can use supabase.functions.invoke or just fetch
    const { data, error } = await supabase.functions.invoke('admin-action', {
        body: { action: 'run_health_check' }
    });

    if (error) {
        console.error('Function invocation failed:', error);
        if (error instanceof Error && error.message.includes('Relay Error')) {
            console.error('Hint: Docker/Edge Runtime might not be running properly.');
        }
    } else {
        console.log('Function returned:', JSON.stringify(data, null, 2));
    }
}

testFunction();
