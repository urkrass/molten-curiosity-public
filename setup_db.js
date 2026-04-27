import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

/**
 * Database Setup Script
 * 
 * This script:
 * 1. Connects to the database
 * 2. Runs all SQL migrations in order from supabase/migrations/
 * 3. Creates a working development environment with seed data
 */

let pool;

try {
    const connString = process.env.DATABASE_URL;
    if (!connString) throw new Error("DATABASE_URL is missing in .env");

    // Test URL parsing
    new URL(connString);

    const isLocal = connString.includes('localhost') || connString.includes('127.0.0.1');

    pool = new Pool({
        connectionString: connString,
        ssl: isLocal ? false : { rejectUnauthorized: false }
    });
} catch (err) {
    console.error("❌ Configuration Error:", err.message);
    if (err.code === 'ERR_INVALID_URL' || err.message.includes('Invalid URL')) {
        console.error("💡 Hint: Check .env for special characters (like '@' or '#'). These must be URL-encoded (e.g., '@' -> '%40').");
    }
    process.exit(1);
}

/**
 * Run all SQL migration files in order
 */
async function runMigrations(client) {
    const migrationsDir = path.join(__dirname, 'supabase', 'migrations');

    if (!fs.existsSync(migrationsDir)) {
        console.warn(`⚠️  Migrations directory not found: ${migrationsDir}`);
        return;
    }

    const migrationFiles = fs.readdirSync(migrationsDir)
        .filter(file => file.endsWith('.sql'))
        .sort(); // Alphabetical order (01_, 02_, etc.)

    console.log(`🗄️  Running ${migrationFiles.length} migrations...`);

    for (const file of migrationFiles) {
        if (file === '07_large_seed_data.sql' && process.env.FORCE_SEED !== 'true') {
            const { rowCount } = await client.query('SELECT 1 FROM public.inventory LIMIT 1');
            if (rowCount > 0) {
                console.log(`  ⊙ ${file} skipped (seed data exists)`);
                continue;
            }
        }

        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');

        try {
            console.log(`  ▶ ${file}...`);
            await client.query(sql);
            console.log(`  ✓ ${file} completed`);
        } catch (error) {
            // Some migrations may fail if already applied (idempotency)
            if (error.message.includes('already exists') ||
                error.message.includes('duplicate') ||
                error.message.includes('does not exist')) {
                console.log(`  ⊙ ${file} skipped (already applied)`);
            } else {
                console.error(`  ✗ ${file} failed:`, error.message);
                throw error;
            }
        }
    }

    console.log('✅ Migrations complete');
}

/**
 * Verify database is ready
 */
async function verifyDatabase(client) {
    console.log('🔍 Verifying database setup...');

    const requiredTables = [
        'profiles',
        'locations',
        'inventory',
        'lots',
        'sds_docs',
        'activity_logs',
        'waste_logs'
    ];

    for (const table of requiredTables) {
        const { rowCount } = await client.query(
            `SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1`,
            [table]
        );

        if (rowCount === 0) {
            throw new Error(`Required table '${table}' not found`);
        }
    }

    console.log(`✓ All required tables exist`);

    // Count records
    const { rows: [{ inventory_count, lots_count, locations_count }] } = await client.query(`
    SELECT 
      (SELECT COUNT(*) FROM public.inventory) as inventory_count,
      (SELECT COUNT(*) FROM public.lots) as lots_count,
      (SELECT COUNT(*) FROM public.locations) as locations_count
  `);

    console.log(`  📦 Inventory items: ${inventory_count}`);
    console.log(`  📍 Locations: ${locations_count}`);
    console.log(`  🏷️  Lots: ${lots_count}`);
}

/**
 * Main setup function
 */
async function setup() {
    const client = await pool.connect();

    try {
        console.log("🔌 Connected to Database");
        console.log("📍 Database:", pool.options.connectionString.split('@')[1].split('/')[1]);

        // Enable extensions (must be done before migrations)
        console.log('\n🔧 Enabling extensions...');
        await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
        await client.query('CREATE EXTENSION IF NOT EXISTS "pg_trgm"'); // For text search
        console.log('✓ Extensions enabled');

        // Run migrations
        console.log('');
        await runMigrations(client);

        // Verify setup
        console.log('');
        await verifyDatabase(client);

        console.log('\n📊 Updating planner statistics...');
        try {
            await client.query('ANALYZE public.inventory');
            await client.query('ANALYZE public.lots');
            await client.query('ANALYZE public.activity_logs');
            await client.query('ANALYZE public.waste_logs');
            await client.query('ANALYZE public.locations');
            console.log('✓ Statistics updated');
        } catch (error) {
            console.warn('⚠️  ANALYZE skipped:', error.message);
        }

        console.log("\n✅ Database setup complete!");
        console.log("\n💡 Next steps:");
        console.log("   - Run 'npm run dev' to start the development server");
        console.log("   - Run 'node scripts/benchmark_queries.js' to test performance");
        console.log("   - Run 'npm test tests/rls_verification.test.js' to verify RLS policies");

    } catch (err) {
        console.error("\n❌ Setup failed:", err.message);
        console.error("\n📝 Error details:", err);
        process.exit(1);
    } finally {
        if (client) client.release();
        await pool.end();
    }
}

// Run setup
setup();
