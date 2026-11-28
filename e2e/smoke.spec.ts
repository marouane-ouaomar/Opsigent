import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Runs WITHOUT a Firebase project: verifies the shell, accessibility basics and the PWA/offline behaviour.
test.describe('app shell & PWA', () => {
  test('auth page renders with labelled fields and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('is clearly blocked (not silently broken) when Firebase is not configured', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByText('Firebase isn’t configured')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true }).last()).toBeDisabled();
  });

  test('unauthenticated users are redirected from protected routes', async ({ page }) => {
    await page.goto('/handovers');
    await expect(page).toHaveURL(/\/auth/);
  });

  test('keyboard focus is visible on form controls', async ({ page }) => {
    await page.goto('/auth');
    await page.getByLabel('Email').focus();
    const outline = await page.getByLabel('Email').evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });

  test('web manifest is installable-shaped', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const m = await res.json();
    expect(m.name).toBe('Opsigent');
    expect(m.display).toBe('standalone');
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  });

  test('service worker registers and the app shell loads while offline', async ({ page, context }) => {
    await page.goto('/auth');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // let the SW take control
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await context.setOffline(false);
  });

  test('responsive: no horizontal overflow at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/auth');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe: no WCAG A/AA violations on the sign-in page (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/auth');
      await page.evaluate((s) => { document.documentElement.dataset.theme = s === 'dark' ? 'dark' : ''; }, scheme);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
});
