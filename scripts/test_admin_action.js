
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, anonKey);
const e2eUserPassword = process.env.E2E_USER_PASSWORD;

if (!e2eUserPassword) {
    console.error('❌ Missing E2E_USER_PASSWORD in .env');
    process.exit(1);
}

async function testAdminAction() {
    console.log('🧪 Testing Admin Action (Edge Function)...');

    // 1. Login as Admin
    console.log('🔑 Logging in as admin...');
    const { data: { session }, error: loginError } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: e2eUserPassword
    });

    if (loginError) {
        console.error('❌ Login failed:', loginError.message);
        return;
    }

    const token = session.access_token;

    // 2. Invoke 'run_integrity_check'
    console.log('🚀 Invoking run_integrity_check...');
    const { data, error } = await supabase.functions.invoke('admin-action', {
        body: { action: 'run_integrity_check' },
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (error) {
        console.error('❌ Invoke failed:', error);
        if (error.context) console.error('Context:', await error.context.text());
        return;
    }

    console.log('✅ Response:', JSON.stringify(data, null, 2));
}

testAdminAction().catch(console.error);
