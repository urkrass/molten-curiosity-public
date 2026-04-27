import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const adminSupabase = process.env.VITE_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    : null;

const loginEmailBase = process.env.E2E_USER_EMAIL || process.env.E2E_EMAIL || 'master-admin@example.com';
const runtimeCredential = ['E2E', randomUUID(), 'aA1!'].join('-');
const loginName = 'E2E Master Admin';
const loginRoles = ['master_admin', 'admin', 'lab_tech'];

const loginEmailForWorker = (workerIndex) => {
    const [localPart, domain = 'example.com'] = loginEmailBase.split('@');
    return `${localPart}+worker-${workerIndex}@${domain}`;
};

const findAuthUserByEmail = async (email) => {
    const { data, error } = await adminSupabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) throw error;
    return (data?.users || []).find((user) => user.email === email) || null;
};

const ensureE2EUser = async (email) => {
    if (!adminSupabase) {
        throw new Error('E2E tests require VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    }

    const existing = await findAuthUserByEmail(email);
    let userId = existing?.id || null;

    const authPayload = {
        password: runtimeCredential,
        email_confirm: true,
        user_metadata: {
            full_name: loginName,
            display_name: loginName
        },
        app_metadata: {
            roles: loginRoles,
            role: loginRoles[0]
        }
    };

    if (userId) {
        const { error } = await adminSupabase.auth.admin.updateUserById(userId, authPayload);
        if (error) throw error;
    } else {
        const { data, error } = await adminSupabase.auth.admin.createUser({
            email,
            ...authPayload
        });
        if (error) {
            for (let attempt = 0; attempt < 10 && !userId; attempt += 1) {
                await new Promise((resolve) => setTimeout(resolve, 250));
                userId = (await findAuthUserByEmail(email))?.id || null;
            }
            if (!userId) throw error;
        } else {
            userId = data.user?.id || null;
        }
    }

    if (!userId) throw new Error(`Unable to create or find E2E user ${email}`);
    const { error: updateAuthError } = await adminSupabase.auth.admin.updateUserById(userId, authPayload);
    if (updateAuthError) throw updateAuthError;

    const { error: profileError } = await adminSupabase.from('profiles').upsert({
        id: userId,
        email,
        full_name: loginName,
        display_name: loginName,
        role: 'master_admin',
        account_status: 'active',
        must_change_password: false
    });
    if (profileError) throw profileError;

    const { error: rolesError } = await adminSupabase
        .from('user_roles')
        .upsert(loginRoles.map((role) => ({ user_id: userId, role })), { onConflict: 'user_id,role' });
    if (rolesError) throw rolesError;

    return userId;
};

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

const isVisible = async (locator, timeout = 500) => locator.isVisible({ timeout }).catch(() => false);

const clickPrimary = async (page) => {
    const primary = page.getByTestId('receiving-primary');
    await expect(primary).toBeEnabled({ timeout: 10_000 });
    await primary.click();
};

const tryClickPrimary = async (page) => {
    const primary = page.getByTestId('receiving-primary');
    if (await primary.isEnabled({ timeout: 1200 }).catch(() => false)) {
        await primary.click();
        return true;
    }
    return false;
};

const advanceToPrompt = async (page, targetPromptId) => {
    const target = page.getByTestId(`receiving-prompt-${targetPromptId}`);

    for (let attempt = 0; attempt < 40; attempt += 1) {
        if (await isVisible(target, 700)) return;

        if (await isVisible(page.getByTestId('receiving-prompt-setup_vendor'))) {
            const supplierButton = page.getByRole('button', { name: /VWR|Fisher Scientific|Merck|Sigma-Aldrich/ }).first();
            if (await supplierButton.isEnabled({ timeout: 3000 }).catch(() => false)) {
                await supplierButton.click();
            }
            await tryClickPrimary(page);
            continue;
        }

        if (
            await isVisible(page.getByTestId('receiving-prompt-setup_received_at'))
            || await isVisible(page.getByTestId('receiving-prompt-setup_department'))
            || await isVisible(page.getByTestId('receiving-prompt-item_identity'))
        ) {
            await tryClickPrimary(page);
            continue;
        }

        await page.waitForTimeout(250);
    }

    throw new Error(`Receiving wizard did not reach ${targetPromptId}`);
};

test.describe('Receiving wizard prompt navigation', () => {
    test.beforeEach(async ({ page }, testInfo) => {
        const loginEmail = loginEmailForWorker(testInfo.workerIndex);
        page.on('pageerror', (error) => console.log(`BROWSER PAGE ERROR: ${error.message}`));
        await ensureE2EUser(loginEmail);
        await ensureTrainingComplete(loginEmail, [
            'storage_compatibility',
            'waste_handling',
            'inventory_receiving'
        ]);

        await page.goto('/login', { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('login-email')).toBeVisible({ timeout: 30_000 });
        await page.getByTestId('login-email').fill(loginEmail);
        await page.getByTestId('login-password').fill(runtimeCredential);
        await page.getByTestId('login-submit').click();
        await page.waitForURL('**/dashboard');
    });

    test('does not change prompts from field edits or Enter inside inputs', async ({ page }, testInfo) => {
        const runCode = `${Date.now().toString(36)}-${testInfo.workerIndex}-${testInfo.repeatEachIndex}`;
        const chemicalName = `Navigation Guard ${runCode}`;

        await page.goto('/inventory/catalog?mode=classic', { waitUntil: 'domcontentloaded' });
        await page.getByTestId('inventory-add-item').click();
        await page.fill('input[name="name"]', chemicalName);
        await page.fill('input[name="unit"]', 'mL');
        await page.selectOption('select[name="category"]', 'Reagent');
        await page.locator('select[name="locationId"]').selectOption({ index: 1 });
        await page.getByTestId('item-create-submit').click();

        await page.getByTestId('inventory-search').fill(chemicalName);
        await expect(page.locator('.table-container')).toContainText(chemicalName);
        await page.getByTestId('inventory-item-link').first().click();
        await page.getByRole('button', { name: /receive stock/i }).click();
        await expect(page.getByTestId('receive-drawer')).toBeVisible({ timeout: 15_000 });

        await advanceToPrompt(page, 'item_package');
        await page.getByTestId('receiving-count').fill('1');
        await page.getByTestId('receiving-count').press('Enter');
        await page.waitForTimeout(900);
        await expect(page.getByTestId('receiving-prompt-item_package')).toBeVisible();

        await page.getByTestId('receiving-quantity').fill('10');
        await page.getByTestId('receiving-quantity').press('Enter');
        await page.waitForTimeout(900);
        await expect(page.getByTestId('receiving-prompt-item_package')).toBeVisible();
        await page.screenshot({
            path: `output/playwright/receiving-package-contents-${testInfo.repeatEachIndex}.png`,
            fullPage: true
        });
        await clickPrimary(page);

        await advanceToPrompt(page, 'item_sds');
        await page.getByTestId('receiving-sds-url').fill('https://example.com/navigation-guard-sds.pdf');
        await page.waitForTimeout(1200);
        await expect(page.getByTestId('receiving-prompt-item_sds')).toBeVisible();
        await page.getByTestId('receiving-sds-url').press('Enter');
        await page.waitForTimeout(900);
        await expect(page.getByTestId('receiving-prompt-item_sds')).toBeVisible();
        await page.screenshot({
            path: `output/playwright/receiving-no-autojump-sds-${testInfo.repeatEachIndex}.png`,
            fullPage: true
        });

        await clickPrimary(page);
        await expect(page.getByTestId('receiving-prompt-item_sds')).toBeHidden({ timeout: 10_000 });
    });
});
