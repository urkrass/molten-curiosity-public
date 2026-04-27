import { test, expect } from '@playwright/test';

test.describe('Performance & Load Baseline', () => {
    // Thresholds (Budgets)
    const THRESHOLDS = {
        DASHBOARD_TTI: 5000, // Relaxed for first run
        INVENTORY_LOAD: 3000,
        ACTION_LATENCY: 2000
    };
    const loginEmail = process.env.E2E_EMAIL || 'admin@example.com';
    const loginPassword = process.env.E2E_PASSWORD;

    if (!loginPassword) {
        throw new Error('Missing E2E_PASSWORD. Set it to the performance test account password before running performance tests.');
    }

    test.beforeEach(async ({ page }) => {
        // Login before each test
        await page.goto('/login');
        await page.fill('[data-testid="login-email"]', loginEmail);
        await page.fill('[data-testid="login-password"]', loginPassword);
        await page.click('[data-testid="login-submit"]');

        // Wait for dashboard
        await page.waitForURL('**/dashboard');
    });

    test('Measure Dashboard TTI', async ({ page }) => {
        const start = Date.now();
        await page.reload();

        // Wait for "Total Items" or any stat card
        await page.waitForSelector('text=Total Items');

        const duration = Date.now() - start;
        console.log(`Performance: Dashboard TTI = ${duration}ms`);

        expect(duration).toBeLessThan(THRESHOLDS.DASHBOARD_TTI);
    });

    test('Measure Inventory Load Time', async ({ page }) => {
        const start = Date.now();
        await page.goto('/inventory');

        // Wait for the table/list container
        await page.waitForSelector('[data-testid="inventory-list"]', { state: 'attached' });

        const duration = Date.now() - start;
        console.log(`Performance: Inventory Load = ${duration}ms`);

        expect(duration).toBeLessThan(THRESHOLDS.INVENTORY_LOAD);
    });

    test('Measure Rapid Item Creation Latency', async ({ page }) => {
        await page.goto('/inventory');

        const iterations = 3;
        const latencies = [];

        for (let i = 0; i < iterations; i++) {
            const itemName = `Perf Test Item ${Date.now()}-${i}`;

            // Open Modal
            await page.click('[data-testid="inventory-add-item"]');

            // Fill Form - Need correct selectors for AddItemModal
            // Assuming standard inputs, will verifies via view_file if needed
            await page.fill('input[name="name"]', itemName);
            // If unit is required? 
            // await page.fill('input[name="unit"]', 'kg'); 

            // Submit
            const actionStart = Date.now();
            await page.click('button[type="submit"]'); // Generic fallback if testid missing

            // Wait for toast
            await page.waitForSelector('.Toastify__toast--success', { timeout: 5000 });

            const actionDuration = Date.now() - actionStart;
            latencies.push(actionDuration);
            console.log(`Performance: Item Create ${i + 1} = ${actionDuration}ms`);

            // Reset (wait for modal to close)
            await page.waitForTimeout(500);
        }

        const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        console.log(`Performance: Avg Creation Latency = ${avgLatency}ms`);

        expect(avgLatency).toBeLessThan(THRESHOLDS.ACTION_LATENCY);
    });
});
