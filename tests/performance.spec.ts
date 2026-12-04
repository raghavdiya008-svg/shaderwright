import { expect, test } from '@playwright/test';

function trackHeavyAssetRequests(page: import('@playwright/test').Page) {
  const heavyUrls: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/(?:three|WorldScene|studioIntro|decryptText|plateRenderer)/i.test(url)) {
      heavyUrls.push(url);
    }
  });
  return heavyUrls;
}

test.describe('Performance Tiers, Code Splitting, Fallbacks & Context Loss', () => {
  test('Index route does not download Three.js, WorldScene, or GSAP bundles', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const heavy = trackHeavyAssetRequests(page);

    await page.goto('/?view=index&intro=false', { waitUntil: 'networkidle' });
    await expect(page.locator('table.ledger-table')).toBeVisible();
    await page.waitForTimeout(400);

    expect(heavy, `Unexpected heavy assets loaded on Index: ${heavy.join(', ')}`).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mobile (<768px / touch) defaults to Index with opt-in to Orbit', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const page = await context.newPage();
    const heavy = trackHeavyAssetRequests(page);

    await page.goto('/?intro=false', { waitUntil: 'networkidle' });
    await expect(page.locator('table.ledger-table')).toBeVisible();
    await expect(page.locator('.ledger-orbit-note')).toBeVisible();
    expect(heavy, 'Mobile default load should not download Three.js or GSAP').toEqual([]);

    const tryOrbitBtn = page.getByRole('button', { name: /Try the Orbit view/i });
    await expect(tryOrbitBtn).toBeVisible();
    await tryOrbitBtn.click();

    await expect(page).toHaveURL(/view=orbit/);
    await expect(page.locator('canvas.webgl-stage')).toBeVisible();
    await context.close();
  });

  test('prefers-reduced-motion: reduce avoids auto WebGL load and disables motion fallback cleanly', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const heavy = trackHeavyAssetRequests(page);

    await page.goto('/?view=orbit', { waitUntil: 'networkidle' });
    await expect(page.locator('.center-manifesto__primary')).toBeVisible();
    await expect(page.locator('.orbit-fallback-card')).toBeVisible();
    expect(heavy, 'Reduced-motion fallback should not eagerly download Three.js or GSAP').toEqual([]);
  });

  test('Save-Data connection hint triggers fallback tier without downloading Three.js', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: { saveData: true },
      });
    });
    const heavy = trackHeavyAssetRequests(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('table.ledger-table')).toBeVisible();
    await expect(page.locator('.ledger-orbit-note')).toBeVisible();
    expect(heavy).toEqual([]);
    await context.close();
  });

  test('WebGL unavailable falls back cleanly with zero console or page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') {
          return null;
        }
        return orig.apply(this, [type, ...args] as never);
      };
    });

    const heavy = trackHeavyAssetRequests(page);
    await page.goto('/?view=orbit&intro=false', { waitUntil: 'networkidle' });
    await expect(page.locator('.center-manifesto__primary')).toBeVisible();
    await expect(page.locator('.orbit-fallback-card')).toBeVisible();
    await expect(page.getByRole('button', { name: /Open Index Archive/i })).toBeVisible();
    expect(heavy).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('WebGL context loss displays non-blocking banner and restores seamlessly', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        const gl = orig.apply(this, [type, ...args] as never);
        if (type === 'webgl2' && gl && (this as HTMLCanvasElement).classList.contains('webgl-stage')) {
          (window as unknown as { __stageGL?: WebGL2RenderingContext }).__stageGL =
            gl as WebGL2RenderingContext;
        }
        return gl;
      };
    });

    await page.goto('/?view=orbit&intro=false', { waitUntil: 'domcontentloaded' });
    await page.locator('canvas.webgl-stage[data-rot]').waitFor({ state: 'attached', timeout: 15000 });

    const lostTriggered = await page.evaluate(() => {
      const gl = (window as unknown as { __stageGL?: WebGL2RenderingContext }).__stageGL;
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      (window as unknown as { __loseExt?: WEBGL_lose_context }).__loseExt = ext;
      ext.loseContext();
      return true;
    });
    expect(lostTriggered).toBe(true);

    await expect(page.locator('.webgl-status-banner')).toContainText(
      /3D graphics context interrupted/i
    );

    await page.evaluate(() => {
      (window as unknown as { __loseExt?: WEBGL_lose_context }).__loseExt?.restoreContext();
    });

    await expect(page.locator('.webgl-status-banner')).toContainText(
      /3D graphics context restored/i
    );
  });

  test('dev ?debug=perf overlay is completely absent in production dist build', async ({ page }) => {
    await page.goto('/?view=orbit&intro=false&debug=perf', { waitUntil: 'networkidle' });
    await expect(page.locator('.perf-overlay')).toHaveCount(0);
  });
});
