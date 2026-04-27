
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, serviceKey);

async function fixIntegrityCheck() {
    console.log('🔧 Fixing invalid integrity check INV-002...');

    const correctQuery = `select id::text, jsonb_build_object('item_id', item_id, 'lot_number', lot_number) as details from public.lots where item_id not in (select id from public.inventory)`;

    const { error } = await supabase
        .from('integrity_checks')
        .update({ query: correctQuery })
        .eq('code', 'INV-002');

    if (error) {
        console.error('❌ Update failed:', error);
    } else {
        console.log('✅ Updated INV-002 query to use "lots" table.');
    }
}

fixIntegrityCheck().catch(console.error);
