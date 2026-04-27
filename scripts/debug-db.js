
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

// Load env
const envPath = path.resolve(process.cwd(), '.env');
const envConfig = dotenv.parse(fs.readFileSync(envPath));

const supabaseUrl = 'http://127.0.0.1:54321';
// Hardcoded from status.json to bypass encoding hell
const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

console.log('Connecting to:', supabaseUrl);

runChecks(supabaseUrl, serviceKey);

async function runChecks(url, key) {
    const supabase = createClient(url, key);

    console.log('\n--- Checking system_errors table ---');
    const { count, error: countError } = await supabase
        .from('system_errors')
        .select('*', { count: 'exact', head: true });

    if (countError) {
        console.error('QUERY FAILED:', countError);
    } else {
        console.log(`Row Count: ${count}`);
    }

    const { data, error } = await supabase
        .from('system_errors')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

    if (error) {
        console.error('SELECT FAILED:', error);
    } else {
        console.log('Recent Rows:', JSON.stringify(data, null, 2));
    }

    console.log('\n--- Testing INSERT ---');
    const { data: insData, error: insError } = await supabase
        .from('system_errors')
        .insert({
            service: 'debug-script',
            message: 'Direct insertion test from node script',
            severity: 'info',
            error_type: 'DebugScript'
        })
        .select();

    if (insError) {
        console.error('INSERT FAILED:', insError);
    } else {
        console.log('INSERT SUCCESS:', insData);
    }
}
