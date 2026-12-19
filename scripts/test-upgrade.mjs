/* global document, location, requestAnimationFrame, MutationObserver, caches */
// Usage: node scripts/test-upgrade.mjs PATH_TO_PREVIOUS_DIST [PATH_TO_CANDIDATE_DIST]
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { loadSite, serveLocal } from './test-static-server.mjs';

if (!process.argv[2]) throw new Error('Required argument: path to the original v2.1.0 web dist');
const before = loadSite(process.argv[2], '/app');
const after = loadSite(process.argv[3] ?? 'dist', '/app');

function bundle(files) {
  const js = [...files].filter(([name]) => name.endsWith('.js'));
  return {
    rawJSBytes: js.reduce((n, [, file]) => n + file.length, 0),
    gzipJSBytes: js.reduce((n, [, file]) => n + gzipSync(file, { level: 9 }).length, 0),
    jsFiles: js.length,
  };
}

const host = await serveLocal(before);
const url = host.origin + '/app/';
const browser = await chromium.launch().catch((error) => {
  host.close();
  throw error;
});
const options = { locale: 'en-US', timezoneId: 'Africa/Cairo', viewport: { width: 1366, height: 900 } };
const failed = [];
const external = new Set();
function check(page) {
  page.on('pageerror', (error) => failed.push(error.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failed.push(res.status() + ' ' + new URL(res.url()).pathname);
  });
  page.on('request', (request) => {
    const u = new URL(request.url());
    if (['http:', 'https:'].includes(u.protocol) && u.origin !== host.origin) external.add(u.origin);
  });
  page.setDefaultTimeout(15000);
}

async function timings(files) {
  host.deploy(files);
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage(options);
    check(page);
    await page.addInitScript(() => {
      const obs = new MutationObserver(() => {
        if (!document.querySelector('main h1')?.textContent) return;
        obs.disconnect();
        requestAnimationFrame(() => performance.mark('welcome-heading'));
      });
      obs.observe(document, { childList: true, subtree: true });
    });
    await page.goto(url);
    await page.waitForFunction(() => performance.getEntriesByName('welcome-heading').length > 0);
    samples.push(
      await page.evaluate(() => Math.round(performance.getEntriesByName('welcome-heading')[0].startTime)),
    );
    await page.close();
  }
  return { ...bundle(files), welcomeMs: samples, medianMs: [...samples].sort((a, b) => a - b)[2] };
}

const stores = async (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      ['settings', 'location', 'quran', 'adhkar', 'journal'].map((name) => [
        name,
        localStorage.getItem('al-muslim:' + name),
      ]),
    ),
  );
const snapshot = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('al-muslim:before-v3')));

async function setupV2(page) {
  host.deploy(before);
  await page.goto(url);
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Get started').click();
  await button('Choose a city').click();
  await page.getByPlaceholder('City name').fill('Cairo');
  await page
    .getByRole('button', { name: /Cairo.*Egypt/i })
    .first()
    .click();
  await button('Continue').click();
  await button('Continue').click();
  await button('Start using Al-Muslim').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('al-muslim:settings'))?.onboarded);
  await page.goto(url + '#/adhkar/morning');
  await page
    .getByRole('button', { name: /Count this dhikr/ })
    .first()
    .click();
  await page.goto(url + '#/quran/112');
  await page.locator('#ayah-2').click();
  await page.getByRole('menuitem', { name: 'Bookmark', exact: true }).click();
  await page.waitForFunction(() => {
    const quran = JSON.parse(localStorage.getItem('al-muslim:quran'));
    return quran?.bookmarks?.length && quran?.lastRead && quran?.read?.[112];
  });
  await page.goto(url + '#/');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page
    .getByText(/Continue reading/)
    .first()
    .waitFor();
  const data = await stores(page);
  assert.equal(JSON.parse(data.location).timeZone, 'Africa/Cairo');
  assert.equal(JSON.parse(data.quran).bookmarks[0].ayah, 2);
  assert.equal(JSON.parse(data.adhkar).counts['morning.kursi'], 1);
  assert.equal(data.journal, null);
  assert.equal(await snapshot(page), null);
  return data;
}

