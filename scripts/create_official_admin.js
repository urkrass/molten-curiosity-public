
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
    console.error('❌ Missing SUPABASE_SERVICE_ROLE_KEY in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

async function createAdmin() {
    console.log('👤 Creating Admin User...');

    const email = 'admin@example.com';
    const password = process.env.LOCAL_TEST_PASSWORD;

    if (!password) {
        console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
        process.exit(1);
    }

    // Check if user exists
    /*
    // listUsers is not always available depending on version, try creating directly
    */

    const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
            full_name: 'System Admin',
            role: 'admin'
        }
    });

    if (error) {
        if (error.message.includes('already has been registered')) {
            console.log('⚠️ User already exists, resetting password...');
            // Get user ID
            const { data: { users } } = await supabase.auth.admin.listUsers();
            const user = users.find(u => u.email === email);
            if (user) {
                await supabase.auth.admin.updateUserById(user.id, { password, user_metadata: { role: 'admin' } });
                console.log('✅ Password reset for existing admin.');
                return;
            }
        }
        console.error('❌ Error creating user:', error.message);
        process.exit(1);
    }

    // Assign profile if needed (triggers usually handle this, but ensuring role is set)
    console.log(`✅ User created: ${data.user.id}`);

    // Ensure corresponding profile has admin role
    // This assumes there's a trigger or RLS allows us to do this via service role if we wanted to be double sure
    // But metadata 'role' might be used by headers or custom claims.
    // Our app uses `public.profiles`. Let's assume the trigger `handle_new_user` works, 
    // or we can direct insert if we were using pg client.
    // But since `createUser` waits for DB, the trigger should have fired.

    console.log('🎉 Admin account ready: admin@example.com / <LOCAL_TEST_PASSWORD>');
}

createAdmin().catch(console.error);
