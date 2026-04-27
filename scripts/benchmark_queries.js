import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

/**
 * Performance Benchmark Script
 * 
 * Measures query performance for common operations to ensure <500ms target
 */

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

let activeClient = null;

const PERFORMANCE_TARGET_MS = 500;

// ANSI color codes for output
const colors = {
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    reset: '\x1b[0m',
    bold: '\x1b[1m',
};

function formatTime(ms) {
    if (ms < PERFORMANCE_TARGET_MS) {
        return `${colors.green}${ms.toFixed(2)}ms${colors.reset}`;
    } else {
        return `${colors.red}${ms.toFixed(2)}ms${colors.reset}`;
    }
}

async function runQuery(name, query, params = []) {
    const startTime = process.hrtime.bigint();

    try {
        const executor = activeClient ?? pool;
        const result = await executor.query(query, params);
        const duration = Number(process.hrtime.bigint() - startTime) / 1_000_000;

        const status = duration < PERFORMANCE_TARGET_MS ? '✓' : '✗';
        console.log(`${status} ${name.padEnd(50)} ${formatTime(duration)} (${result.rowCount} rows)`);

        return { name, duration, success: true, rowCount: result.rowCount };
    } catch (error) {
        const duration = Number(process.hrtime.bigint() - startTime) / 1_000_000;
        console.log(`✗ ${name.padEnd(50)} ${colors.red}ERROR${colors.reset} ${error.message}`);
        return { name, duration, success: false, error: error.message };
    }
}

async function runExplainQuery(name, query, params = []) {
    try {
        const executor = activeClient ?? pool;
        const result = await executor.query(`EXPLAIN ANALYZE ${query}`, params);
        const plan = result.rows.map(r => r['QUERY PLAN']).join('\n');

        // Extract execution time from plan
        const timeMatch = plan.match(/Execution Time: ([\d.]+) ms/);
        const duration = timeMatch ? parseFloat(timeMatch[1]) : null;

        const status = duration && duration < PERFORMANCE_TARGET_MS ? '✓' : '✗';
        console.log(`${status} ${name.padEnd(50)} ${formatTime(duration || 0)}`);

        if (duration && duration > PERFORMANCE_TARGET_MS) {
            console.log(`${colors.yellow}  Query plan:${colors.reset}`);
            const planLines = plan.split('\n').slice(0, 5); // First 5 lines
            planLines.forEach(line => console.log(`    ${line}`));
        }

        return { name, duration, success: true };
    } catch (error) {
        console.log(`✗ ${name.padEnd(50)} ${colors.red}ERROR${colors.reset} ${error.message}`);
        return { name, duration: 0, success: false, error: error.message };
    }
}

