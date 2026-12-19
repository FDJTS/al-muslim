import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
await mkdir('test-results', { recursive: true });
const server = await preview({ preview: { port: 4498, strictPort: true, open: false, host: '127.0.0.1' } });
const root = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const context = await browser.newContext({
  locale: 'en-US',
  timezoneId: 'Africa/Cairo',
  viewport: { width: 1366, height: 768 },
  permissions: [],
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const errors = [],
  requests = [],
  passed = [],
  failed = [],
  observations = [];
page.on('pageerror', (e) => errors.push(e.message));
context.on('request', (r) => {
  const u = new URL(r.url());
  if (/^https?:$/.test(u.protocol) && u.origin !== new URL(root).origin) requests.push(u.origin);
});
page.setDefaultTimeout(15000);
const btn = (name) => page.getByRole('button', { name, exact: true }).first(),
  go = async (path) => {
    await page.goto(root + '#/' + path);
    await page.waitForURL(root + '#/' + path);
  };
const csv = async (name) => {
  const [file] = await Promise.all([page.waitForEvent('download'), btn('CSV').click()]);
  assert.ok(file.suggestedFilename().endsWith('.csv'));
  const path = 'test-results/extras-' + name + '.csv';
  await file.saveAs(path);
  const text = await readFile(path, 'utf8');
  assert.ok(text.startsWith('\uFEFF'));
  return text
    .slice(1)
    .split('\r\n')
    .map((line) => line.split(','));
};
const run = async (name, task) => {
  try {
    let msg = await task();
    passed.push([name, msg]);
    console.log('Passed', name, msg);
  } catch (e) {
    const body = await page.locator('body').innerText();
    console.log('FAILED', name, e.message.slice(0, 350), body.slice(-420));
    failed.push([name, e.message.slice(0, 150)]);
    await page.screenshot({ path: 'test-results/extras-' + name + '-error.png' });
    await page.keyboard.press('Escape');
  }
};
const city = async (name, country) => {
  await btn('Choose a city').click();
  await page.getByPlaceholder('City name').fill(name);
  await page
    .locator('dialog button')
    .filter({ hasText: new RegExp(name + '.*' + country, 'i') })
    .first()
    .click();
};
const getTimes = async () => {
  await go('prayers?date=2026-12-18');
  await page.getByText(/Ask your mosque/).waitFor();
  const values = await page.locator('tbody tr').filter({ hasText: '2026-12-18' }).locator('td').allTextContents();
  assert.equal(values.length, 7);
  assert.equal(values.includes('—'), false);
  return values;
};
try {
  await page.goto(root);
  await city('Cairo', 'Egypt');
  await btn('Start using Al-Muslim').click();
  await page.getByRole('timer').waitFor();
  let initial;
  await run('Egyptian prayer times', async () => {
    initial = await getTimes();
    return initial;
  });
  await run('Travel and coordinates', async () => {
    await go('settings?find=location');
    await btn('Save for travel').click();
    await city('Riyadh', 'Saudi Arabia');
    await page.getByText('Asia/Riyadh', { exact: true }).waitFor();
    await btn('Save for travel').click();
    const cityTimes = await getTimes();
    await go('settings?find=location');
    await page.reload();
    await page.getByRole('button', { name: /Cairo/ }).first().click();
    await page.getByText('Africa/Cairo', { exact: true }).waitFor();
    await btn('Choose a city').click();
    await btn('Enter coordinates').click();
    await page.getByLabel('Latitude').fill('94');
    await page.getByLabel('Longitude').fill('-184');
    await btn('Use these coordinates').click();
    assert.equal(await page.locator('dialog [role=alert]').count(), 2);
    await page.getByLabel('Latitude').fill('24.6408');
    await page.getByLabel('Longitude').fill('46.7727');
    const timeZone = page.getByRole('combobox', { name: 'Time zone' });
    assert.equal(await timeZone.inputValue(), 'Asia/Riyadh');
    await timeZone.selectOption('Asia/Dubai');
    assert.equal(await timeZone.inputValue(), 'Asia/Dubai');
    await timeZone.selectOption('Asia/Riyadh');
    await btn('Use these coordinates').click();
    await page.locator('dialog').waitFor({ state: 'detached' });
    await page.getByText('Near Riyadh').waitFor();
    const manualTimes = await getTimes();
    const zone = await page.locator('main p bdi').innerText();
    observations.push({ zone, cityTimes, manualTimes });
    console.log('Manual zone', zone, cityTimes, manualTimes);
    await go('settings?find=location');
    await page.getByRole('button', { name: /Cairo/ }).first().click();
    await page.getByText('Africa/Cairo', { exact: true }).waitFor();
    assert.deepEqual(await getTimes(), initial);
    return 'Cairo and Riyadh switched, invalid manual input rejected, valid coordinates resolved, Cairo restored';
  });
  await run('Manual coordinate zone matches selected city at identical coordinates', async () => {
    const { zone, cityTimes, manualTimes } = observations[0];
    assert.equal(zone, 'Asia/Riyadh');
    assert.deepEqual(manualTimes, cityTimes);
    return zone;
  });
  await run('Method and offsets', async () => {
    await go('settings?find=prayer');
    await page.getByRole('switch', { name: /Follow my country/ }).uncheck();
    const method = page.getByLabel('Calculation method', { exact: true });
    assert.equal(await method.locator('option').count(), 17);
    await method.selectOption('Egyptian');
    await page.getByLabel('Asr calculation (madhab)').selectOption('hanafi');
    await page.getByRole('combobox', { name: 'Dhuhr', exact: true }).selectOption('-2');
    const changed = await getTimes();
    assert.equal(changed[3], '11:51 AM');
    assert.notEqual(changed[4], initial[4]);
    for (const i of [1, 2, 5, 6]) assert.equal(changed[i], initial[i]);
    return changed;
  });
  await run('Month and leap year CSV', async () => {
    await go('prayers');
    await page.locator('main input[type=date]').fill('2024-02-29');
    const m = await csv('february');
    assert.equal(m.length, 30);
    assert.equal(m[29][0], '2024-02-29');
    await page.getByLabel('Whole year').check();
    const y = await csv('leapyear');
    assert.equal(y.length, 367);
    assert.ok(y.every((row) => row.length === 7 && !row.includes('—')));
    assert.deepEqual(y.slice(32, 61), m.slice(1));
    assert.equal(y[366][0], '2024-12-31');
    return '29 days, 366 days, all six times agree in February';
  });
  await run('Ramadan CSV', async () => {
    await go('ramadan');
    await page.getByText(/Suhoor ends/).waitFor();
    const r = await csv('ramadan');
    assert.deepEqual(r[0], ['Gregorian', 'Ramadan', 'Fajr', 'Maghrib']);
    assert.ok(r.length === 30 || r.length === 31);
    assert.ok(r.slice(1).every((row, i) => row[1] === String(i + 1) && !row.includes('—')));
    return r.length - 1;
  });
  await run('Tasbih and favorite', async () => {
    await go('adhkar');
    const count = page.locator('main section button.primary');
    await count.click();
    await count.click();
    await page.reload();
    await count.waitFor();
    assert.equal(await count.locator('strong').innerText(), '2');
    await btn('Reset').click();
    assert.equal(await count.locator('strong').innerText(), '0');
    await page.locator('main a[href="#/adhkar/morning"]').click();
    await btn('Favorite').click();
    await go('adhkar');
    await btn('Favorites').click();
    const item = page.locator('main a[href*="?item="]');
    assert.equal(await item.count(), 1);
    await item.first().click();
    await page.locator('article').first().waitFor();
    assert.equal(await btn('Favorite').getAttribute('aria-pressed'), 'true');
    await btn('Favorite').click();
    await go('adhkar');
    await btn('Favorites').click();
    await page.getByText('No matching entries').waitFor();
    return '2 persisted after reload, 0 after reset, favorite added/opened/removed';
  });
  await run('Trust center', async () => {
    await go('trust');
    await page.locator('main a[href="https://tanzil.net/"]').waitFor();
    const text = await page.locator('main').innerText();
    for (const t of ['Hanafi', 'Dhuhr -2', 'cdn.mp3quran.net', 'GitHub', 'Egyptian General Authority of Survey'])
      assert.ok(text.includes(t), t);
    const link = await page.locator('main a[href*="issues/new"]').getAttribute('href');
    assert.equal(link, 'https://github.com/fut0r/al-muslim/issues/new');
    return 'live method, offset, prayer school, network notices, Tanzil and report links';
  });
  await run('Arabic CSV', async () => {
    await go('settings?find=language');
    await page.locator('button[lang=ar]').click();
    await page.locator('html[dir=rtl]').waitFor();
    await go('prayers?date=2026-12-18');
    await page.locator('main tbody tr').first().waitFor();
    const rows = await csv('ar');
    assert.equal(rows.length, 32);
    assert.ok(rows[0].includes('الفجر') && rows.every((row) => row.length === 7));
    return rows[0];
  });
} finally {
  console.log({ requests, errors });
  await writeFile(
    'test-results/extras.json',
    JSON.stringify({ passed, failed, requests, errors, observations }, null, 2),
  );
  await browser.close();
  await server.close();
}
assert.deepEqual([failed, errors, requests], [[], [], []]);
