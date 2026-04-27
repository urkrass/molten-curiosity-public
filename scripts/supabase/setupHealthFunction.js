import { spawnSync } from 'node:child_process';
import dotenv from 'dotenv';

dotenv.config();

const getProjectRef = () => {
    if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
    const url = process.env.VITE_SUPABASE_URL || '';
    const match = url.match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
    return match ? match[1] : null;
};

const required = {
    SUPABASE_ACCESS_TOKEN: process.env.SUPABASE_ACCESS_TOKEN,
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
};

const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

if (missing.length) {
    console.error(`Missing required env vars: ${missing.join(', ')}`);
    process.exit(1);
}

const projectRef = getProjectRef();
if (!projectRef) {
    console.error('Unable to determine project ref. Set SUPABASE_PROJECT_REF or VITE_SUPABASE_URL.');
    process.exit(1);
}

const npmCommand = 'npm';

const run = (args) => {
    const result = spawnSync(npmCommand, ['exec', '--', 'supabase', ...args], {
        stdio: 'inherit',
        shell: process.platform === 'win32',
        env: {
            ...process.env,
            SUPABASE_ACCESS_TOKEN: required.SUPABASE_ACCESS_TOKEN
        }
    });
    if (result.error) {
        console.error(result.error.message);
        process.exit(1);
    }
    if (result.status !== 0) {
        process.exit(result.status || 1);
    }
};

const bucket = process.env.VITE_HEALTH_STORAGE_BUCKET || 'health-probes';
const path = process.env.VITE_HEALTH_STORAGE_PATH || 'health/heartbeat.txt';

run(['link', '--project-ref', projectRef]);
run([
    'secrets',
    'set',
    '--project-ref',
    projectRef,
    `SERVICE_ROLE_KEY=${required.SERVICE_ROLE_KEY}`,
    `HEALTH_STORAGE_BUCKET=${bucket}`,
    `HEALTH_STORAGE_PATH=${path}`,
    'HEALTH_PROBE_ENFORCE_ADMIN=false'
]);
run(['functions', 'deploy', 'health-storage-probe', '--project-ref', projectRef]);

console.log('Health storage probe function deployed and secrets configured.');
