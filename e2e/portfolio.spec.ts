import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('homepage exposes its work and passes an accessibility scan', async ({
  page,
}) => {
  await page.goto('/');

  // Its lights are part of the picture, so the heading is there but not drawn.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Javier Vallejo' }),
  ).toBeAttached();
  await expect(
    page.getByRole('link', { name: /See how it’s made/ }),
  ).toHaveCount(7);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('project routes are pre-rendered and navigable', async ({ page }) => {
  await page.goto('/work/el-impostor/');

  await expect(page).toHaveTitle(/El Impostor case study/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'El Impostor' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play it' })).toBeVisible();
});

test('a project page passes an accessibility scan', async ({ page }) => {
  await page.goto('/work/db-games-grid/');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('the menu goes to a project, and its page opens from there', async ({
  page,
}) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Main' });
  await menu.getByRole('link', { name: 'El Impostor' }).click();
  await expect(page).toHaveURL(/#el-impostor$/);
  await page
    .getByRole('link', { name: 'See how it’s made: El Impostor' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'El Impostor' }),
  ).toBeInViewport();
  await page.goBack();
  await expect(
    page.getByRole('heading', { level: 2, name: 'El Impostor' }),
  ).toBeInViewport();
});

test('mobile layout does not overflow horizontally', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile-only responsive assertion');
  for (const path of ['/', '/work/db-games-grid/']) {
    await page.goto(path);
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});
