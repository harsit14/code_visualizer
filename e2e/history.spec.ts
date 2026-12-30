import { expect, test } from '@playwright/test';
import { consolePanel, editor, goToStep, openDashboard, replaceCode, runCode } from './support';

/** Runs are kept by the browser itself: no account, and nothing sent to a server. */
test('a run stays in History after a reload and can be opened and run again', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api')) apiCalls.push(pathname);
  });
  await openDashboard(page, { code: "console.log('first run');", language: 'javascript' });
  await runCode(page);
  await replaceCode(page, "console.log('second run');");
  await runCode(page);

  // A new visit, not the shared link, so nothing but browser storage carries over.
  await page.goto('/app');
  await page.getByLabel('Open run history').click();
  await expect(page.locator('.history-item')).toHaveCount(2);
  await expect(page.locator('.history-item').first()).toContainText('second run');
  await page.getByRole('button', { name: /^Open .*first run/ }).click();
  await expect(editor(page)).toHaveText("console.log('first run');");
  await runCode(page);
  await goToStep(page, 'final');
  await expect(consolePanel(page)).toContainText('first run');

  // Running the same code again moved its entry up instead of adding another.
  await page.getByLabel('Open run history').click();
  await expect(page.locator('.history-item')).toHaveCount(2);
  await expect(page.locator('.history-item').first()).toContainText('first run');

  await page.getByRole('button', { name: /^Delete .*second run/ }).click();
  await expect(page.locator('.history-item')).toHaveCount(1);
  expect(apiCalls).toEqual([]);
});
