import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { checkSafeMode } from './utils/guard.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const isLocalDatabaseUrl = (connectionString) => {
    if (!connectionString) return false;

    try {
        const url = new URL(connectionString);
        return ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    } catch {
        return connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    }
};

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocalDatabaseUrl(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false }
});

const colors = {
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
    reset: '\x1b[0m',
    bold: '\x1b[1m',
};

function splitSqlStatements(sql) {
    const statements = [];
    let current = '';
    let index = 0;
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let inLineComment = false;
    let inBlockComment = false;
    let dollarQuoteTag = null;

    while (index < sql.length) {
        const char = sql[index];
        const next = sql[index + 1];

        if (inLineComment) {
            current += char;
            if (char === '\n') {
                inLineComment = false;
            }
            index += 1;
            continue;
        }

        if (inBlockComment) {
            current += char;
            if (char === '*' && next === '/') {
                current += next;
                inBlockComment = false;
                index += 2;
                continue;
            }
            index += 1;
            continue;
        }

        if (dollarQuoteTag) {
            if (sql.startsWith(dollarQuoteTag, index)) {
                current += dollarQuoteTag;
                index += dollarQuoteTag.length;
                dollarQuoteTag = null;
                continue;
            }
            current += char;
            index += 1;
            continue;
        }

        if (inSingleQuote) {
            current += char;
            if (char === "'" && next === "'") {
                current += next;
                index += 2;
                continue;
            }
            if (char === "'") {
                inSingleQuote = false;
            }
            index += 1;
            continue;
        }

        if (inDoubleQuote) {
            current += char;
            if (char === '"') {
                inDoubleQuote = false;
            }
            index += 1;
            continue;
        }

        if (char === '-' && next === '-') {
            current += char + next;
            inLineComment = true;
            index += 2;
            continue;
        }

        if (char === '/' && next === '*') {
            current += char + next;
            inBlockComment = true;
            index += 2;
            continue;
        }

        if (char === "'") {
            current += char;
            inSingleQuote = true;
            index += 1;
            continue;
        }

        if (char === '"') {
            current += char;
            inDoubleQuote = true;
            index += 1;
            continue;
        }

        if (char === '$') {
            const remainder = sql.slice(index);
            const tagMatch = remainder.match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
            if (tagMatch) {
                dollarQuoteTag = tagMatch[0];
                current += dollarQuoteTag;
                index += dollarQuoteTag.length;
                continue;
            }
        }

        if (char === ';') {
            const statement = current.trim();
            if (statement) {
                statements.push(statement);
            }
            current = '';
            index += 1;
            continue;
        }

        current += char;
        index += 1;
    }

    const trailing = current.trim();
    if (trailing) {
        statements.push(trailing);
    }

    return statements;
}

function isDuplicateLikeError(error) {
    return error?.message?.includes('already exists') ||
        error?.message?.includes('duplicate') ||
        error?.code === '42710' ||
        error?.code === '42P07';
}

async function runMigration(client, filePath, fileName) {
    console.log(`\n${colors.cyan}Running: ${fileName}${colors.reset}`);

    const sql = fs.readFileSync(filePath, 'utf8');
    const statements = splitSqlStatements(sql);
    const startTime = Date.now();
    let skippedStatements = 0;

    try {
        for (const statement of statements) {
            try {
                await client.query(statement);
            } catch (error) {
                if (isDuplicateLikeError(error)) {
                    skippedStatements += 1;
                    continue;
                }

                throw error;
            }
        }

        const duration = Date.now() - startTime;
        const suffix = skippedStatements > 0
            ? ` (${skippedStatements}/${statements.length} statements already applied)`
            : '';
        console.log(`${colors.green}OK ${fileName} completed in ${duration}ms${suffix}${colors.reset}`);
        return {
            success: true,
            duration,
            fileName,
            skippedStatements,
            statementCount: statements.length,
        };
    } catch (error) {
        const duration = Date.now() - startTime;
        console.log(`${colors.red}FAIL ${fileName} failed after ${duration}ms${colors.reset}`);
        console.log(`${colors.red}  Error: ${error.message}${colors.reset}`);
        console.log(`${colors.yellow}  Code: ${error.code}${colors.reset}`);

        return { success: false, duration, fileName, error: error.message };
    }
}

async function main() {
    checkSafeMode('Run Migrations');
    const client = await pool.connect();

    try {
        console.log(`${colors.bold}${colors.blue}Database Migration Runner${colors.reset}`);
        console.log(`Database: ${pool.options.connectionString.split('@')[1].split('/')[1]}\n`);

        console.log(`${colors.cyan}Enabling extensions...${colors.reset}`);
        await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
        await client.query('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
        console.log(`${colors.green}OK Extensions enabled${colors.reset}`);

        const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');

        if (!fs.existsSync(migrationsDir)) {
            throw new Error(`Migrations directory not found: ${migrationsDir}`);
        }

        const migrationFiles = fs.readdirSync(migrationsDir)
            .filter((file) => file.endsWith('.sql'))
            .sort();

        console.log(`\n${colors.bold}Found ${migrationFiles.length} migration files${colors.reset}\n`);

        const results = [];

        for (const file of migrationFiles) {
            const filePath = path.join(migrationsDir, file);
            const result = await runMigration(client, filePath, file);
            results.push(result);
        }

        await client.query(`NOTIFY pgrst, 'reload schema'`);

        console.log(`\n${colors.bold}${colors.blue}=======================================${colors.reset}`);
        console.log(`${colors.bold}Migration Summary${colors.reset}`);
        console.log(`${colors.bold}${colors.blue}=======================================${colors.reset}\n`);

        const successful = results.filter((result) => result.success);
        const failed = results.filter((result) => !result.success);

        console.log(`${colors.green}OK Successful: ${successful.length}${colors.reset}`);
        for (const result of successful) {
            const details = result.skippedStatements
                ? `, ${result.skippedStatements}/${result.statementCount} statements already applied`
                : '';
            console.log(`  - ${result.fileName} (${result.duration}ms${details})`);
        }

        if (failed.length > 0) {
            console.log(`\n${colors.red}FAIL Failed: ${failed.length}${colors.reset}`);
            failed.forEach((result) => console.log(`  - ${result.fileName}: ${result.error}`));
        }

        console.log(`\n${colors.bold}Database Status${colors.reset}`);
        const { rows: [counts] } = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM public.inventory) as inventory,
        (SELECT COUNT(*) FROM public.lots) as lots,
        (SELECT COUNT(*) FROM public.locations) as locations,
        (SELECT COUNT(*) FROM public.activity_logs) as activity_logs,
        (SELECT COUNT(*) FROM public.waste_logs) as waste_logs
    `);

        console.log(`  Inventory items: ${counts.inventory}`);
        console.log(`  Lots: ${counts.lots}`);
        console.log(`  Locations: ${counts.locations}`);
        console.log(`  Activity logs: ${counts.activity_logs}`);
        console.log(`  Waste logs: ${counts.waste_logs}`);

        if (failed.length === 0) {
            console.log(`\n${colors.green}${colors.bold}All migrations completed successfully.${colors.reset}\n`);
            process.exit(0);
        }

        console.log(`\n${colors.red}${colors.bold}Some migrations failed.${colors.reset}\n`);
        process.exit(1);
    } catch (error) {
        console.error(`\n${colors.red}${colors.bold}Migration runner failed:${colors.reset}`, error.message);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

main();
