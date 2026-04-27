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
};

const login = async (page, workerIndex) => {
  const loginEmail = loginEmailForWorker(workerIndex);
  await ensureE2EUser(loginEmail);
  await page.goto('/login', { waitUntil: 'domcontentloaded' });

  if (await page.getByTestId('login-email').count()) {
    await page.getByTestId('login-email').fill(loginEmail);
    await page.getByTestId('login-password').fill(runtimeCredential);
    await page.getByTestId('login-submit').click();
  } else {
    await page.getByLabel('Email').fill(loginEmail);
    await page.getByLabel('Password').fill(runtimeCredential);
    await page.getByRole('button', { name: /Sign In/i }).click();
  }

  const invalidCredentials = page.getByText(/invalid login credentials/i);
  await expect(invalidCredentials).toBeHidden({ timeout: 30_000 });
  await page.waitForFunction(() => Object.keys(window.localStorage).some((key) => key.includes('auth-token')), null, {
    timeout: 30_000
  });
  await page.waitForURL(/dashboard|waste|inventory/, { timeout: 30_000 });
};

test('Waste Areas object stage is visible, inspectable, and unobstructed', async ({ page }, testInfo) => {
  await login(page, testInfo.workerIndex);
  await page.goto('/waste/areas', { waitUntil: 'networkidle' });

  const stage = page.getByTestId('waste-vessel-stage');
  await expect(stage).toBeVisible();
  const canvas = stage.locator('canvas');
  await expect(canvas).toBeVisible();

  const canvasBox = await canvas.boundingBox();
  expect(canvasBox?.width).toBeGreaterThan(250);
  expect(canvasBox?.height).toBeGreaterThan(250);

  await canvas.click({ position: { x: Math.floor(canvasBox.width / 2), y: Math.floor(canvasBox.height / 2) } });
  const info = page.getByTestId('waste-bottle-info');
  await expect(info).toBeVisible();

  const streamField = page.locator('label:has-text("Waste stream")').locator('..');
  const infoBox = await info.boundingBox();
  const streamBox = await streamField.boundingBox();
  expect(infoBox.y + infoBox.height).toBeLessThanOrEqual(streamBox.y);

  const volumeInput = page.locator('label:has-text("Added volume")').locator('..').locator('input').first();
  await volumeInput.fill('125');
  await expect(page.getByText('875 mL')).toBeVisible();
  await expect(page.getByText('remaining after this fill')).toBeVisible();

  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflowX).toBe(false);
});
