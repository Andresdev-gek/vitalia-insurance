import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mock } from './mock';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ request }) => {
  await mock.reset(request);
  await mock.scenario(request, { latencyMs: 20, rateLimitPerMinute: 100_000 });
});

const scan = async (page: Page) => (await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()).violations;

test.describe('Accessibility (WCAG 2.2 AA, automatic review)', () => {
  test('inbox has no violations', async ({ page }) => {
    await page.goto('/bandeja');
    await expect(page.getByRole('row').nth(2)).toContainText('AUT-2026-');
    expect(await scan(page)).toEqual([]);
  });

  test('inbox has no violations in high contrast', async ({ page }) => {
    await page.goto('/bandeja');
    await page.getByRole('button', { name: 'Alto contraste' }).click();
    await expect(page.getByRole('row').nth(2)).toContainText('AUT-2026-');
    expect(await scan(page)).toEqual([]);
  });

  test('filing form has no violations, also with errors shown', async ({ page }) => {
    await page.goto('/radicar');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Radicar solicitud' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('session dialog has no violations', async ({ page, request }) => {
    await page.goto('/radicar');
    await page.getByLabel('Tipo de documento').selectOption('CC');
    await page.getByLabel('Número de documento').fill('52814377');
    await page.getByLabel('Servicio').selectOption('SRV-0412');
    await page.getByLabel('Prioridad').selectOption('URGENT');
    await page.getByLabel('Diagnóstico CIE-10').fill('K80.2');
    await page.getByLabel('Teléfono de contacto').fill('3001234567');
    await page.getByLabel('Justificación clínica').fill('Dolor persistente de rodilla con limitación funcional.');
    await mock.scenario(request, { forceError: { type: 'SESION_EXPIRADA', times: 1 } });
    await page.getByRole('button', { name: 'Radicar solicitud' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });
});

test.describe('Responsive', () => {
  for (const path of ['/bandeja', '/radicar']) {
    test(`${path} reflows at 320 px without horizontal scrolling`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      await page.locator('h1').waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('Privacy', () => {
  test('member data stays out of the console, the URL and browser storage', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', (m) => ['log', 'warning', 'error', 'info'].includes(m.type()) && logs.push(m.text()));
    await page.goto('/bandeja');
    await page.getByLabel('Buscar por afiliado').fill('ramirez');
    await expect(page.locator('p[role="status"]')).toContainText('para «ramirez»');

    const storage = await page.evaluate(async () => ({ local: localStorage.length, session: sessionStorage.length, dbs: (await indexedDB.databases()).length, cookies: document.cookie }));

    expect(logs.filter((l) => /ramirez|Ram[ií]rez|AUT-2026/i.test(l))).toEqual([]);
    expect(storage).toMatchObject({ local: 0, session: 0, dbs: 0 });
    expect(page.url()).not.toMatch(/ramirez/i);
  });
});

// Chromium only: uses the Chrome DevTools Protocol for heap numbers.
test.describe('Performance with 50,000 requests', () => {
  test('scrolling through every page and searching stays under 200 ms INP and 300 MB', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP metrics are Chromium only');
    test.setTimeout(300_000);
    await mock.scenario(await page.request, { latencyMs: 0, rateLimitPerMinute: 100_000 });
    await page.addInitScript(() => {
      (window as any).__interactions = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as any[]) if (e.interactionId) (window as any).__interactions.push(e.duration);
      }).observe({ type: 'event', durationThreshold: 16, buffered: true } as any);
    });
    await page.goto('/bandeja');
    await expect(page.locator('p[role="status"]')).toContainText('50.000');

    // Load every one of the 500 pages by jumping the scroll position page by page.
    const rowsPerPage = 100;
    for (let p = 0; p < 500; p++) {
      await page.evaluate(([row]) => {
        const viewport = document.querySelector('cdk-virtual-scroll-viewport') as HTMLElement;
        viewport.scrollTop = row * (viewport.scrollHeight / 50_000);
      }, [p * rowsPerPage]);
      await page.waitForFunction((index) => !!document.querySelector(`[aria-rowindex="${index + 2}"]:not([aria-busy])`), p * rowsPerPage + 1, { timeout: 10_000 });
    }

    // Interactions on the fully loaded list: keyboard scrolling and searching.
    await page.getByRole('rowgroup').last().focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('PageDown');
    await page.getByLabel('Buscar por afiliado').pressSequentially('garcia', { delay: 80 });
    await expect(page.locator('p[role="status"]')).toContainText('para «garcia»');

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const heapMb = metrics.find((m) => m.name === 'JSHeapUsedSize')!.value / 1024 / 1024;
    const inp = Math.max(0, ...(await page.evaluate(() => (window as any).__interactions as number[])));
    console.log(`PERF heap=${heapMb.toFixed(1)} MB, worst interaction=${inp} ms`);

    expect(heapMb).toBeLessThan(300);
    expect(inp).toBeLessThan(200);
  });
});
