import { expect, test } from '@playwright/test';
import { mock } from './mock';

test.beforeEach(async ({ request }) => {
  await mock.reset(request);
  await mock.scenario(request, { latencyMs: 50 });
});

const summary = (page: import('@playwright/test').Page) => page.locator('p[role="status"]');

test('the coordinator walks the 50,000 open requests down to the last one', async ({ page }) => {
  await page.goto('/bandeja');
  await expect(summary(page)).toContainText('50.000 solicitudes abiertas');
  await expect(page.getByRole('row').nth(2)).toContainText('AUT-2026-');

  await page.getByRole('rowgroup').last().focus();
  await page.keyboard.press('End');

  await expect(page.getByRole('row', { name: /AUT-2026-/ }).last()).toBeVisible();
  await expect(page.locator('[aria-rowindex="50001"]')).toContainText('AUT-2026-');
});

test('searching by affiliate shows only matching rows for the final query', async ({ page }) => {
  await page.goto('/bandeja');
  await expect(summary(page)).toContainText('50.000');

  await page.getByLabel('Buscar por afiliado').fill('ramirez');

  await expect(summary(page)).toContainText('para «ramirez»');
  const firstRows = page.locator('[role="row"][aria-rowindex]').filter({ hasText: 'AUT-2026-' });
  await expect(firstRows.first()).toContainText(/Ram[ií]rez/);
});

test('slow responses of older queries never overwrite the newest one (INC-2291)', async ({ page, request }) => {
  await mock.scenario(request, { raceByQueryLength: true, latencyMs: 50 });
  await page.goto('/bandeja');
  await expect(summary(page)).toContainText('50.000');
  const box = page.getByLabel('Buscar por afiliado');

  await box.pressSequentially('ram', { delay: 10 });
  await page.waitForTimeout(400); // "ram" is on the wire and answers slowly
  await box.pressSequentially('irez', { delay: 10 });

  await expect(summary(page)).toContainText('para «ramirez»');
  await page.waitForTimeout(3500); // the slow "ram" response would have arrived by now
  await expect(summary(page)).toContainText('para «ramirez»');
  await expect(box).toHaveValue('ramirez');
});

test('tells the coordinator which sites did not answer', async ({ page, request }) => {
  await mock.scenario(request, { sitesWithoutResponse: ['SEDE_SUR'] });
  await page.goto('/bandeja');

  await expect(page.getByText('Resultados parciales')).toBeVisible();
  await expect(page.getByText(/Sede Sur/).first()).toBeVisible();
});

test('shows an error with retry when the service is unavailable, then recovers', async ({ page, request }) => {
  await mock.scenario(request, { forceError: { type: 'NO_DISPONIBLE', times: 1 } });
  await page.goto('/bandeja');
  await expect(page.getByRole('alert')).toContainText('no está disponible');

  await page.getByRole('button', { name: 'Reintentar' }).click();

  await expect(summary(page)).toContainText('50.000');
});

test('shows the empty state when nothing matches', async ({ page }) => {
  await page.goto('/bandeja');
  await page.getByLabel('Buscar por afiliado').fill('zzzzzz');

  await expect(page.getByText('No hay solicitudes para mostrar')).toBeVisible();
});
