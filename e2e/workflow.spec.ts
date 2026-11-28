import { expect, test } from '@playwright/test';

/**
 * Full product workflow against the Firebase Emulator Suite (Auth + Firestore). NOT run in CI by default.
 *
 *   1. npm run emulators                      (terminal A)
 *   2. VITE_USE_EMULATORS=true plus any placeholder VITE_FIREBASE_* values in .env, then:
 *   3. E2E_EMULATORS=1 npx playwright test e2e/workflow.spec.ts --project=desktop
 *
 * AI is intentionally NOT exercised here (App Check/cloud AI are unavailable on emulators): the worker uses
 * "Fill in manually". AI behaviour is covered by unit tests with a mocked SDK, plus the live demo.
 */
test.skip(!process.env.E2E_EMULATORS, 'Requires Firebase emulators (E2E_EMULATORS=1).');

const email = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.test`;

test('register → demo workspace → manual handover → appears in history', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email());
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Create account' }).last().click();

  await expect(page.getByRole('heading', { name: 'Set up your workspace' })).toBeVisible();
  await page.getByLabel('Your name').fill('Ada Tester');
  await page.getByRole('button', { name: 'Create demo workspace' }).click();
  await expect(page.getByRole('heading', { name: /Hello, Ada/ })).toBeVisible({ timeout: 30_000 });

  await page.goto('/handovers/new');
  await page.getByLabel('Handover note').fill('Equipment A stopped again. Technician has not arrived. Please chase inspection.');
  await page.getByRole('button', { name: 'Fill in manually' }).click();
  await page.getByLabel('Summary for the next shift').fill('Equipment A stopped again; inspection outstanding.');
  await page.getByRole('button', { name: /Add item/ }).click();
  await page.getByLabel('Unresolved item 1').fill('Inspection of Equipment A outstanding');
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByRole('heading', { name: 'Handover saved' })).toBeVisible();

  await page.goto('/handovers');
  await expect(page.getByText('Equipment A stopped again; inspection outstanding.')).toBeVisible();
});

test('offline: handover saves to the device queue and syncs on reconnect', async ({ page, context }) => {
  await page.goto('/auth');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email());
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Create account' }).last().click();
  await page.getByLabel('Your name').fill('Offline Tester');
  await page.getByRole('button', { name: 'Create demo workspace' }).click();
  await expect(page.getByRole('heading', { name: /Hello, Offline/ })).toBeVisible({ timeout: 30_000 });

  await page.goto('/handovers/new');
  await page.getByLabel('Handover note').fill('Written while offline: conveyor 2 belt noisy.');
  await page.getByRole('button', { name: 'Fill in manually' }).click();
  await page.getByLabel('Summary for the next shift').fill('Conveyor 2 belt noisy (offline).');
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and save offline' }).click();
  await expect(page.getByRole('heading', { name: 'Saved on this device' })).toBeVisible();

  await context.setOffline(false);
  await page.goto('/handovers/drafts');
  await expect(page.getByText('Nothing waiting')).toBeVisible({ timeout: 30_000 });
  await page.goto('/handovers');
  await expect(page.getByText('Conveyor 2 belt noisy (offline).')).toBeVisible();
  await expect(page.getByText('Synced from offline').first()).toBeVisible();
});
