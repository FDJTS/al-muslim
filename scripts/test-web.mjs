/* global document, window, requestAnimationFrame */
import { strict as assert } from 'node:assert';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { chromium } from 'playwright';

const output = 'screenshots/web';
const capture = process.argv.includes('--capture');
const listen = process.argv.includes('--audio');
const quick = process.argv.includes('--quick');
const server = await preview({ preview: { port: 4481, host: '127.0.0.1', open: false } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [],
  issues = [],
  network = new Set(),
  timings = {};
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
try {
  await mkdir('test-results', { recursive: true });
  if (capture) await mkdir(output, { recursive: true });
  const context = await browser.newContext({
    locale: 'en-US',
    timezoneId: 'Africa/Cairo',
    viewport: { width: 1366, height: 920 },
    reducedMotion: 'reduce',
    permissions: [],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  context.on('request', (r) => {
    const url = new URL(r.url());
    if (url.origin !== new URL(base).origin && url.protocol !== 'blob:' && url.protocol !== 'data:')
      network.add(url.origin);
  });
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    if (capture) await page.screenshot({ path: output + '/' + name + '.png', animations: 'disabled' });
  };
  const go = async (path, selector = 'main h1') => {
    await page.goto(base + '#/' + path);
    await page.waitForURL(base + '#/' + path);
    await page.waitForFunction(
      () => !document.querySelector('main [role=status]')?.textContent?.includes('Loading…'),
    );
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))),
    );
    await page.waitForFunction(
      () => document.querySelector('main:not([style*="none"]) h1') || document.querySelector('main [role=timer]'),
    );
    await page.locator(selector).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await page.goto(base);
  await button('Choose a city').click();
  await page.getByPlaceholder('City name').fill('Cairo');
  await page
    .locator('dialog button')
    .filter({ hasText: /Cairo.*Egypt/i })
    .first()
    .click();
  await button('Start using Al-Muslim').click();
  await page.getByRole('timer').waitFor();
  await shot('home');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile');
  await page.setViewportSize({ width: 1366, height: 920 });
  await page.keyboard.press('Control+k');
  const search = page.locator('dialog input');
  await search.fill('الفاتحة');
  await page.locator('dialog a[href="#/quran/1"]').first().click();
  await page.locator('#ayah-7').waitFor();
  await shot('quran');
  await page.locator('#ayah-2').click();
  await button('Bookmark').click();
  const saved = page.waitForEvent('download');
  await button('Save verse image').click();
  const png = await saved;
  assert.equal(png.suggestedFilename(), 'al-muslim-1-2.png');
  await png.saveAs('test-results/verse.png');
  assert.equal((await readFile('test-results/verse.png')).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  await button('Tafsir').click();
  await page.locator('main a[href*="tafsir.net"]').waitFor();
  await page.keyboard.press('Escape');
  await go('quran');
  await button('Bookmarks').click();
  await page.locator('main .item a[href="#/quran/1?ayah=2"]').waitFor();
  const start = Date.now();
  await page.locator('main input[type=search]').fill('الصلاة');
  await page.locator('main .scripture').first().waitFor();
  timings.coldSearchMs = Date.now() - start;
  await go('khatma');
  await page.locator('[data-new-plan]').click();
  await page.locator('dialog [name=name]').fill('December reading');
  await button('Create plan').click();
  await page.locator('[data-log-reading]').waitFor();
  await shot('khatma');
  await page.locator('[data-log-reading]').click();
  const count = page.locator('dialog [name=count]');
  assert.equal(await count.inputValue(), '');
  await count.fill('12');
  await button('Confirm reading').click();
  await page.locator('progress[value="12"]').waitFor();
  for (const name of ['ramadan', 'qiblah', 'trust', 'settings']) {
    await go(name);
    if (name === 'qiblah') await page.getByText(/Fixed diagram/).waitFor();
    await shot(name);
  }
  await page.locator('[data-pref=appearance]').click();
  await page.locator('[data-theme=dark]').click();
  await go('', 'main [role=timer]');
  await shot('dark');
  await go('settings');
  await page.locator('[data-pref=appearance]').click();
  await page.locator('[data-theme=light]').click();
  await page.locator('[data-pref=language]').click();
  await page.locator('button[lang=ar]').click();
  await page.locator('html[dir=rtl]').waitFor();
  await go('', 'main [role=timer]');
  await shot('home-ar');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile-ar');
  await go('quran/1', '#ayah-7');
  await shot('quran-ar');
  await page.setViewportSize({ width: 1366, height: 920 });
  await go('settings');
  await page.locator('[data-pref=language]').click();
  await page.locator('button[lang=en]').click();
  await page.locator('html[dir=ltr]').waitFor();
  assert.deepEqual([...network], [], 'Unexpected connection before audio');
  if (listen) {
    await go('quran/1', '#ayah-7');
    const clicked = Date.now();
    await button('Listen').click();
    await button('Pause').waitFor({ timeout: 30000 });
    timings.audioStartMs = Date.now() - clicked;
    await button('Recitation player').click();
    await page.locator('dialog input[type=range]').last().waitFor();
    await page.getByLabel('Seek').waitFor();
    await shot('player');
    await page.getByLabel('Speed').selectOption('0.75');
    await page.getByLabel('Sleep timer (minutes)').selectOption('5');
    await button('Loop surah').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByLabel('Seek').fill('5');
    await page.keyboard.press('Escape');
    for (const width of [320, 360, 390, 430, 768]) {
      await page.setViewportSize({ width, height: 620 });
      const bar = await page.locator('[data-player]').boundingBox();
      const dock = await page.locator('nav:visible').last().boundingBox();
      assert.ok(
        bar.y + bar.height <= dock.y + 1 && bar.x >= 0 && bar.width <= width,
        'Audio bar must clear bottom navigation at ' + width,
      );
    }
    await page.setViewportSize({ width: 1366, height: 920 });
    await go('calendar');
    await page.locator('[data-player]').waitFor();
    await button('Stop listening').click();
    assert.deepEqual([...network], ['https://cdn.mp3quran.net']);
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await page.locator('main h1').waitFor();
  await go('quran/114', '#ayah-6');
  await context.setOffline(false);
  if (!quick) {
    await go('settings?find=home');
    await page
      .getByRole('switch', { name: /My day/ })
      .first()
      .check();
    await page.evaluate(axe);
    const routes = [
      '',
      'prayers',
      'quran',
      'quran/1',
      'adhkar',
      'adhkar/morning',
      'qiblah',
      'calendar',
      'ramadan',
      'khatma',
      'day',
      'settings',
      'about',
      'trust',
      'whats-new',
      'more',
    ];
    for (const lang of ['en', 'ar']) {
      await go('settings');
      await page.locator('[data-pref=language]').click();
      await page.locator('button[lang=' + lang + ']').click();
      for (const route of routes) {
        await go(route, route === 'quran/1' ? '#ayah-7' : route ? 'main h1' : '[role=timer]');
        for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1920]) {
          await page.setViewportSize({
            width,
            height: width === 1024 ? 600 : width === 1366 ? 768 : width === 1920 ? 1080 : 844,
          });
          const size = await page.evaluate(() =>
            Math.max(
              document.documentElement.scrollWidth,
              ...Array.from(document.querySelectorAll('aside'), (node) =>
                node.scrollWidth > node.clientWidth + 1
                  ? window.innerWidth + node.scrollWidth - node.clientWidth
                  : 0,
              ),
            ),
          );
          if (size > width + 1) issues.push({ route, lang, width, size });
          if (capture && [390, 1366].includes(width))
            await page.screenshot({
              path: 'test-results/' + lang + '-' + width + '-' + (route || 'home').replaceAll('/', '-') + '.png',
            });
        }
        const violations = await page.evaluate(async () =>
          (
            await window.axe.run({
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
            })
          ).violations.map((v) => ({ id: v.id, target: v.nodes.slice(0, 3).map((n) => n.target) })),
        );
        if (violations.length) issues.push({ route, lang, violations });
      }
    }
  }
  console.log(JSON.stringify({ timings, network: [...network], errors, issues }));
  await writeFile(
    'test-results/web.json',
    JSON.stringify({ timings, errors, issues, network: [...network] }, null, 2),
  );
  assert.equal(errors.length + issues.length, 0);
} catch (error) {
  const page = browser.contexts()[0]?.pages()[0];
  if (page) {
    console.log(page.url(), (await page.locator('body').innerText()).slice(0, 550), errors);
    await page.screenshot({ path: 'test-results/failure.png' });
  }
  throw error;
} finally {
  await browser.close();
  await server.close();
}
