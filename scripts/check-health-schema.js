
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function checkSchema() {
    console.log('Checking if public.profile_role function exists...');

    // We can't easily query pg_proc via postgrest unless we have a helper, 
    // but we can try to CALL it and see if it errors, or check rpc.
    // Actually, asking via SQL is best if we had raw access.
    // Instead, let's try to query the table using the function in a policy? 
    // No, easiest is to just see if we can use it in a query? 
    // No, client can't invoke random sql functions in select.

    // Let's use the 'rpc' interface if the function is exposed? 
    // It's likely not exposed to API.

    // Alternative: Check if we can SELECT from health_snapshots using a regular user (admin).
    // If getting 500 error, it might be the function missing.

    // Let's try to login as admin and select.
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: localTestPassword
    });

    if (loginError) {
        console.error('Login failed:', loginError);
        return;
    }

    console.log('Logged in as admin. Querying health_snapshots...');

    const userClient = createClient(supabaseUrl, "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0", {
        global: { headers: { Authorization: `Bearer ${session.access_token}` } }
    });

    const { data, error } = await userClient.from('health_snapshots').select('*').limit(5);

    if (error) {
        console.error('Query failed:', error);
        if (error.code === '42883') {
            console.error('Likely missing function (undefined function)!');
        }
    } else {
        console.log('Query successful. Rows:', data?.length);
        console.log('Data:', data);
    }
}

checkSchema();
