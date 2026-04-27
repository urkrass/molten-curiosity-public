
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const supabase = createClient(supabaseUrl, serviceKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it before creating local RLS test users.');
    process.exit(1);
}

const USERS = [
    { email: 'admin@example.com', password: localTestPassword, role: 'admin', name: 'Local Admin' },
    { email: 'student@example.com', password: localTestPassword, role: 'student', name: 'Test Student' },
    { email: 'lab_tech@example.com', password: localTestPassword, role: 'lab_tech', name: 'Test LabTech' }
];

async function setupUsers() {
    console.log('👥 Setting up RLS Test Users...');

    for (const u of USERS) {
        // 1. Check if user exists
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const existing = users.find(user => user.email === u.email);

        let userId;

        if (!existing) {
            console.log(`Creating ${u.role}: ${u.email}...`);
            const { data, error } = await supabase.auth.admin.createUser({
                email: u.email,
                password: u.password,
                email_confirm: true,
                user_metadata: { role: u.role, full_name: u.name }
            });
            if (error) {
                console.error(`❌ Failed to create ${u.email}:`, error.message);
                continue;
            }
            userId = data.user.id;
        } else {
            console.log(`✅ User exists: ${u.email}`);
            userId = existing.id;
            // Update password just in case
            await supabase.auth.admin.updateUserById(userId, { password: u.password });
        }

        // 2. Enforce Profile Role (The Source of Truth for RLS)
        // Some triggers might have created it, but we validite it.
        const { data: profile, error: profileErr } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (profile) {
            if (profile.role !== u.role) {
                console.log(`   🔸 Updating role from ${profile.role} -> ${u.role}`);
                await supabase.from('profiles').update({ role: u.role }).eq('id', userId);
            }
        } else {
            console.log(`   🔸 Creating missing profile for ${u.role}`);
            await supabase.from('profiles').insert({
                id: userId,
                email: u.email,
                role: u.role,
                full_name: u.name
            });
        }
    }
    console.log('🎉 Users setup complete.');
}

setupUsers();
