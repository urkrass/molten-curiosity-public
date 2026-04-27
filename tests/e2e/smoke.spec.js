import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const adminSupabase = process.env.VITE_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    : null;

const ensureTrainingComplete = async (email, moduleSlugs) => {
    if (!adminSupabase) return;

    const { data: profile, error: profileError } = await adminSupabase
        .from('profiles')
        .select('id')
        .eq('email', email)
        .single();
    if (profileError || !profile?.id) throw profileError || new Error(`Profile not found for ${email}`);

    const { data: modules, error: moduleError } = await adminSupabase
        .from('training_modules')
        .select('id, slug')
        .in('slug', moduleSlugs);
    if (moduleError) throw moduleError;

    const now = new Date();
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 365);

    const rows = (modules || []).map((module) => ({
        user_id: profile.id,
        module_id: module.id,
        completed_at: now.toISOString(),
        expires_at: expires.toISOString()
    }));

    if (rows.length > 0) {
        const { error } = await adminSupabase
            .from('training_completions')
            .upsert(rows, { onConflict: 'user_id,module_id' });
        if (error) throw error;
    }
};

test.describe('Critical Workflows Smoke Suite', () => {
    // Shared state
    const timestamp = Date.now();
    const runCode = timestamp.toString(36).slice(-5).toUpperCase();
    const chemicalName = `${runCode} Test Chemical ${timestamp}`;
    const targetLocationName = 'Flammables Cabinet'; // Assuming this exists in seed data
    const loginEmail = process.env.E2E_USER_EMAIL || process.env.E2E_EMAIL || 'master-admin@example.com';
    const loginPassword = process.env.E2E_USER_PASSWORD || process.env.E2E_PASSWORD;
    let itemId;

    if (!loginPassword) {
        throw new Error('Missing E2E_USER_PASSWORD or E2E_PASSWORD. Set one to the test account password before running smoke tests.');
    }

    const isVisible = async (locator, timeout = 500) => locator.isVisible({ timeout }).catch(() => false);

    const advanceReceivingToReview = async (page) => {
        for (let attempt = 0; attempt < 30; attempt += 1) {
            if (
                await isVisible(page.getByRole('heading', { name: 'Review this shipment' }), 1000)
                || await isVisible(page.getByText('Review this shipment'), 1000)
            ) {
                const fixNextIssue = page.getByText('Fix next issue').first();
                if (await fixNextIssue.isVisible({ timeout: 1000 }).catch(() => false)) {
                    if (await fixNextIssue.isEnabled({ timeout: 3000 }).catch(() => false)) {
                        await fixNextIssue.click();
                    }
                    continue;
                }
                return;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-setup_vendor')) || await isVisible(page.getByRole('heading', { name: 'Who sent this shipment?' }))) {
                const supplierButton = page.getByRole('button', { name: /VWR|Fisher Scientific|Merck|Sigma-Aldrich/ }).first();
                if (
                    await supplierButton.isVisible({ timeout: 3000 }).catch(() => false)
                    && await supplierButton.isEnabled({ timeout: 3000 }).catch(() => false)
                ) {
                    await supplierButton.click();
                }
                const primary = page.getByTestId('receiving-primary');
                if (await primary.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await primary.click();
                }
                continue;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-setup_received_at')) || await isVisible(page.getByRole('heading', { name: 'When did it arrive?' }))) {
                const primary = page.getByTestId('receiving-primary');
                if (await primary.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await primary.click();
                }
                continue;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-setup_department')) || await isVisible(page.getByRole('heading', { name: 'Who will own this shipment?' }))) {
                const primary = page.getByTestId('receiving-primary');
                if (await primary.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await primary.click();
                }
                continue;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-item_package'))) {
                const countInput = page.getByTestId('receiving-count');
                const quantityInput = page.getByTestId('receiving-quantity');
                const primary = page.getByTestId('receiving-primary');
                if (
                    await countInput.isEnabled({ timeout: 3000 }).catch(() => false)
                    && await quantityInput.isEnabled({ timeout: 3000 }).catch(() => false)
                ) {
                    await countInput.fill('1');
                    await quantityInput.fill('10');
                    await page.getByRole('button', { name: /^mL$/i }).click().catch(() => {});
                }
                if (await primary.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await primary.click();
                }
                continue;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-item_sds'))) {
                const sdsInput = page.getByTestId('receiving-sds-url');
                if (await sdsInput.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await sdsInput.fill('https://example.com/e2e-sds.pdf');
                    await page.getByTestId('receiving-primary').click();
                }
                continue;
            }

            if (await isVisible(page.getByTestId('receiving-prompt-item_labels'), 1000)) {
                const primary = page.getByTestId('receiving-primary');
                if (await primary.isEnabled({ timeout: 3000 }).catch(() => false)) {
                    await primary.click();
                }
                continue;
            }

            await page.waitForTimeout(250);
        }

        if (
            await isVisible(page.getByRole('heading', { name: 'Review this shipment' }), 5000)
            || await isVisible(page.getByText('Review this shipment'), 5000)
        ) {
            return;
        }

        throw new Error('Receiving workflow did not reach review.');
    };

    test.beforeEach(async ({ page }) => {
        page.on('console', msg => console.log(`BROWSER LOG: ${msg.text()}`));
        page.on('pageerror', error => console.log(`BROWSER PAGE ERROR: ${error.message}`));
        page.on('requestfailed', request => {
            const failure = request.failure();
            console.log(`BROWSER REQUEST FAILED: ${request.url()} ${failure?.errorText || ''}`);
        });
        await ensureTrainingComplete(loginEmail, [
            'storage_compatibility',
            'waste_handling',
            'inventory_receiving'
        ]);
        // 1. Login
        console.log('Logging in...');
        await page.goto('/login', { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('login-email')).toBeVisible({ timeout: 30_000 });
        await page.getByTestId('login-email').fill(loginEmail);
        await page.getByTestId('login-password').fill(loginPassword);
        await page.getByTestId('login-submit').click();
        await page.waitForURL('**/dashboard');
        console.log('Login successful');
    });

    test('Full Smoke Workflow: Create, Receive, Move, Consume, Waste', async ({ page }) => {
        // ==========================================
        // 1. CREATE ITEM (Receive -> Appears)
        // ==========================================
        console.log('Step 1: Create Item');
        console.log('Navigating to inventory...');
        await page.goto('/inventory/catalog?mode=classic', { waitUntil: 'domcontentloaded' });
        console.log('Waiting for page to settle...');
        await page.waitForTimeout(3000);
        console.log('Clicking Add Item button...');
        await page.click('[data-testid="inventory-add-item"]');
        console.log('Add Item button clicked.');

        // Fill Add Item Modal
        console.log('Filling form...');
        await page.fill('input[name="name"]', chemicalName);
        await page.fill('input[name="unit"]', 'L'); // Liters

        // Select Category
        await page.selectOption('select[name="category"]', 'Reagent');

        // Select Location
        await page.locator('select[name="locationId"]').selectOption({ index: 1 });
        console.log('Form filled. Submitting...');

        await page.click('[data-testid="item-create-submit"]');
        console.log('Submit clicked.');

        // Verify Item Appears in List
        await page.getByTestId('inventory-search').fill(chemicalName);
        await expect(page.locator('.table-container')).toContainText(chemicalName);
        console.log('Item Created');

        // ==========================================
        // 2. RECEIVE STOCK (Add Quantity)
        // ==========================================
        console.log('Step 2: Receive Stock');
        // Navigate to Item Detail by clicking the name in the list
        await page.getByTestId('inventory-item-link').first().click();

        // Capture Item ID from URL for debugging if needed
        const url = page.url();
        itemId = url.split('/').pop();
        console.log(`Item ID: ${itemId}`);

        // Open Receive Drawer
        await page.click('button:has-text("Receive stock")');

        // Drawer should be open, item should be pre-selected.
        await expect(page.getByTestId('receive-drawer')).toBeVisible();

        // Fill the guided receiving workflow.
        await advanceReceivingToReview(page);
        await expect(page.getByText('Review this shipment')).toBeVisible();
        const fixNextIssue = page.getByText('Fix next issue').first();
        if (await isVisible(fixNextIssue)) {
            await fixNextIssue.click();
            await advanceReceivingToReview(page);
            await expect(page.getByText('Review this shipment')).toBeVisible();
        }
        await page.getByTestId('receiving-primary').click();

        await expect(page.getByTestId('receiving-prompt-finalize_receive')).toBeVisible();
        await page.getByTestId('receiving-primary').click();

        // Verify Success Message
        await expect(page.getByTestId('receiving-success')).toBeVisible();
        console.log('Stock Received');

        // Reload to refresh the item detail after receiving.
        await page.reload();

        // Verify Total Stock updated in Item Detail
        await expect(page.locator('.text-3xl.font-mono')).toContainText('10');

        // ==========================================
        // 3. MOVE LOT (Move -> Safety Check)
        // ==========================================
        console.log('Step 3: Move Lot');
        // Ensure "Active" tab is selected (default)
        // Click "Actions" menu on the lot row
        await page.click('[data-testid="lot-actions"]');

        // Click "Move"
        await page.click('[data-testid="lot-move"]');

        // Move Drawer
        await expect(page.getByTestId('move-lot-drawer')).toBeVisible();

        // Select Target Location (Change to index 2)
        await page.selectOption('[data-testid="move-lot-location"]', { index: 2 });
        await page.fill('[data-testid="move-lot-reason"]', 'E2E Move Test');
        await page.waitForTimeout(500);

        // Check if there is an Ack checkbox (Safety warning) and check it if visible
        const ackCheckbox = page.getByTestId('move-lot-ack').or(page.getByLabel(/compatibility warning/i));
        if (await ackCheckbox.count() > 0) {
            console.log('Acknowledging safety warning');
            await ackCheckbox.first().check({ force: true });
        }
        const trainingAckCheckbox = page.getByTestId('move-lot-training-ack').or(page.getByLabel(/training requirement/i));
        if (await trainingAckCheckbox.count() > 0) {
            console.log('Acknowledging training warning');
            await trainingAckCheckbox.first().check({ force: true });
        }

        // Confirm Move
        await expect(page.getByTestId('move-lot-confirm')).toBeEnabled();
        await page.click('[data-testid="move-lot-confirm"]');

        // Wait for Drawer to close
        await expect(page.getByTestId('move-lot-drawer')).toBeHidden();
        console.log('Lot Moved');

        // ==========================================
        // 4. CONSUME (Consume -> Low Stock)
        // ==========================================
        console.log('Step 4: Consume');
        // Refresh to ensure UI state is fresh
        await page.reload();

        await page.click('[data-testid="lot-actions"]');
        await page.click('[data-testid="lot-consume"]');

        // Consume Drawer
        await expect(page.getByTestId('consume-lot-drawer')).toBeVisible();

        // Consume 5 L
        await page.fill('[data-testid="consume-lot-quantity"]', '5');
        await page.selectOption('[data-testid="consume-lot-reason"]', 'experiment');

        // Confirm
        await page.click('[data-testid="consume-lot-confirm"]');
        await expect(page.getByTestId('consume-lot-drawer')).toBeHidden();

        // Verify Total Stock is now 5
        await expect(page.locator('.text-3xl.font-mono')).toContainText('5');
        console.log('Stock Consumed');

        // ==========================================
        // 5. WASTE (Waste Entry -> Manifest)
        // ==========================================
        console.log('Step 5: Waste');
        await page.click('[data-testid="lot-actions"]');
        await page.click('[data-testid="lot-waste"]');

        // Waste Drawer
        await expect(page.getByTestId('waste-entry-drawer')).toBeVisible();

        // Select Container
        await page.selectOption('[data-testid="waste-entry-container"]', { index: 1 });
        await page.fill('[data-testid="waste-entry-quantity"]', '1'); // 1 L waste
        await page.getByTestId('waste-entry-training-ack').check({ force: true });

        // Confirm
        await expect(page.getByTestId('waste-entry-confirm')).toBeEnabled();
        await page.click('[data-testid="waste-entry-confirm"]');

        // Verify success (Drawer closes)
        await expect(page.getByTestId('waste-entry-drawer')).toBeHidden();
        console.log('Waste Logged');

        // Final Stock Check (Should be 4)
        await expect(page.locator('.text-3xl.font-mono')).toContainText('4');
        console.log('Test Complete');
    });
});
