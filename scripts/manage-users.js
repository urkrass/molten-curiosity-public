
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
// This matches the key we found in status.json earlier
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it before creating local users.');
    process.exit(1);
}

async function main() {
    console.log('Listing users...');

    const { data: { users }, error } = await supabase.auth.admin.listUsers();

    if (error) {
        console.error('Error fetching users:', error);
        return;
    }

    if (users.length === 0) {
        console.log('No users found! Creating default admin...');
        const email = 'admin@example.com';
        const password = localTestPassword;

        const { data, error: createError } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { role: 'admin', full_name: 'Local Admin' }
        });

        if (createError) {
            console.error('Failed to create user:', createError);
        } else {
            console.log(`\nCreated User:\nEmail: ${email}\nPassword: ${password}`);
            console.log('User ID:', data.user.id);

            // Also ensure profile exists if you have a profiles table trigger, 
            // but usually auth.users Insert triggers public.profiles Insert.
            // Let's check profiles just in case.
            const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
            console.log('Profile created:', profile ? 'YES' : 'NO');
        }
    } else {
        console.log(`\nFound ${users.length} users:`);
        users.forEach(u => {
            console.log(`- ${u.email} (ID: ${u.id})`);
        });
    }
}

main();
