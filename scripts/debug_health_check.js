
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Try resolving .env relative to this file
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!anonKey) {
    console.error('❌ Missing VITE_SUPABASE_ANON_KEY in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, anonKey);
const e2eUserPassword = process.env.E2E_USER_PASSWORD;

if (!e2eUserPassword) {
    console.error('❌ Missing E2E_USER_PASSWORD in .env');
    process.exit(1);
}

async function debugHealthCheck() {
    console.log('🧪 Debugging Health Check (Edge Function)...');
    console.log(`URL: ${supabaseUrl}`);

    // 1. Login as Admin
    console.log('🔑 Logging in as admin...');
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
        email: process.env.E2E_USER_EMAIL || 'admin@example.com',
        password: e2eUserPassword
    });

    if (loginError) {
        console.error('❌ Login failed:', loginError.message);
        return;
    }

    if (!session) {
        console.error('❌ No session created.');
        return;
    }

    const token = session.access_token;
    console.log('✅ Logged in.');

    // 2. Invoke 'run_health_check'
    console.log('🚀 Invoking run_health_check...');

    try {
        const { data, error } = await supabase.functions.invoke('admin-action', {
            body: { action: 'run_health_check', payload: {} },
            headers: {
                Authorization: `Bearer ${token}` // Ensure explicit Bearer
            }
        });

        if (error) {
            console.error('❌ Invoke failed:', error);
            // Try to extract raw text if possible (Supabase client might wrap it)
            if (error && typeof error === 'object') {
                console.error('Error Details:', JSON.stringify(error, null, 2));
            }
            return;
        }

        console.log('✅ Response:', JSON.stringify(data, null, 2));

    } catch (e) {
        console.error('💥 Crash invoking function:', e);
    }
}

debugHealthCheck().catch(console.error);
