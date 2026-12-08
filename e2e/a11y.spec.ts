import { expect, test, type Page } from '@playwright/test';

async function selectThreeModels(page: Page): Promise<void> {
  const addButtons = page.getByRole('button', { name: /^Add .+ to comparison$/ });
  const trayRemove = page
    .locator('.compare-tray')
    .getByRole('button', { name: /^Remove / });
  for (let index = 0; index < 3; index += 1) {
    await addButtons.first().click();
    // Wait for React to flip the clicked row to "Remove" before clicking the
    // next first() match, otherwise the same row can be toggled twice.
    await expect(trayRemove).toHaveCount(index + 1);
  }
}

async function openComparison(page: Page) {
  await selectThreeModels(page);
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

test('about dialog traps focus and restores it on Escape', async ({ page }) => {
  await page.goto('/');
  const hash = await page.evaluate(() => location.hash);
  const about = page.getByRole('button', { name: 'About' });

  await about.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(about).toBeFocused();
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  expect(await page.evaluate(() => location.hash)).toBe(hash);
});

test('detail drawer restores focus to its model button', async ({ page }) => {
  await page.goto('/');
  const model = page.locator('button.model-name').first();
  const name = (await model.textContent())?.trim();
  expect(name).toBeTruthy();
  const opener = page.getByRole('button', { name: name!, exact: true });
  await expect(opener).toHaveCount(1);

  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('inert', '');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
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

test('skip link keeps the hash, focuses the board and scrolls', async ({ page }) => {
  await page.goto('/#m=value&lab=openai');
  const skip = page.locator('.skip-link');
  await skip.focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/#m=value&lab=openai$/);
  await expect(page.locator('#board')).toBeFocused();
  // The page uses smooth scrolling; wait for the scroll to settle.
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
});

test('comparison table exposes table semantics and the best marker', async ({ page }) => {
  await page.goto('/');
  const dialog = await openComparison(page);
  const table = dialog.getByRole('table');
  await expect(table).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(4);

  const rowheaders = table.getByRole('rowheader');
  const rows = await rowheaders.count();
  expect(rows).toBeGreaterThan(0);
  await expect(table.getByRole('cell')).toHaveCount(rows * 3);

  await expect(table.getByRole('cell', { name: /best/ }).first()).toBeVisible();
});
