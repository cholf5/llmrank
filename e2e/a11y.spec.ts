import { expect, test, type Page } from '@playwright/test';

const board = (page: Page) => page.locator('#board');
const trayRemove = (page: Page) =>
  page.locator('.compare-tray').getByRole('button', { name: /^Remove / });
const addButtons = (page: Page) =>
  page.getByRole('button', { name: /^Add .+ to comparison$/ });

async function selectModels(page: Page, count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await addButtons(page).first().click();
    // Wait for React to flip the clicked row to "Remove" before clicking the
    // next first() match, otherwise the same row can be toggled twice.
    await expect(trayRemove(page)).toHaveCount(index + 1);
  }
}

async function openComparison(page: Page) {
  await selectModels(page, 3);
  await page.getByRole('button', { name: 'Compare models' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test('metric tabs move with the arrow keys', async ({ page }) => {
  await page.goto('/');
  const agent = page.getByRole('tab', { name: 'Agent' });
  await agent.focus();
  const before = await page.locator('#board-title').textContent();

  await page.keyboard.press('ArrowRight');

  const textArena = page.getByRole('tab', { name: 'Text arena' });
  await expect(textArena).toBeFocused();
  await expect(textArena).toHaveAttribute('aria-selected', 'true');
  const after = await page.locator('#board-title').textContent();
  expect(after).not.toBe(before);
  expect(after?.toLowerCase()).toContain('text arena');
});

test('about dialog traps Tab and restores focus on Escape', async ({ page }) => {
  await page.goto('/');
  const hash = await page.evaluate(() => location.hash);
  const about = page.getByRole('button', { name: 'About' });

  await about.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  const last = dialog.getByRole('link', { name: 'Visit models.dev' });
  await expect(close).toBeFocused();

  // Tab from the last focusable wraps to the first, Shift+Tab wraps back.
  await last.focus();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('[role="dialog"]') !== null,
    ),
  ).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(about).toBeFocused();
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  expect(await page.evaluate(() => location.hash)).toBe(hash);
});

test('detail drawer restores focus to its model button', async ({ page }) => {
  await page.goto('/');
  const model = page.locator('button.model-name').first();

  await model.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('inert', '');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(model).toBeFocused();
});

test('agent view toggle group switches with the keyboard', async ({ page }) => {
  await page.goto('/');
  const group = page.getByRole('group', { name: 'Agent board view' });
  await expect(group).toBeVisible();
  const overall = group.getByRole('button', { name: 'Overall' });
  const coding = group.getByRole('button', { name: 'Coding' });
  const work = group.getByRole('button', { name: 'Work' });
  await expect(group.getByRole('button')).toHaveCount(4);
  await expect(overall).toHaveAttribute('aria-pressed', 'true');

  await overall.focus();
  await page.keyboard.press('Tab');
  await expect(coding).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(coding).toHaveAttribute('aria-pressed', 'true');
  await expect(overall).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#board-title')).toHaveText('Coding Index');

  await page.keyboard.press('Tab');
  await expect(work).toBeFocused();
  await page.keyboard.press('Space');
  await expect(work).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#board-title')).toHaveText('Work Index');
});

test('removing a comparison card keeps the dialog open and focus nearby', async ({ page }) => {
  await page.goto('/');
  const dialog = await openComparison(page);
  const removeButtons = dialog.getByRole('button', { name: /^Remove .+$/ });
  await expect(removeButtons).toHaveCount(3);

  await removeButtons.nth(1).click();

  await expect(dialog).toBeVisible();
  await expect(removeButtons).toHaveCount(2);
  await expect(removeButtons.nth(1)).toBeFocused();
});

test('removing down to one model closes the comparison and focuses the board', async ({
  page,
}) => {
  await page.goto('/');
  await selectModels(page, 2);
  await page.getByRole('button', { name: 'Compare models' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: /^Remove .+$/ }).first().click();

  await expect(dialog).toBeHidden();
  await expect(board(page)).toBeFocused();
});

test('skip link keeps the hash, focuses the board and scrolls', async ({ page }) => {
  await page.goto('/#m=value&lab=openai');
  const skip = page.locator('.skip-link');
  await expect(skip).toHaveAttribute('href', '#board');
  await expect(board(page)).toBeVisible();
  const hashBefore = await page.evaluate(() => location.hash);
  await skip.focus();
  await page.keyboard.press('Enter');

  expect(await page.evaluate(() => location.hash)).toBe(hashBefore);
  await expect(board(page)).toBeFocused();
  // The page uses smooth scrolling; wait for the scroll to settle.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('comparison table exposes table semantics and the best marker', async ({ page }) => {
  await page.goto('/');
  const dialog = await openComparison(page);
  const table = dialog.getByRole('table', { name: 'Compare models' });
  await expect(table).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(4);

  const rowheaders = table.getByRole('rowheader');
  const rows = await rowheaders.count();
  expect(rows).toBeGreaterThan(0);
  await expect(table.getByRole('cell')).toHaveCount(rows * 3);

  await expect(table.getByRole('cell', { name: /best/ }).first()).toBeVisible();
});

test('comparison table scrolls horizontally at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  const dialog = await openComparison(page);
  const wrap = dialog.locator('.compare-table-wrap');
  await wrap.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('PageDown');
  await expect
    .poll(() => wrap.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
});

test('focus escapes are pulled back without inert', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'About' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Simulate an engine without inert support: drop the attribute and focus a
  // background button directly. The hook's focusin guard must take over.
  await page.evaluate(() => {
    document.querySelector('main')?.removeAttribute('inert');
    const target = document.querySelector<HTMLElement>('main button');
    target?.focus();
  });

  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
});
