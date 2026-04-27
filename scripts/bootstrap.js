import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { checkSafeMode } from './utils/guard.js';

const requiredEnvVars = [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_KEY' // Required for RLS verification tests
];

async function checkSupabaseConnection(url, key) {
    try {
        const supabase = createClient(url, key);
        const { data, error } = await supabase.from('users').select('count', { count: 'exact', head: true });

        if (error) {
            // specific check for "relation does not exist" which means DB is up but empty/unmigrated
            if (error.code === '42P01') {
                console.log('⚠️  Connected to Supabase, but tables are missing.');
                return { connected: true, initialized: false };
            }
            console.error(`❌ Connection failed: ${error.message}`);
            return { connected: false, error };
        }
        return { connected: true, initialized: true };
    } catch (err) {
        console.error(`❌ Connection error: ${err.message}`);
        return { connected: false, error: err };
    }
}

async function main() {
    checkSafeMode('Bootstrap (Reset/Seed)');
    console.log('\n🚀 Starting Project Bootstrap...\n');

    // 1. Validate Env Vars
    console.log('1️⃣  Checking Environment Variables...');
    const missingVars = requiredEnvVars.filter(key => !process.env[key]);

    if (missingVars.length > 0) {
        console.error(`❌ Missing required environment variables: ${missingVars.join(', ')}`);
        console.log('   Please ensure your .env file is correctly configured.');
        process.exit(1);
    }
    console.log('✅ Environment variables present.');

    // 2. Check Supabase Connectivity
    console.log('\n2️⃣  Checking Supabase Connectivity...');
    const url = process.env.VITE_SUPABASE_URL;
    const key = process.env.VITE_SUPABASE_ANON_KEY;

    const status = await checkSupabaseConnection(url, key);

    if (!status.connected) {
        console.error('❌ Could not connect to Supabase.');
        console.log('   Ensure Supabase is running (npx supabase start).');
        process.exit(1);
    }

    // 3. Initialize/Seed DB if needed
    console.log('\n3️⃣  Verifying Database State...');
    if (!status.initialized) {
        console.log('⚠️  Database appears uninitialized. Attempting to set up...');
        try {
            // Check if we can run the setup script
            console.log('   Running scripts/setup_db.js...');
            execSync('node scripts/setup_db.js', { stdio: 'inherit' });
            console.log('✅ Database setup completed.');
        } catch (e) {
            console.error('❌ Database setup failed.');
            process.exit(1);
        }
    } else {
        console.log('✅ Database is initialized and accessible.');
    }

    console.log('\n🎉 Bootstrap Complete! You are ready to develop.');
    console.log('   Try running: npm run dev');
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});
