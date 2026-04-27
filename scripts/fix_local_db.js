import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Client } = pg;

// Local Supabase DB Default Credentials
const connectionString = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

const FILES_TO_APPLY = [
    '30_migration_helper.sql',
    '20260205000005_blessed_ops.sql'
];

async function main() {
    console.log('🔧 Fixing Local DB state...');
    const client = new Client({ connectionString });

    try {
        await client.connect();

        for (const file of FILES_TO_APPLY) {
            const filePath = path.join(__dirname, '../supabase/migrations', file);
            const sql = fs.readFileSync(filePath, 'utf8');

            console.log(`▶ Applying ${file}...`);
            await client.query(sql);
            console.log(`✅ Applied ${file}`);

            // Optional: Insert into schema_migrations if table exists
            // This table usually has columns: version (text), statements (text[]?), name (text)?
            // Supabase schema_migrations schema varies. Usually just `version`.
            // Let's try to insert safely.
            const version = file.split('_')[0]; // '30' or '2026...'

            try {
                await client.query(`
                    INSERT INTO supabase_migrations.schema_migrations (version) 
                    VALUES ($1) 
                    ON CONFLICT (version) DO NOTHING
                `, [version]);
                console.log(`   Registered version ${version}`);
            } catch (e) {
                console.warn(`   Could not register version (Table might not exist?): ${e.message}`);
            }
        }

    } catch (e) {
        console.error('❌ Failed:', e.message);
        process.exit(1);
    } finally {
        await client.end();
    }
}

main();
