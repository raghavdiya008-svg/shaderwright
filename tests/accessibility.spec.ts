import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function assertNoAxeViolations(page: Page, contextLabel: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(
    results.violations,
    `Axe violations found in ${contextLabel}: ${JSON.stringify(results.violations, null, 2)}`
  ).toEqual([]);
}

async function assertCoreLandmarksAndHierarchy(page: Page, label: string) {
  const header = page.locator('header');
  const nav = page.locator('nav[aria-label="Primary"]');
  const main = page.locator('main#main-content');
  const footer = page.locator('footer');

  await expect(header, `${label}: <header> missing`).toBeVisible();
  await expect(nav, `${label}: <nav aria-label="Primary"> missing`).toBeVisible();
  await expect(main, `${label}: <main> missing`).toHaveCount(1);
  await expect(footer, `${label}: <footer> missing`).toHaveCount(1);

  const primaryCount = await page.locator('.arch-btn--primary').count();
  expect(primaryCount, `${label}: expected exactly 1 primary CTA per view`).toBe(1);

  const h1Count = await page.locator('h1').count();
  expect(h1Count, `${label}: expected exactly 1 h1 per view`).toBe(1);
}

test.describe('Shaderwright Keyboard, Accessibility & Media Suite', () => {
  test('axe audit: Orbit view with mirrored canvas thumbnails & live status', async ({ page }) => {
    await page.goto('/?view=orbit&intro=false', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.center-manifesto__primary')).toBeVisible();
    await assertCoreLandmarksAndHierarchy(page, 'Orbit view');

    const canvas = page.locator('canvas.webgl-stage');
    await expect(canvas).toHaveAttribute('role', 'img');
    await expect(canvas).toHaveAttribute('aria-label', /.+/);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('section[aria-label="3D ring project thumbnails"] li')).toHaveCount(
      36
    );
    await assertNoAxeViolations(page, 'Orbit view');
  });

  test('axe audit: Index view semantic data table & headers', async ({ page }) => {
    await page.goto('/?view=index&intro=false', { waitUntil: 'domcontentloaded' });
    await assertCoreLandmarksAndHierarchy(page, 'Index view');
    await expect(page.locator('table.ledger-table')).toBeVisible();
    await expect(page.locator('table.ledger-table th[scope="col"]')).toHaveCount(6);
    await assertNoAxeViolations(page, 'Index view');
  });

  test('axe audit: About & Colophon views and single primary CTA hierarchy', async ({ page }) => {
    await page.goto('/studio?intro=false', { waitUntil: 'domcontentloaded' });
    await assertCoreLandmarksAndHierarchy(page, 'About page');
    await expect(page.getByRole('button', { name: 'Start Project →' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Colophon \(credits & stack\)/i }).first()
    ).toBeVisible();
    await assertNoAxeViolations(page, 'About page');

    await page.goto('/colophon?intro=false', { waitUntil: 'domcontentloaded' });
    await assertCoreLandmarksAndHierarchy(page, 'Colophon page');
    await assertNoAxeViolations(page, 'Colophon page');
  });

  test('axe audit: 404 Not Found view', async ({ page }) => {
    await page.goto('/missing-shader-node?intro=false', { waitUntil: 'domcontentloaded' });
    await assertCoreLandmarksAndHierarchy(page, '404 page');
    await assertNoAxeViolations(page, '404 page');
  });

  test('axe audit: Case Study modal (16:10 media + safe fallback)', async ({ page }) => {
    await page.goto('/work/direct-engineering?intro=false', { waitUntil: 'domcontentloaded' });
    const caseDialog = page.getByRole('dialog', { name: 'Direct Engineering' });
    await expect(caseDialog).toBeVisible();
    const box = await caseDialog.locator('.case-visual').boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      const ratio = box.width / box.height;
      expect(Math.abs(ratio - 1.6)).toBeLessThan(0.05);
    }
    await expect(caseDialog.getByRole('button', { name: /Sandbox/i })).toHaveCount(0);
    await assertNoAxeViolations(page, 'Case Study modal');
    await page.keyboard.press('Escape');
  });

  test('axe audit: Menu drawer & Contact form drawer', async ({ page }) => {
    await page.goto('/studio?intro=false', { waitUntil: 'domcontentloaded' });
    const menuBtn = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(menuBtn).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(menuBtn).toHaveAttribute('aria-controls', 'nav-drawer');
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    const navDrawer = page.locator('#nav-drawer');
    await expect(navDrawer).toBeVisible();
    await expect(navDrawer.locator('[aria-current="page"]')).toHaveCount(1);
    await assertNoAxeViolations(page, 'Menu drawer');
    await page.keyboard.press('Escape');
    await expect(menuBtn).toBeFocused();

    await page.getByRole('button', { name: 'Start Project →' }).click();
    const contactDialog = page.getByRole('dialog', { name: /Initiate a Project/i });
    await expect(contactDialog).toBeVisible();
    await assertNoAxeViolations(page, 'Contact form drawer');
    await page.keyboard.press('Escape');
  });

  test('keyboard journey part 1: Skip link, Orbit arrow rotation, aria-live & Case Study return preserving ring angle', async ({
    page,
  }) => {
    await page.goto('/?view=orbit&intro=false', { waitUntil: 'domcontentloaded' });

    // Skip to content link works via keyboard
    await page.keyboard.press('Tab');
    const skipLink = page.locator('.skip-link');
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    // Rotate Orbit with ArrowRight, confirm aria-live announcement, then open case study with Enter
    const inspector = page.locator('.spec-inspector');
    await inspector.focus();
    const initialTitle = await inspector.locator('.spec-inspector__title').innerText();
    await page.keyboard.press('ArrowRight');
    const nextTitle = await inspector.locator('.spec-inspector__title').innerText();
    expect(nextTitle).not.toBe(initialTitle);
    const announcement = await page.locator('[role="status"][aria-live="polite"]').innerText();
    expect(announcement).toContain(nextTitle);

    const rotBeforeOpen = await page.locator('canvas.webgl-stage').getAttribute('data-rot');

    await page.keyboard.press('Enter');
    const caseDialog = page.getByRole('dialog');
    await expect(caseDialog).toBeVisible();
    await expect(page).toHaveURL(/\/work\/.+/);

    // Step between projects via ArrowRight inside Case Study modal
    const firstCaseHeading = await caseDialog.locator('h1').innerText();
    await page.keyboard.press('ArrowRight');
    await expect(caseDialog.locator('h1')).not.toHaveText(firstCaseHeading);

    // Escape closes Case Study modal back to Orbit without resetting URL view or focused project
    await page.keyboard.press('Escape');
    await expect(caseDialog).toBeHidden();
    await expect(page).toHaveURL(/\/\?view=orbit/);
    await expect(inspector).toBeFocused();
    await expect(inspector.locator('.spec-inspector__title')).toHaveText(nextTitle);
    if (rotBeforeOpen !== null && Number(rotBeforeOpen) !== 0) {
      const rotAfterClose = await page.locator('canvas.webgl-stage').getAttribute('data-rot');
      expect(Number(rotAfterClose)).not.toBe(0);
    }
  });

  test('keyboard journey part 2: Index filter preservation, Build Like This scope prefill, Back/Forward, About & Contact submission', async ({
    page,
  }) => {
    await page.route('**/api/inquiry', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.goto('/?view=orbit&intro=false', { waitUntil: 'domcontentloaded' });

    // Orbit / Index tablist switches view with ArrowRight & supports browser Back/Forward
    const orbitTab = page.getByRole('tab', { name: 'Orbit' });
    await orbitTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Index' })).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/\?view=index/);

    await page.goBack();
    await expect(page).toHaveURL(/\/\?view=orbit/);
    await page.goForward();
    await expect(page).toHaveURL(/\/\?view=index/);

    // Filter Index to Spec // WIP, open a row via keyboard, launch "Build Like This", and submit
    await page.getByRole('button', { name: /Spec \/\/ WIP/i }).click();
    const specRowTrigger = page.locator('table.ledger-table .ledger-row__trigger').first();
    const specRowLabel = await specRowTrigger.getAttribute('aria-label');
    expect(specRowLabel).toContain('case study');
    await specRowTrigger.focus();
    await page.keyboard.press('Enter');

    const caseDialog = page.getByRole('dialog');
    await expect(caseDialog).toBeVisible();
    await expect(page).toHaveURL(/\/work\/.+\?view=index/);

    await caseDialog.getByRole('button', { name: /Build Like This/i }).click();
    const contactDialog = page.getByRole('dialog', { name: /Initiate a Project/i });
    await expect(contactDialog).toBeVisible();
    await expect(page).toHaveURL(/\/start/);
    const checkedScopes = await contactDialog.locator('input[type="checkbox"]:checked').count();
    expect(checkedScopes).toBeGreaterThan(0);

    await contactDialog.locator('input[type="radio"]').first().focus();
    await page.keyboard.press('ArrowDown');
    await contactDialog.locator('input[autocomplete="name"]').fill('Ada Lovelace');
    await contactDialog.locator('input[autocomplete="email"]').fill('ada@analytical.io');
    await contactDialog
      .locator('textarea')
      .fill('Interactive WebGL shader bench with zero layout shift.');
    await contactDialog.getByRole('button', { name: /Submit Project Brief/i }).click();
    await expect(contactDialog.locator('.confirm-panel')).toBeVisible();
    await expect(contactDialog.locator('.confirm-panel__title')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(contactDialog).toBeHidden();
    await expect(page).toHaveURL(/\/\?view=index/);
    await expect(page.getByRole('button', { name: /Spec \/\/ WIP/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('keyboard journey part 3: Menu navigation to About, Start Project CTA & focus return', async ({
    page,
  }) => {
    await page.goto('/?view=index&intro=false', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const navDrawer = page.locator('#nav-drawer');
    await navDrawer.getByRole('button', { name: /03 \/\/ ABOUT/i }).click();
    await expect(page).toHaveURL(/\/studio/);
    const aboutCta = page.getByRole('button', { name: 'Start Project →' });
    await expect(aboutCta).toBeVisible();
    await aboutCta.click();
    const contactDialog = page.getByRole('dialog', { name: /Initiate a Project/i });
    await expect(contactDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(aboutCta).toBeFocused();
  });

  test('deep link refresh (/work/{slug}) works directly and returns safely', async ({ page }) => {
    await page.goto('/work/kuro-ceramic?intro=false', { waitUntil: 'domcontentloaded' });
    const dialog = page.getByRole('dialog', { name: 'Kuro Ceramic' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h1')).toContainText('Kuro Ceramic');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h1')).toContainText('Kuro Ceramic');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/\?view=orbit/);
  });

  test('mobile 390x844 has zero horizontal overflow and passes axe on About', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio?intro=false', { waitUntil: 'domcontentloaded' });
    await assertNoAxeViolations(page, 'Mobile About page');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
  });
});
