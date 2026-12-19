import test from 'node:test';
import assert from 'node:assert/strict';
import { assetPath, csp, exportName, externalLink, home, origin, ownsPage, validAlarm, validMedia, validSnapshot, validTimetable } from '../security.cjs';
import type { Alarm, Snapshot } from '../contracts.cjs';

test('only the local renderer entry point may claim desktop authority', () => {
  assert.equal(ownsPage(home + '#/quran/2'), true);
  for (const url of [origin + '/widget/index.html', 'https://local/index.html', origin + '/index.html.evil',
    'almuslim://local.evil.invalid/index.html', origin + '/index.html?from=widget']) assert.equal(ownsPage(url), false);
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test('asset paths never admit absolute paths, encoded traversal, alternate streams or directories', () => {
  assert.equal(assetPath(origin + '/legal/third-party.txt'), 'legal/third-party.txt');
  assert.equal(assetPath(origin + '/data/quran/1.json'), 'data/quran/1.json');
  assert.equal(assetPath(origin + '/widget/index.html'), 'widget/index.html');
  for (const path of ['../secret.json', '%2e%2e/a.json', '//secret.json', 'C:/secret.json',
    'a/../../secret.json', 'a%2fb.js', 'dir\\..\\x.js', 'x.js:stream.js', 'dir./x.js', '.git/config', 'foo.cjs']) {
    assert.equal(assetPath(origin + '/' + path), null, path);
  }
  assert.equal(assetPath('https://example.org/script.js'), null);
});

test('CSV export accepts time rows in either language and rejects formula injection', () => {
  const table = '\uFEFFالميلادي,رمضان,الفجر,المغرب\r\n2026-04-01,1,4:00 ص,6:00 م';
  assert.ok(validTimetable(table));
  assert.ok(validTimetable('Date,Fajr,Sunrise,Dhuhr,Asr,Maghrib,Isha\n2026-04-01,04:00,6:00 AM,12:20,15:00,18:00,—'));
  assert.equal(validTimetable(table.replace('4:00 ص', '=2+3')), false);
  assert.equal(validTimetable(table.replace('المغرب', '@SUM(1)')), false);
  assert.equal(validTimetable(table + ',extra'), false);
});

test('external links require the expected HTTPS host or repository', () => {
  assert.ok(externalLink('https://github.com/fut0r/Al-Muslim/issues'));
  assert.ok(externalLink('https://tafsir.net/'));
  assert.ok(!externalLink('https://tafsir.net.evil.invalid/'));
  for (const url of ['file:///tmp/x', 'javascript:alert(0)', 'https://github.com/fut0r/other',
    'https://github.com/fut0r/al-muslim-clone', 'https://github.com/fut0r/al-muslim?return_to=evil',
    'https://arabdev.site.evil.invalid/path', 'https://invalid.host@tanzil.net', 'http://tanzil.net']) {
    assert.equal(externalLink(url), false, url);
  }
});

test('alarm and widget payloads reject invalid dates, malformed text and impossible counts', () => {
  const item: Alarm = { at: Date.now(), title: 'Test', body: '', label: 'Test', sound: 'default' };
  assert.ok(validAlarm(item));
  assert.ok(!validAlarm({ ...item, at: Infinity }));
  assert.ok(!validAlarm({ ...item, title: 'x'.repeat(181) }));
  assert.ok(!validMedia({ title: 'x', artist: '\u0000', playing: true, hasNext: false }));
  const snapshot: Snapshot = { rtl: false, mode: 'system', palette: 'forest', scene: 'empty', location: '', hijri: '', next: null, prayers: [], plan: null };
  assert.ok(validSnapshot(snapshot));
  assert.ok(!validSnapshot({ ...snapshot, plan: { name: 'Test', read: -1, today: 10 } }));
  assert.ok(!validSnapshot({ ...snapshot, plan: { name: 'Test', read: 10, today: 6237 } }));
  const next = { name: 'Fajr', time: '05:00', at: Date.now(), id: 'fajr', tomorrow: true };
  assert.ok(validSnapshot({ ...snapshot, mode: 'parchment', scene: 'isha', next }));
  assert.ok(!validSnapshot({ ...snapshot, scene: '../quran', next }));
  assert.ok(!validSnapshot({ ...snapshot, next: { ...next, id: '../quran' } }));
  assert.ok(!validSnapshot({ ...snapshot, next: { ...next, tomorrow: 'false' as unknown as boolean } }));
});

test('native file export admits the diagnostic array but refuses extra fields or private messages', () => {
  assert.equal(exportName('[]'), 'Al-Muslim-errors.json');
  assert.equal(exportName('[{"kind":"schedule","when":10}]'), 'Al-Muslim-errors.json');
  assert.equal(exportName('[{"kind":"script","when":10,"message":"private"}]'), null);
  assert.equal(exportName('[{"kind":"private","when":10}]'), null);
  assert.equal(exportName('{"schema":3,"cipher":"encrypted","iv":"descriptor"}'), 'Al-Muslim-backup.json');
  assert.equal(exportName('{"schema":3,"data":{},"sha256":"digest"}'), 'Al-Muslim-backup.json');
  assert.equal(exportName('{"unexpected":true}'), null);
});