async function upgrade(page) {
  const original = await setupV2(page);
  const oldEntry = await page.locator('script[type=module][src]').first().getAttribute('src');
  host.deploy(after);
  const nextWorker = page.context().waitForEvent('serviceworker');
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
  });
  await nextWorker;
  const nextEntry = after
    .get('/app/index.html')
    .toString()
    .match(/<script type="module"[^>]*src="([^"]+)"/)?.[1];
  assert.ok(nextEntry && nextEntry !== oldEntry, 'Expected a new production build');
  // SkipWaiting may also reload the old client. Wait for the new cache first,
  // then open a fresh tab in the same origin, without deleting the previous profile.
  await page.waitForFunction(
    async (next) => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active || reg.installing || reg.waiting || reg.active.state !== 'activated') return false;
      const cached = await caches.match(new URL(next, location.href), { ignoreSearch: true });
      return cached?.ok;
    },
    nextEntry,
    { timeout: 60000 },
  );
  // A worker can populate the shared cache while its predecessor is still active.
  // The v2 tab must automatically transition to v3 before opening a second tab.
  await page.waitForFunction(
    (entry) => document.querySelector('script[type=module][src]')?.getAttribute('src') === entry,
    nextEntry,
    { timeout: 45000 },
  );
  await page.waitForFunction(() => localStorage.getItem('al-muslim:schema') === '3');
  const next = await page.context().newPage();
  check(next);
  await next.goto(url);
  await next.waitForFunction(() => localStorage.getItem('al-muslim:schema') === '3');
  await next
    .getByText(/Continue reading/)
    .first()
    .waitFor();
  await next.getByRole('button', { name: /Cairo/ }).first().waitFor();
  assert.equal(await next.locator('script[type=module][src]').first().getAttribute('src'), nextEntry);
  assert.deepEqual(await snapshot(next), original);
  assert.deepEqual(await stores(next), original);
  await page.close();

  const button = (name) => next.getByRole('button', { name, exact: true });
  await next.context().setOffline(true);
  await next.reload();
  await next
    .getByText(/Continue reading/)
    .first()
    .waitFor();
  const offlineChecks = await next.evaluate(async () => {
    const files = ['./data/quran/112.json', './data/tafsir/ar/112.json', './data/tafsir/en/112.json'];
    const counts = await Promise.all(files.map(async (file) => (await (await fetch(file)).json()).length));
    const notices = await (await fetch('./legal/third-party.txt')).text();
    return { counts, notices: notices.includes('Tanzil Quran Text') };
  });
  assert.deepEqual(offlineChecks, { counts: [4, 4, 4], notices: true });
  await next.goto(url + '#/quran');
  await button('Bookmarks').click();
  await next.locator('main .item a[href="#/quran/112?ayah=2"]').waitFor();
  await button('Remove bookmark').click();
  assert.deepEqual(JSON.parse((await stores(next)).quran).bookmarks, []);
  await next.reload();
  await button('Bookmarks').waitFor();
  assert.deepEqual(await snapshot(next), original);
  assert.deepEqual(JSON.parse((await stores(next)).quran).bookmarks, []);

  await next.goto(url + '#/settings');
  await button('Privacy & data').click();
  const restore = button('Restore 2.1.0 snapshot');
  let confirmations = 0;
  next.on('dialog', async (dialog) => {
    if (dialog.type() === 'confirm') confirmations++;
    if (confirmations === 2) await dialog.accept();
    else await dialog.dismiss();
  });
  await restore.click();
  assert.equal(confirmations, 1);
  assert.deepEqual(JSON.parse((await stores(next)).quran).bookmarks, []);
  await Promise.all([next.waitForEvent('load'), restore.click()]);
  assert.equal(confirmations, 2);
  assert.deepEqual(await stores(next), original);
  assert.deepEqual(await snapshot(next), original);
  await next.goto(url + '#/quran');
  await button('Bookmarks').click();
  await next.locator('main .item a[href="#/quran/112?ayah=2"]').waitFor();
  await next.context().setOffline(false);
  await next.close();
}

try {
  assert.ok(before.has('/app/sw.js') && after.has('/app/sw.js'), 'Both inputs require a service worker');
  assert.notDeepEqual(before.get('/app/sw.js'), after.get('/app/sw.js'), 'Build the candidate first');
  const page = await browser.newContext(options).then((ctx) => ctx.newPage());
  check(page);
  await upgrade(page);
  console.log(
    'Passed: v2.1.0 storage, service worker update, offline reload, immutable snapshot and confirmed restore',
  );
  const metrics = { chromium: browser.version(), before: await timings(before), after: await timings(after) };
  assert.deepEqual(failed, []);
  assert.deepEqual([...external], []);
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
  host.close();
}
