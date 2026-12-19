/* global document */
import { chromium, webkit, firefox } from 'playwright';
import { strict as assert } from 'node:assert';
import { preview } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const server = await preview({ preview: { port: 4489, host: '127.0.0.1', open: false } });
const base = server.resolvedUrls.local[0];
await mkdir('test-results', { recursive: true });
const results = [];
async function run(engine) {
  const browser = await engine.launch();
  const result = { engine: engine.name(), version: browser.version(), passed: [], errors: [], external: [] };
  results.push(result);
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    locale: 'en-US',
    permissions: [],
    timezoneId: 'Africa/Cairo',
  });
  const page = await context.newPage();
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  page.on('pageerror', (error) => result.errors.push(error.message));
  context.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== new URL(base).origin) result.external.push(u.origin);
  });
  page.setDefaultTimeout(15000);
  try {
    await page.goto(base);
    await btn('Choose a city').click();
    if (engine === chromium) {
      await btn('Use my current location').click();
      await page.getByText(/Location access was denied/).waitFor();
      result.passed.push('location declined');
    }
    await page.getByPlaceholder('City name').fill('Cairo');
    await page
      .locator('dialog button')
      .filter({ hasText: /Cairo.*Egypt/i })
      .first()
      .click();
    await btn('Start using Al-Muslim').click();
    await page.getByRole('timer').waitFor();
    await btn('Collapse sidebar').click();
    await page.reload();
    await btn('Expand sidebar').click();
    result.passed.push('onboarding and sidebar persistence');
    await page.keyboard.press('Alt+5');
    await page.locator('[data-pref=home]').click();
    await btn('Move down · Quran').click();
    const calendar = page.getByRole('switch', { name: 'Calendar', exact: true });
    await calendar.uncheck();
    await page
      .getByRole('switch', { name: /My day/ })
      .first()
      .check();
    await page.keyboard.press('Alt+1');
    await page.getByRole('timer').waitFor();
    assert.equal(
      await page.locator('main a[href="#/calendar"]').count(),
      1,
      'Only the header should open Calendar',
    );
    assert.equal(await page.locator('main a[href="#/khatma"] ~ a[href="#/quran"]').count(), 1);
    result.passed.push('keyboard, reorder and hide');
    await page.goto(base + '#/day');
    await page.getByLabel('Daily goal').fill('Read after Fajr');
    await btn('Add goal').click();
    const habit = page.getByRole('switch', { name: 'Read after Fajr' });
    assert.equal(await habit.isChecked(), false);
    await habit.check();
    await page.reload();
    assert.equal(await habit.isChecked(), true);
    await btn('30 days').click();
    page.once('dialog', (dialog) => dialog.accept());
    await btn('Remove Read after Fajr').click();
    await page.getByText('Read after Fajr').first().waitFor({ state: 'detached' });
    result.passed.push('opt-in goals, manual check, history and deletion');
    await page.keyboard.press('Control+k');
    const input = page.locator('dialog input');
    await input.fill('backup');
    await input.press('Enter');
    await page.getByLabel('Optional password').fill('اختبار 3');
    const pending = page.waitForEvent('download');
    await btn('Export selected data').click();
    const file = await pending;
    const path = await file.path();
    const text = await readFile(path, 'utf8');
    assert.equal(JSON.parse(text).schema, 3);
    assert.ok(JSON.parse(text).cipher);
    assert.ok(!text.includes('Cairo'));
    const upload = page.locator('main input[type=file]');
    await upload.setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"schema":3}'),
    });
    await page.getByText(/Cannot complete this action/).waitFor();
    await upload.setInputFiles({
      name: file.suggestedFilename(),
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await btn('Restore backup').waitFor();
    page.once('dialog', (dialog) => dialog.dismiss());
    await btn('Restore backup').click();
    await btn('Restore backup').waitFor();
    page.once('dialog', (dialog) => dialog.accept());
    await Promise.all([page.waitForEvent('load'), btn('Restore backup').click()]);
    await page.locator('[data-pref=home]').click();
    assert.equal(await calendar.isChecked(), false);
    result.passed.push('encrypted download, corrupt file, preview, cancel, restore');
    if (engine === chromium) {
      await page.locator('[data-pref=notifications]').click();
      await page.getByRole('switch', { name: 'Prayer time notifications' }).click();
      await page
        .getByText(/Notifications are blocked/)
        .first()
        .waitFor();
      result.passed.push('notification declined');
    }
    await page.goto(base + '#/about');
    await page.getByText('Third-party licenses').click();
    await page.waitForFunction(() => document.querySelector('main pre')?.textContent.length > 10000);
    await page.goto(base + '#/quran/112');
    await page.locator('#ayah-4').waitFor();
    await page.setViewportSize({ width: 320, height: 420 });
    await page.keyboard.press('Control+k');
    await input.fill('الفاتحة');
    await page.locator('dialog a[href="#/quran/1"]').first().click();
    await page.locator('#ayah-7').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
    result.passed.push('notices, Quran search and reduced viewport');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#ayah-7').waitFor();
    await page.goto(base + '#/quran/114');
    await page.locator('#ayah-6').waitFor();
    result.passed.push('offline reload and navigation');
    assert.deepEqual(result.external, []);
    assert.deepEqual(result.errors, []);
  } catch (e) {
    result.error = e.message;
    console.log(
      engine.name(),
      page.url(),
      (
        await page
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(-350),
      e.stack?.slice(0, 650),
    );
    await page.screenshot({ path: 'test-results/' + result.engine + '-error.png' }).catch(() => {});
  } finally {
    await browser.close();
  }
  console.log(result.engine, result.passed);
}
try {
  for (const engine of [chromium, webkit, firefox])
    if (!process.argv[2] || engine.name() === process.argv[2]) await run(engine);
  assert.ok(results.length);
  await writeFile('test-results/engines.json', JSON.stringify(results, null, 2));
  assert.ok(results.every((r) => !r.error));
} finally {
  await server.close();
}
