import { expect, test, type Page } from '@playwright/test';
import { mock } from './mock';

test.beforeEach(async ({ request }) => {
  await mock.reset(request);
  await mock.scenario(request, { latencyMs: 50 });
});

async function fillValidForm(page: Page) {
  await page.getByLabel('Tipo de documento').selectOption('CC');
  await page.getByLabel('Número de documento').fill('52814377');
  await page.getByLabel('Servicio').selectOption('SRV-0412');
  await page.getByLabel('Prioridad').selectOption('URGENT');
  await page.getByLabel('Diagnóstico CIE-10').fill('m17.1');
  await page.getByLabel('Teléfono de contacto').fill('3001234567');
  await page.getByLabel('Justificación clínica').fill('Dolor persistente de rodilla con limitación funcional.');
}

test('the analyst files a request and sees its id and deadline', async ({ page }) => {
  await page.goto('/radicar');
  await fillValidForm(page);

  await page.getByRole('button', { name: 'Radicar solicitud' }).click();

  await expect(page.getByRole('heading', { name: 'Solicitud radicada' })).toBeFocused();
  await expect(page.getByText(/AUT-2026-\d{7}/)).toBeVisible();
  await expect(page.locator('time')).toBeVisible();
});

test('shows client validation errors in a summary and next to each field', async ({ page }) => {
  await page.goto('/radicar');

  await page.getByRole('button', { name: 'Radicar solicitud' }).click();

  const summary = page.getByRole('alert');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Revisa estos campos');
  await expect(page.getByLabel('Teléfono de contacto')).toHaveAttribute('aria-invalid', 'true');
});

test('shows the 422 errors of the server next to their fields', async ({ page, request }) => {
  await mock.scenario(request, { forceError: { type: 'VALIDACION', times: 1 } });
  await page.goto('/radicar');
  await fillValidForm(page);

  await page.getByRole('button', { name: 'Radicar solicitud' }).click();

  await expect(page.getByText('No existe un afiliado con ese documento.').first()).toBeVisible();
  await expect(page.getByLabel('Número de documento')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Justificación clínica')).toHaveValue(/Dolor persistente/);
});

test('an expired session does not lose what was typed and the filing works after signing in again', async ({ page, request, context }) => {
  await page.goto('/radicar');
  await fillValidForm(page);
  await mock.scenario(request, { forceError: { type: 'SESION_EXPIRADA', times: 1 } });

  await page.getByRole('button', { name: 'Radicar solicitud' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tu sesión expiró' });
  await expect(dialog).toBeVisible();

  const login = await context.newPage(); // the analyst signs in on another tab
  await login.goto('/ingresar');
  await login.close();
  await dialog.getByRole('button', { name: 'Ya inicié sesión, radicar' }).click();

  await expect(page.getByRole('heading', { name: 'Solicitud radicada' })).toBeVisible();
});

test('the draft is never stored in the browser or the URL', async ({ page }) => {
  await page.goto('/radicar');
  await fillValidForm(page);

  const storage = await page.evaluate(async () => ({ local: localStorage.length, session: sessionStorage.length, dbs: (await indexedDB.databases()).length }));

  expect(storage.dbs).toBe(0);
  expect(storage.local + storage.session).toBe(0);
  expect(page.url()).not.toContain('52814377');
});
