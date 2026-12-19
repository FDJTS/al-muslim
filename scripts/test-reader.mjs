/* global window, document, innerWidth, requestAnimationFrame */
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { chromium } from 'playwright';
const server = await preview({ preview: { port: 4494, host: '127.0.0.1', open: false } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [],
  network = new Set();
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
try {
  for (const [locale, width, height] of [
    ['en-US', 1366, 800],
    ['ar', 390, 844],
    ['en-US', 320, 568],
  ]) {
    const en = locale.startsWith('en'),
      c = (a, b) => (en ? a : b);
    const context = await browser.newContext({
      locale,
      timezoneId: 'Africa/Cairo',
      viewport: { width, height },
      deviceScaleFactor: width > 980 ? 0.7 : 1,
      reducedMotion: 'reduce',
      permissions: [],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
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
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))),
      );
      await page.screenshot({
        path: 'test-results/reader-' + width + '-' + name + '.png',
        animations: 'disabled',
      });
      const overflow = await page.evaluate(() =>
        Math.max(
          document.documentElement.scrollWidth - innerWidth,
          ...Array.from(document.querySelectorAll('dialog'), (d) => d.scrollWidth - d.clientWidth),
        ),
      );
      if (overflow > 1) errors.push({ name, width, overflow });
      if (width === 1366 || width === 390) {
        const issues = await page.evaluate(async () =>
          (await window.axe.run(document.querySelector('main'))).violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target).slice(0, 2),
          ]),
        );
        if (issues.length) errors.push({ name, width, issues });
      }
    };
    const go = async (path, selector) => {
      await page.goto(base + '#/' + path);
      await page.waitForURL(base + '#/' + path);
      await page.locator(selector).first().waitFor();
      await page.evaluate(() => document.fonts.ready);
    };
    const button = (name) => page.getByRole('button', { name, exact: true }).first();
    try {
      await page.addInitScript({ content: axe });
      await page.goto(base);
      await button(c('Skip', 'تخطٍّ')).click();
      await go('quran/1', '#ayah-7');
      await shot('surah');
      await page.locator('#ayah-2').click();
      await button(c('Bookmark', 'وضع علامة')).click();
      await button(c('Tafsir', 'التفسير')).click();
      await page.waitForSelector('main a[href*="tafsir.net"]');
      await page.waitForSelector('main section p[lang]');
      await shot('tafsir');
      await page.keyboard.press('Escape');
      await button(c('Ayah by ayah', 'آية بآية')).click();
      await button(c('Memorization & review', 'الحفظ والمراجعة')).click();
      await button(c('Hide range', 'إخفاء المقطع')).click();
      await page.getByText(c('Reveal', 'إظهار الآيات'), { exact: true }).first().click();
      await button(c('Focus', 'تركيز')).click();
      await page.waitForSelector('[data-reader-focus]');
      await shot('focus');
      await page.keyboard.press('Escape');
      await go('quran', 'main input[type=search]');
      await shot('library');
      await button(c('Juz', 'الأجزاء')).click();
      await shot('juz');
      await page.locator('main a[href*="ayah=142"]').first().click();
      await page.waitForURL(base + '#/quran/2?ayah=142');
      await page.waitForSelector('#ayah-142');
      await page.waitForFunction(() => {
        const b = document.getElementById('ayah-142').getBoundingClientRect();
        return b.bottom > 0 && b.top < window.innerHeight;
      });
      await shot('juz2');
      await page.locator('main h1 button').click();
      await page.locator('select[name="juz"]').selectOption('30');
      assert.equal(await page.locator('select[name="surah"]').inputValue(), '78');
      await shot('jump');
      await page.keyboard.press('Escape');
      await go('khatma', '[data-new-plan]');
      await shot('empty');
      await page.locator('[data-new-plan]').click();
      await page.locator('dialog [name=name]').fill(c('Daily reading', 'ورد المساء'));
      await shot('new');
      await button(c('Create plan', 'إنشاء الخطة')).click();
      await page.locator('[data-log-reading]').click();
      const count = page.locator('dialog [name=count]'),
        confirm = button(c('Confirm reading', 'تأكيد القراءة'));
      assert.equal(await count.inputValue(), '');
      assert.equal(await confirm.isEnabled(), false);
      await count.fill('6237');
      assert.equal(await confirm.isEnabled(), false);
      await count.fill('12');
      await shot('log');
      await confirm.click();
      assert.equal(await page.locator('main progress').getAttribute('value'), '12');
      await shot('plan');
      await button(c('Edit plan', 'تعديل الخطة')).click();
      await page.locator('dialog [name=days]').fill('60');
      await page.locator('dialog form button.primary').click();
      assert.equal(await page.locator('main progress').getAttribute('value'), '12');
      await page
        .locator('main article button')
        .filter({ hasText: c('Undo today', 'التراجع عن اليوم') })
        .click();
      await page.locator('dialog button.danger').click();
      assert.equal(await page.locator('main progress').getAttribute('value'), '0');
      await button(c('Edit plan', 'تعديل الخطة')).click();
      await button(c('Delete plan', 'حذف الخطة')).click();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('main [data-log-reading]').count(), 1);
      await button(c('Edit plan', 'تعديل الخطة')).click();
      await button(c('Delete plan', 'حذف الخطة')).click();
      await page.locator('dialog button.danger').click();
      await page.waitForSelector('main [data-log-reading]', { state: 'detached' });
      console.log('Passed', locale, width);
    } catch (e) {
      console.error(
        e.message,
        await page
          .locator('main')
          .first()
          .innerText()
          .then((t) => t.substring(0, 240)),
        page.url(),
      );
      await page.screenshot({ path: 'test-results/reader-' + width + '-error.png' });
      errors.push({ width, error: e.message });
    }
    await context.close();
  }
  console.log('External network', Array.from(network));
  console.log(JSON.stringify(errors));
  if (errors.length || network.size) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
