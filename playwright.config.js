import dotenv from 'dotenv';
import { defineConfig } from '@playwright/test';

dotenv.config({ quiet: true });

const e2eHost = process.env.E2E_HOST || '127.0.0.1';
const e2ePort = Number(process.env.E2E_PORT || 5174);
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://${e2eHost}:${e2ePort}`;

export default defineConfig({
    testDir: './tests/e2e',
    timeout: 90_000,
    expect: {
        timeout: 10_000
    },
    use: {
        baseURL,
        headless: true,
        trace: 'retain-on-failure',
        screenshot: 'on',
        video: 'on-first-retry',
    },
    webServer: {
        command: `npm run dev:e2e -- --host ${e2eHost} --port ${e2ePort} --strictPort --force`,
        port: e2ePort,
        reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === '1',
        timeout: 120_000
    }
});