async function benchmarkQueries() {
    console.log(`\n${colors.bold}Database Performance Benchmark${colors.reset}`);
    console.log(`Target: All queries < ${PERFORMANCE_TARGET_MS}ms\n`);

    const results = [];
    const client = await pool.connect();

    try {
        activeClient = client;
        await client.query('SELECT 1');

    // ========================================================
    // SEARCH QUERIES
    // ========================================================
    console.log(`${colors.bold}\n📊 Search Queries${colors.reset}`);

    results.push(await runQuery(
        'Search inventory by name (exact)',
        `SELECT id, name, category, quantity, unit, min_stock, location_id
     FROM public.inventory
     WHERE name = $1 AND deleted_at IS NULL`,
        ['Hydrochloric Acid 1M']
    ));

    results.push(await runQuery(
        'Search inventory by name (LIKE)',
        'SELECT * FROM public.inventory WHERE name ILIKE $1 AND deleted_at IS NULL',
        ['%Acid%']
    ));

    results.push(await runExplainQuery(
        'Search inventory by name (trigram)',
        'SELECT * FROM public.inventory WHERE name % $1 AND deleted_at IS NULL LIMIT 10',
        ['Hydrochloric']
    ));

    results.push(await runQuery(
        'Search lots by lot number',
        `SELECT id, lot_number, item_id, expiry_at
     FROM public.lots
     WHERE lot_number IS NOT NULL
      AND lot_number ILIKE $1
      AND lifecycle_status = 'active'
      AND deleted_at IS NULL
     LIMIT 50`,
        ['%2026%']
    ));

    // ========================================================
    // LOCATION VIEWS
    // ========================================================
    console.log(`${colors.bold}\n📍 Location View Queries${colors.reset}`);

    results.push(await runQuery(
        'Get all lots in a location',
        `SELECT l.*, i.name, i.category 
     FROM public.lots l 
     JOIN public.inventory i ON l.item_id = i.id 
     WHERE l.location_id = (SELECT id FROM public.locations LIMIT 1)`
    ));

    results.push(await runQuery(
        'Get active lots grouped by location',
        `SELECT location_id, COUNT(*) as lot_count, SUM(quantity) as total_quantity
     FROM public.lots 
     WHERE lifecycle_status = 'active' AND deleted_at IS NULL
     GROUP BY location_id`
    ));

    results.push(await runQuery(
        'Get location with inventory details',
        `SELECT loc.name,
            COALESCE(stats.lot_count, 0) as lot_count,
            COALESCE(stats.item_count, 0) as item_count
     FROM public.locations loc
     LEFT JOIN (
       SELECT location_id,
              COUNT(*) as lot_count,
              COUNT(DISTINCT item_id) as item_count
       FROM public.lots
       WHERE lifecycle_status = 'active' AND deleted_at IS NULL
       GROUP BY location_id
     ) stats ON stats.location_id = loc.id
     ORDER BY lot_count DESC`
    ));

    // ========================================================
    // EXPIRY TRACKING
    // ========================================================
    console.log(`${colors.bold}\n⏰ Expiry Tracking Queries${colors.reset}`);

    results.push(await runQuery(
        'Find lots expiring within 30 days',
        `SELECT l.id, l.item_id, l.location_id, l.expiry_at, i.name 
     FROM public.lots l
     JOIN public.inventory i ON l.item_id = i.id
     WHERE l.expiry_at IS NOT NULL 
      AND l.expiry_at < CURRENT_DATE + INTERVAL '30 days'
     AND l.lifecycle_status = 'active' AND l.deleted_at IS NULL
     ORDER BY l.expiry_at ASC
     LIMIT 50`
    ));

    results.push(await runQuery(
        'Items with earliest expiry date',
        `SELECT i.*, i.expiry_date
     FROM public.inventory i
     WHERE i.expiry_date IS NOT NULL AND i.deleted_at IS NULL
     ORDER BY i.expiry_date ASC
     LIMIT 10`
    ));

    // ========================================================
    // LOW STOCK ALERTS
    // ========================================================
    console.log(`${colors.bold}\n⚠️  Low Stock Queries${colors.reset}`);

    results.push(await runQuery(
        'Find low stock items',
        `SELECT * FROM public.inventory 
     WHERE quantity < min_stock AND deleted_at IS NULL AND min_stock > 0
     ORDER BY (quantity / NULLIF(min_stock, 0)) ASC`
    ));

    results.push(await runQuery(
        'Low stock with location details',
        `SELECT i.name, i.quantity, i.min_stock, 
            COUNT(l.id) as lot_count,
            STRING_AGG(DISTINCT loc.name, ', ') as locations
     FROM public.inventory i
     LEFT JOIN public.lots l ON l.item_id = i.id AND l.lifecycle_status = 'active' AND l.deleted_at IS NULL
     LEFT JOIN public.locations loc ON l.location_id = loc.id
     WHERE i.quantity < i.min_stock AND i.deleted_at IS NULL AND i.min_stock > 0
     GROUP BY i.id, i.name, i.quantity, i.min_stock`
    ));

    // ========================================================
    // ACTIVITY LOGS
    // ========================================================
    console.log(`${colors.bold}\n📝 Activity Log Queries${colors.reset}`);

    results.push(await runQuery(
        'Recent activity (last 50)',
        `SELECT id, action, entity_type, entity_id, user_name, reason, timestamp
     FROM public.activity_logs 
     ORDER BY timestamp DESC 
     LIMIT 50`
    ));

    results.push(await runQuery(
        'Activity for specific entity',
        `SELECT * FROM public.activity_logs 
     WHERE entity_type = 'lot' 
     AND entity_id = (SELECT id FROM public.lots LIMIT 1)
     ORDER BY timestamp DESC`
    ));

    results.push(await runQuery(
        'Activity by action type',
        `SELECT action, COUNT(*) as count 
     FROM public.activity_logs 
     GROUP BY action 
     ORDER BY count DESC`
    ));

    // ========================================================
    // WASTE LOGS
    // ========================================================
    console.log(`${colors.bold}\n🗑️  Waste Log Queries${colors.reset}`);

    results.push(await runQuery(
        'Recent waste entries',
        `SELECT id, item_name, disposal_method, quantity, unit, log_date
     FROM public.waste_logs 
     ORDER BY log_date DESC 
     LIMIT 20`
    ));

    results.push(await runQuery(
        'Waste by disposal method',
        `SELECT disposal_method, COUNT(*) as count, 
            SUM(quantity) as total_quantity
     FROM public.waste_logs 
     GROUP BY disposal_method`
    ));

    // ========================================================
    // COMPLEX JOINS
    // ========================================================
    console.log(`${colors.bold}\n🔗 Complex Queries${colors.reset}`);

    results.push(await runQuery(
        'Inventory report (paged)',
        `WITH paged_items AS (
       SELECT id, name, category, quantity, min_stock
       FROM public.inventory
       WHERE deleted_at IS NULL
       ORDER BY name
       LIMIT 100
     )
     SELECT i.name, i.category, i.quantity, i.min_stock,
            COALESCE(l.lot_count, 0) as lot_count,
            l.locations,
            l.earliest_expiry
     FROM paged_items i
     LEFT JOIN LATERAL (
       SELECT COUNT(*) as lot_count,
              STRING_AGG(DISTINCT loc.name, ', ') as locations,
              MIN(l.expiry_at) as earliest_expiry
       FROM public.lots l
       LEFT JOIN public.locations loc ON l.location_id = loc.id
       WHERE l.item_id = i.id
         AND l.lifecycle_status = 'active'
         AND l.deleted_at IS NULL
     ) l ON true
     ORDER BY i.name`
    ));

    results.push(await runExplainQuery(
        'Inventory report (full export, explain)',
        `SELECT i.name, i.category, i.quantity, i.min_stock,
            COALESCE(l.lot_count, 0) as lot_count,
            l.locations,
            l.earliest_expiry
     FROM public.inventory i
     LEFT JOIN (
       SELECT l.item_id,
              COUNT(*) as lot_count,
              STRING_AGG(DISTINCT loc.name, ', ') as locations,
              MIN(l.expiry_at) as earliest_expiry
       FROM public.lots l
       LEFT JOIN public.locations loc ON l.location_id = loc.id
       WHERE l.lifecycle_status = 'active' AND l.deleted_at IS NULL
       GROUP BY l.item_id
     ) l ON l.item_id = i.id
     WHERE i.deleted_at IS NULL
     ORDER BY i.name`
    ));

    results.push(await runQuery(
        'Dashboard summary stats',
        `SELECT inv.total_items,
       lots.active_lots,
       loc.locations,
       inv.low_stock_items,
       lots.expiring_soon
     FROM (
       SELECT COUNT(*) as total_items,
              COUNT(*) FILTER (WHERE quantity < min_stock) as low_stock_items
       FROM public.inventory
       WHERE deleted_at IS NULL
     ) inv
     CROSS JOIN (
       SELECT COUNT(*) as active_lots,
              COUNT(*) FILTER (WHERE expiry_at < CURRENT_DATE + INTERVAL '30 days') as expiring_soon
       FROM public.lots
       WHERE lifecycle_status = 'active' AND deleted_at IS NULL
     ) lots
     CROSS JOIN (
       SELECT COUNT(*) as locations
       FROM public.locations
     ) loc`
    ));

    // ========================================================
    // SUMMARY
    // ========================================================
    console.log(`\n${colors.bold}Performance Summary${colors.reset}`);

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    const passing = successful.filter(r => r.duration < PERFORMANCE_TARGET_MS);
    const slow = successful.filter(r => r.duration >= PERFORMANCE_TARGET_MS);

    console.log(`Total queries: ${results.length}`);
    console.log(`${colors.green}Passing (<${PERFORMANCE_TARGET_MS}ms): ${passing.length}${colors.reset}`);

    if (slow.length > 0) {
        console.log(`${colors.red}Slow (>=${PERFORMANCE_TARGET_MS}ms): ${slow.length}${colors.reset}`);
        slow.forEach(r => {
            console.log(`  - ${r.name}: ${r.duration.toFixed(2)}ms`);
        });
    }

    if (failed.length > 0) {
        console.log(`${colors.red}Failed: ${failed.length}${colors.reset}`);
        failed.forEach(r => {
            console.log(`  - ${r.name}: ${r.error}`);
        });
    }

    const avgDuration = successful.reduce((sum, r) => sum + r.duration, 0) / successful.length;
    console.log(`\nAverage query time: ${formatTime(avgDuration)}`);

    const allPassing = slow.length === 0 && failed.length === 0;
    if (allPassing) {
        console.log(`\n${colors.green}${colors.bold}✓ All queries pass performance target!${colors.reset}`);
    } else {
        console.log(`\n${colors.red}${colors.bold}✗ Some queries need optimization${colors.reset}`);
    }

        return allPassing;
    } finally {
        activeClient = null;
        client.release();
    }
}

// Run benchmarks
async function main() {
    try {
        const allPassing = await benchmarkQueries();
        process.exit(allPassing ? 0 : 1);
    } catch (error) {
        console.error(`${colors.red}Benchmark failed:${colors.reset}`, error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

main();
