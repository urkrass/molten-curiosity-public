
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);

async function createProfile() {
    console.log('Fetching admin user ID...');

    // Get user by email from Auth API
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
        console.error('Failed to list users:', listError);
        return;
    }

    const adminUser = users.find(u => u.email === 'admin@example.com');

    if (!adminUser) {
        console.error('User admin@example.com not found! Run manage-users.js first.');
        return;
    }

    const userId = adminUser.id;
    console.log('Found Admin ID:', userId);

    console.log('Creating/Updating admin profile...');

    const { data, error } = await supabase
        .from('profiles')
        .upsert({
            id: userId,
            full_name: 'Local Admin',
            role: 'admin',
            email: 'admin@example.com' // Ensure email is in profile too if schema requires
        })
        .select();

    if (error) {
        console.error('Upsert failed:', error);
    } else {
        console.log('✓ Profile configured:', data);
    }
}

createProfile();
