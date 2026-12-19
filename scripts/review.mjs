/* global window,document,requestAnimationFrame */
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import sharp from 'sharp';
import { createRequire } from 'node:module';

const {version} = JSON.parse(await readFile('package.json', 'utf8'));
const baseline = process.argv[2];
const dir = baseline ? 'test-results/candidate' : 'screenshots/review';
const regression = [];
const locales = ['ar', 'en'],
  themes = ['light', 'dark', 'amoled', 'parchment'];
const sizes = [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
];
const routes = [
  'welcome',
  '',
  'prayers',
  'quran',
  'quran/1',
  'adhkar',
  'adhkar/morning',
  'qiblah',
  'calendar',
  'khatma',
  'ramadan',
  'day',
  'more',
  'settings',
  ...['home', 'appearance', 'language', 'location', 'prayer', 'notifications', 'quran', 'privacy', 'updates'].map(
    (key) => 'settings?find=' + key,
  ),
  'trust',
  'about',
  'whats-new',
];
const names = routes.map((path) => path.replace('?find=', '-').replace('/', '-') || 'home');
const issues = [],
  errors = [],
  comparisons = [],
  shots = [];
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const server = await preview({ preview: { port: 4485, host: '127.0.0.1', open: false } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
await mkdir(dir, { recursive: true });
await mkdir('test-results', { recursive: true });
async function settle(page) {
  await page.locator('main h1').first().waitFor();
  await page.evaluate(async () => {
    await Promise.all(
      Array.from(document.images)
        .filter((img) => img.loading !== 'lazy')
        .map((img) => img.decode()),
    );
    await document.fonts.ready;
    window.scrollTo(0, 0);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  });
}
async function scenario(locale, theme) {
  const context = await browser.newContext({
    locale: 'en-US',
    timezoneId: 'Africa/Cairo',
    viewport: sizes[0],
    reducedMotion: 'reduce',
    permissions: [],
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push(e.message));
    const go = async (path) => {
      await page.goto(base + '#/' + path);
      await page.waitForURL(base + '#/' + path);
      await settle(page);
      if (path === 'quran/1') await page.locator('#ayah-7').waitFor();
      if (!path) await page.getByRole('timer').waitFor();
    };
    const shot = async (path) => {
      const slug = names[routes.indexOf(path)];
      for (const size of sizes) {
        await page.setViewportSize(size);
        await settle(page);
        const file = [locale, theme, size.width, slug].join('-') + '.webp';
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
        if (overflow > size.width) issues.push({ file, overflow });
        const buf = await page.screenshot({ animations: 'disabled' });
        await sharp(buf)
          .webp({ quality: 88, effort: 2 })
          .toFile(dir + '/' + file);
        shots.push(file);
        // Skip the live countdown. Compare the rendered screen after encoding both sides at the same quality.
        if (baseline && path !== '') {
          const pixels = (source) => sharp(source).removeAlpha().raw().toBuffer();
          const [reference, candidate] = await Promise.all([
            pixels(baseline + '/' + file),
            pixels(dir + '/' + file),
          ]);
          assert.equal(candidate.length, reference.length);
          let changed = 0;
          for (let n = 0; n < reference.length; n += 3)
            if (
              Math.abs(reference[n] - candidate[n]) > 12 ||
              Math.abs(reference[n + 1] - candidate[n + 1]) > 12 ||
              Math.abs(reference[n + 2] - candidate[n + 2]) > 12
            )
              changed++;
          const ratio = (changed * 3) / candidate.length;
          regression.push({ file, changed, ratio });
          if (ratio > 0.001) issues.push({ file, ratio });
        }
        if (size.width === 390 && locale === 'ar') {
          const violations = await page.evaluate(async () =>
            (
              await window.axe.run({
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
              })
            ).violations.map((v) => ({ id: v.id, targets: v.nodes.slice(0, 2).map((n) => n.target) })),
          );
          if (violations.length) issues.push({ file, violations });
        }
      }
      await page.setViewportSize(sizes[0]);
    };
    // Exercise the real settings switches, reuse only the resulting preferences for first-run views.
    await page.goto(base);
    await page.getByRole('button', { name: 'Choose a city' }).click();
    await page.getByPlaceholder('City name').fill('Cairo');
    await page
      .locator('dialog button')
      .filter({ hasText: /Cairo.*Egypt/i })
      .first()
      .click();
    await page.getByRole('button', { name: 'Start using Al-Muslim' }).click();
    await page.getByRole('timer').waitFor();
    await go('settings?find=home');
    await page
      .getByRole('switch', { name: /My day/ })
      .first()
      .check();
    await go('settings?find=appearance');
    await page.locator('[data-theme=' + theme + ']').click();
    await page.locator('html[data-mode=' + theme + ']').waitFor();
    await go('settings?find=language');
    await page.locator('button[lang=' + locale + ']').click();
    await page.locator('html[lang=' + locale + ']').waitFor();
    await page.evaluate(axe);
    for (const path of routes.slice(1)) {
      await go(path);
      await shot(path);
    }
    // Return to the same screen from a different route. Compare actual pixels, including text rendering.
    const capture = async (path) => {
      await go(path);
      return sharp(await page.screenshot({ animations: 'disabled' }))
        .removeAlpha()
        .raw()
        .toBuffer();
    };
    for (const path of ['settings?find=appearance', 'quran/1', 'calendar']) {
      const a = await capture(path);
      await go('more');
      const b = await capture(path);
      assert.equal(a.length, b.length);
      let changed = 0;
      for (let i = 0; i < a.length; i += 3)
        if (Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > 12) changed++;
      const ratio = changed / (a.length / 3);
      comparisons.push({ locale, theme, path, changed, ratio });
      if (ratio > 0.001) issues.push({ locale, theme, path, changed, ratio });
    }
    const welcome = await context.newPage();
    await welcome.goto(base);
    await welcome.evaluate(() => {
      const key = 'al-muslim:settings';
      const { theme, language } = JSON.parse(localStorage.getItem(key));
      localStorage.clear();
      localStorage.setItem(key, JSON.stringify({ theme, language }));
    });
    await welcome.close();
    await page.reload();
    await page.waitForURL(base + '#/welcome');
    await page.locator('html[lang=' + locale + '][data-mode=' + theme + ']').waitFor();
    await page.evaluate(axe);
    await shot('welcome');
    console.log(locale, theme, shots.length, issues.length);
  } finally {
    await context.close();
  }
}
try {
  for (const theme of themes) await Promise.all(locales.map((locale) => scenario(locale, theme)));
  const menu = (values) => values.map((v) => '<option>' + v + '</option>').join('');
  const gallery = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>المسلم · مراجعة الشاشات</title><style>body{margin:auto;max-width:1480px;padding:16px;background:#f5f6f3;color:#17241e;font:16px/1.6 system-ui}header{display:flex;align-items:center;gap:16px;flex-wrap:wrap}h1{font-size:22px}select{padding:8px;border-radius:7px;border:1px solid #bac6be}main{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--size)),1fr))}a{color:#205747}img{display:block;border-radius:8px;width:100%;height:auto;max-width:var(--max)}figure{margin:0}figcaption{padding-block:6px}</style>
 <header><h1>المسلم · ${version}</h1><select aria-label="اللغة">${menu(locales)}</select><select aria-label="السمة">${menu(themes)}</select><select aria-label="عرض النافذة">${menu(sizes.map((s) => s.width))}</select><select aria-label="الشاشة"><option value="">كل الشاشات</option>${menu(names)}</select></header>
 <p>لقطات ويب فعلية في Chromium. اختر السمة واللغة وعرض الشاشة ثم افتح الصورة لحجمها الأصلي. عرض الهاتف محاكاة لمقاس المتصفح. تسجيل الختمة والمشغّل ولقطات Windows في المجلدات المجاورة.</p>
 <main></main><script>const names=${JSON.stringify(names)};const draw=()=>{const [lang,theme,width,screen]=[...document.querySelectorAll('select')].map(e=>e.value);const main=document.querySelector('main');main.style.setProperty('--size',width==='390'?'260px':'540px');main.style.setProperty('--max',width+'px');main.innerHTML=names.filter(n=>!screen||screen===n).map(n=>{const file=[lang,theme,width,n].join('-')+'.webp';return '<figure><a href="'+file+'"><img loading="lazy" alt="'+n+'" src="'+file+'"><figcaption>'+n+'</figcaption></a></figure>'}).join('')};draw();document.onchange=draw;</script></html>`;
  await writeFile(dir + '/index.html', gallery);
  assert.equal(shots.length, routes.length * themes.length * locales.length * sizes.length);
  await writeFile(
    baseline ? 'test-results/visual-regression.json' : 'test-results/review.json',
    JSON.stringify({ shots: shots.length, issues, errors, comparisons, regression }, null, 2),
  );
  assert.deepEqual([issues, errors], [[], []]);
} finally {
  await browser.close();
  await server.close();
}
