// Development-only entry. electron-builder excludes it from the ASAR.
// Each run starts with empty, private temporary storage and no account or GPS data.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const { app, BrowserWindow, session, powerMonitor, nativeTheme } = require('electron');

const started = performance.now();
const profile = process.argv[2];
assert.ok(profile && path.dirname(profile) === fs.realpathSync(os.tmpdir()) &&
  /^al-muslim-smoke-[A-Za-z0-9]{6}$/.test(path.basename(profile)), 'Use node desktop/run-smoke.cjs');
app.setPath('userData', profile);
app.setPath('sessionData', profile);
const platform = { win32: 'windows', linux: 'linux', darwin: 'macos' }[process.platform];
const output = path.join(__dirname, '..', 'screenshots', 'desktop');
const capture = process.env.DESKTOP_CAPTURE === '1';
const profilePower = process.env.DESKTOP_POWER_PROFILE === '1';
const errors = [];
const requests = new Set();

const run = (window, script) => window.webContents.executeJavaScript(script);
const widgetWindows = () => BrowserWindow.getAllWindows().filter(window =>
  window.webContents.getURL().startsWith('almuslim://local/widget/'));

async function until(check, label, timeout = 12000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(100);
  }
  throw new Error('Timeout: ' + label);
}

async function screenshot(window, name, folder = output) {
  const contents = window.webContents;
  await until(() => !contents.isLoadingMainFrame() && run(window, 'document.readyState === "complete"'),
    'loaded page for ' + name);
  for (let attempt = 1; attempt <= 4; attempt++) {
    // Allow layout and a paint after a resize, reload or theme change. macOS can
    // suspend animation frames for occluded widgets, so bring the target forward.
    if (await run(window, 'document.hidden')) window.moveTop();
    await Promise.all([
      delay(150 * 2 ** attempt),
      run(window, `(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        return true;
      })()`),
    ]);
    try {
      const image = await contents.capturePage();
      assert.ok(!image.isEmpty(), 'Empty capture: ' + name);
      if (capture) {
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(path.join(folder, platform + '-' + name + '.png'), image.toPNG());
      }
      return;
    } catch (error) {
      if (attempt === 4 || error.message !== 'UnknownVizError') throw error;
      console.warn('Transient compositor error capturing', name, 'on attempt', attempt);
    }
  }
}

async function resize(window, width, height, widget = false) {
  window.setContentSize(width, height);
  await delay(220);
  const [w, h, scrollWidth, scrollHeight] = await run(window,
    '[innerWidth, innerHeight, document.documentElement.scrollWidth, document.documentElement.scrollHeight]');
  if (!widget) console.log('Content requested', width, height, 'actual', w, h);
  if (process.platform === 'win32') assert.deepEqual([w, h], [width, height]);
  assert.ok(scrollWidth <= w, 'horizontal overflow: ' + JSON.stringify({ w, h, scrollWidth }));
  if (widget) assert.ok(scrollHeight <= h, 'vertical widget overflow: ' + JSON.stringify({ w, h, scrollHeight }));
}

async function checkWidget(window) {
  const size = window.getContentSize();
  for (const [w, h] of [[270, 154], [300, 180], [320, 324], [360, 388], size]) await resize(window, w, h, true);
}

async function metrics(stage) {
  app.getAppMetrics();
  const start = Date.now();
  for (let n = 0; n < (profilePower ? 10 : 1); n++) {
    await delay(profilePower ? 2000 : 1500);
    const samples = app.getAppMetrics();
    const sum = mapper => samples.reduce((total, proc) => total + mapper(proc), 0);
    console.log(JSON.stringify({
      stage, start, at: Date.now(), processes: samples.length, windows: BrowserWindow.getAllWindows().length,
      onBattery: powerMonitor.onBatteryPower,
      workingSetMiB: Math.round(sum(proc => proc.memory.workingSetSize) / 1024),
      cpuPercent: +sum(proc => proc.cpu.percentCPUUsage).toFixed(2),
    }));
  }
}

async function alertTest(main) {
  // Exercise the local file playback path with a generated tone, never a redistributed recording.
  main.webContents.setAudioMuted(true);
  await run(main, `(async () => {
    const rate = 16000;
    const frames = rate * ${profilePower ? 25 : 4};
    const bytes = new ArrayBuffer(44 + frames * 2);
    const wav = new DataView(bytes);
    const ascii = (offset, text) => [...text].forEach((c, i) => wav.setUint8(offset + i, c.charCodeAt(0)));
    ascii(0, 'RIFF'); wav.setUint32(4, bytes.byteLength - 8, true); ascii(8, 'WAVEfmt ');
    wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true);
    wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
    ascii(36, 'data'); wav.setUint32(40, bytes.byteLength - 44, true);
    for (let i = 0; i < frames; ++i) wav.setInt16(44 + i * 2, 500 * Math.sin(i * 2 * Math.PI * 440 / rate), true);
    const cache = await caches.open('al-muslim-local-audio');
    await cache.put('https://almuslim.localhost/user-sound', new Response(bytes, {headers: {'Content-Type': 'audio/wav'}}));
    await window.alMuslimDesktop.test({
      title: 'Al-Muslim', body: 'Local notification test', label: 'Local audio test', sound: 'adhan', at: Date.now(),
    });
  })()`);
  await until(() => run(main, 'document.querySelector("dialog")?.innerText.includes("Local audio test")'), 'local audio');
  await metrics('local WAV playback');
  const status = await run(main, 'window.alMuslimDesktop.alarms()');
  console.log('Notification show event observed:', !!status.lastShown);
  await until(() => run(main, '!document.querySelector("dialog")'), 'local audio ended');
}

async function recitationTest(main) {
  main.webContents.setAudioMuted(true);
  const start = performance.now();
  await run(main, `[...document.querySelectorAll("main button")].find(b =>
    b.innerText.trim() === 'Listen' || b.getAttribute('aria-label') === 'Listen').click()`);
  await until(() => run(main, `!!document.querySelector('[data-player] [aria-label="Pause"]')`), 'live recitation', 30000);
  console.log('Recitation started in ms', Math.round(performance.now() - start));
  await run(main, `document.querySelector('[data-player] button[aria-label="Recitation player"]').click()`);
  await until(() => run(main, `Number(document.querySelector('dialog [aria-label="Seek"]')?.value) > 0`), 'advancing recitation');
  await screenshot(main, 'player');
  await metrics('recitation');
  await run(main, 'window.alMuslimDesktop.set("audio", true)');
  await until(() => widgetWindows().length === 1, 'audio widget');
  const audio = widgetWindows()[0];
  await until(() => run(audio, '!!document.querySelector("#audio:not([hidden]) #pause:not([hidden])")'), 'widget playback controls');
  await checkWidget(audio);
  await screenshot(audio, 'audio-widget');
  await run(audio, 'document.querySelector("#pause").click()');
  await until(() => run(main, `!!document.querySelector('dialog [aria-label="Play"]')`), 'widget pauses main player');
  await run(audio, 'document.querySelector("#play").click()');
  await until(() => run(main, `!!document.querySelector('dialog [aria-label="Pause"]')`), 'widget resumes main player');
  await run(main, 'window.alMuslimDesktop.set("audio", false)');
  await run(main, 'document.querySelector("dialog").dispatchEvent(new Event("cancel"))');
  await run(main, `document.querySelector('[data-player] button[aria-label="Stop listening"]').click()`);
}

async function test(main) {
  const evaluate = script => run(main, script);
  await until(() => evaluate('document.querySelectorAll("#root button, #root a").length > 0'), 'onboarding');
  console.log(platform, process.arch, 'Electron', process.versions.electron,
    'fresh renderer ms', Math.round(performance.now() - started));
  assert.equal(await evaluate('typeof require'), 'undefined');
  assert.equal(await evaluate('typeof process'), 'undefined');
  assert.equal(await evaluate('typeof window.alMuslimDesktop?.state'), 'function');
  assert.equal(await evaluate('window.alMuslimDesktop.state().then(s => s.prefs.autoCheck)'), false);
  assert.equal(await evaluate('navigator.serviceWorker?.controller != null'), false);
  await assert.rejects(evaluate('window.alMuslimDesktop.set("bad-preference", true)'));
  await assert.rejects(evaluate('window.alMuslimDesktop.schedule([{}])'));
  assert.equal(await evaluate('window.alMuslimDesktop.saveBackup("not a backup")'), false);

  // Use the real picker, then compare the persisted result with the bundled gazetteer.
  const cities = require('../dist/data/cities.json');
  const [name, countryCode, latitude, longitude, zone, nameAr] =
    cities.cities.find(city => city[0] === 'Cairo' && city[1] === 'EG');
  await evaluate('document.querySelector("main button.primary").click()');
  await until(() => evaluate('!!document.querySelector("dialog input[type=search]")'), 'city search');
  await evaluate('document.querySelector("dialog input[type=search]").focus()');
  await main.webContents.insertText(name);
  await until(() => evaluate('!!document.querySelector("dialog button.item")'), 'city result');
  await evaluate('document.querySelector("dialog button.item").click()');
  await until(() => evaluate('!document.querySelector("dialog")'), 'picker dismissed');
  await evaluate('document.querySelector("main button.primary").click()');
  await until(() => evaluate('!!document.querySelector("main time")'), 'initial schedule');
  const saved = await evaluate('JSON.parse(localStorage.getItem("al-muslim:location"))');
  assert.deepEqual([saved.name, saved.countryCode, saved.latitude, saved.longitude, saved.timeZone],
    [name, countryCode, latitude, longitude, cities.timeZones[zone]]);
  assert.ok(await evaluate(`(async () => {
    const cache = await caches.open('desktop-smoke');
    const key = 'https://almuslim.localhost/user-sound';
    await cache.put(key, new Response('local'));
    const roundtrip = await (await cache.match(key)).text();
    await caches.delete('desktop-smoke');
    return roundtrip === 'local';
  })()`));
  async function loadHome(theme, language) {
    const settings = { language, theme, onboarded: true, hour12: true };
    await evaluate('localStorage.setItem("al-muslim:settings", JSON.stringify({...JSON.parse(localStorage.getItem("al-muslim:settings")), ...' + JSON.stringify(settings) + '}))');
    const ready = once(main.webContents, 'did-finish-load');
    main.webContents.reload();
    await ready;
    await evaluate('location.hash = "/"');
    await until(() => evaluate('document.querySelector("main time") && document.body.innerText.includes("' + (language === 'ar' ? nameAr : name) + '")'), 'city');
    assert.equal(await evaluate('document.documentElement.dir'), language === 'ar' ? 'rtl' : 'ltr');
    await until(() => nativeTheme.themeSource === (theme === 'amoled' ? 'dark' : theme === 'parchment' ? 'light' : theme),
      'native theme ' + theme);
  }
  const review = path.join(__dirname, 'artifacts', 'review');
  await loadHome('light', 'en');
  await resize(main, 1024, 600);
  await screenshot(main, 'small', review);
  await resize(main, 1920, 1080);
  await screenshot(main, 'wide', review);
  await resize(main, 1366, 768);
  await screenshot(main, 'home');
  await loadHome('light', 'ar');
  await screenshot(main, 'home-ar');
  await metrics('home');

  const preference = (key, value) => evaluate('window.alMuslimDesktop.set("' + key + '", ' + value + ')');
  await preference('prayers', true);
  await until(() => widgetWindows().length === 1, 'prayer widget');
  const widget = widgetWindows()[0];
  await until(() => run(widget, 'document.querySelectorAll("dd").length === 6'), 'six times');
  assert.equal(await run(widget, 'typeof window.alMuslimDesktop'), 'undefined');
  assert.equal(await run(widget, 'typeof require'), 'undefined');
  const countdown = await run(widget, 'document.querySelector("#countdown").textContent');
  assert.match(countdown, /^\d{2}:\d{2}:\d{2}$/);
  assert.deepEqual(await run(widget, 'Array.from(document.querySelectorAll("dd"), el => el.textContent)'),
    await evaluate('Array.from(document.querySelectorAll("main dd time"), el => el.textContent)'));
  await until(() => run(widget, 'document.querySelector("#landscape").naturalWidth > 0'), 'local illustration');
  await screenshot(widget, 'widget');
  await metrics('prayer widget');
  assert.notEqual(countdown, await run(widget, 'document.querySelector("#countdown").textContent'));
  await checkWidget(widget);
  await preference('onTop', true);
  await preference('reading', true);
  await preference('audio', true);
  await until(() => widgetWindows().length === 3, 'three independent widgets');
  await metrics('three widgets');
  const reading = (await Promise.all(widgetWindows().map(async candidate =>
    await run(candidate, '!document.querySelector("#reading").hidden') ? candidate : null))).find(Boolean);
  assert.ok(reading);
  await run(reading, 'document.querySelector(".plan").click()');
  await until(() => evaluate('!!document.querySelector("[data-new-plan]")'), 'open khatma from widget');
  await evaluate('document.querySelector("[data-new-plan]").click()');
  await until(() => evaluate('!!document.querySelector("dialog input[name=name]")'), 'plan dialog');
  await evaluate('document.querySelector("dialog input[name=name]").focus()');
  await main.webContents.insertText('ختمة في ثلاثين يومًا');
  await evaluate('document.querySelector("form input[name=name]").form.requestSubmit()');
  await until(() => run(reading, 'document.querySelector("#remaining").textContent.includes("208")'), 'daily portion');
  assert.equal(await run(reading, 'document.querySelector("progress").value'), 0);
  await evaluate('document.querySelector("[data-log-reading]").click()');
  await until(() => evaluate('!!document.querySelector("dialog input[name=count]")'), 'manual reading dialog');
  assert.equal(await evaluate('document.querySelector("dialog input[name=count]").value'), '');
  await evaluate('document.querySelector("dialog input[name=count]").focus()');
  await main.webContents.insertText('37');
  await evaluate('document.querySelector("dialog input[name=count]").form.requestSubmit()');
  await until(() => run(reading, 'document.querySelector("progress").value === 37'), 'manual reading confirmation');
  assert.ok(await run(reading, 'document.querySelector("#remaining").textContent.includes("171")'));
  await screenshot(reading, 'reading-widget');
  await checkWidget(reading);
  await run(reading, 'document.querySelector("#morning").click()');
  await until(() => evaluate('location.hash === "#/adhkar/morning"'), 'morning shortcut');
  for (const theme of ['dark', 'amoled', 'parchment', 'light', 'system']) {
    for (const language of ['ar', 'en']) {
      await loadHome(theme, language);
      const mode = theme === 'system' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : theme;
      for (const candidate of widgetWindows()) {
        await until(() => run(candidate, 'document.documentElement.dataset.mode === "' + mode +
          '" && document.documentElement.lang === "' + language + '"'), 'widget ' + mode + ' ' + language);
        if (capture && theme !== 'system') {
          const id = await run(candidate, 'document.querySelector("main:not([hidden])").id');
          await screenshot(candidate, [id, theme, language].join('-'), review);
        }
      }
      if (theme === 'parchment' && language === 'en' || theme === 'amoled' && language === 'ar') {
        await screenshot(main, theme);
      }
    }
  }
  await run(widget, 'document.querySelector("#close").click()');
  await until(() => widgetWindows().length === 2, 'closing one widget');
  assert.equal(await evaluate('window.alMuslimDesktop.state().then(s => s.prefs.prayers)'), false);
  await preference('reading', false);
  await preference('audio', false);
  await until(() => !widgetWindows().length, 'hide all widgets');
  await loadHome('dark', 'en');
  await screenshot(main, 'dark');
  if (process.env.DESKTOP_ALERT_TEST === '1') await alertTest(main);
  await evaluate('location.hash = "/quran/1"');
  await until(() => evaluate('document.querySelectorAll("[data-ayah]").length >= 7'), 'Al-Fatiha');
  await screenshot(main, 'quran');
  await evaluate('location.hash = "/settings"');
  await until(() => evaluate('document.body.innerText.includes("Widgets")'), 'desktop settings');
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
  assert.deepEqual([...requests], [], 'unexpected external requests');
  assert.deepEqual(errors, [], 'renderer errors');
  console.log('Offline checks passed. No external renderer requests observed.');
  if (process.env.DESKTOP_AUDIO_TEST === '1') {
    await evaluate('location.hash = "/quran/1"');
    await until(() => evaluate('document.querySelectorAll("[data-ayah]").length >= 7'), 'reader');
    await recitationTest(main);
    assert.deepEqual([...requests], ['cdn.mp3quran.net'], 'unexpected external media request');
    assert.deepEqual(errors, [], 'media errors');
    console.log('Online recitation controls passed. Only cdn.mp3quran.net observed.');
  }
  if (await evaluate('window.alMuslimDesktop.state().then(state => state.tray)')) {
    await preference('closeToTray', true);
    main.close();
    await until(() => !main.isDestroyed() && !main.isVisible(), 'close to tray');
    main.show();
    await preference('closeToTray', false);
    console.log('Opt-in close to tray and restore passed.');
  }
}

app.on('web-contents-created', (_event, contents) => {
  contents.on('console-message', event => {
    if (event.level === 'error') {
      errors.push(event.message);
      console.error(event.message);
    }
  });
});
app.whenReady().then(() => {
  const observe = details => {
    if (/^https?:/.test(details.url)) requests.add(new URL(details.url).hostname);
  };
  session.defaultSession.webRequest.onCompleted(observe);
  session.defaultSession.webRequest.onErrorOccurred(observe);
});
const timeout = setTimeout(() => { console.error('Smoke timeout'); app.exit(1); }, profilePower ? 275_000 : 135_000);
app.once('browser-window-created', (_event, window) => {
  window.webContents.once('did-finish-load', async () => {
    try {
      await test(window);
      const closing = setTimeout(() => { console.error('Default window close failed'); app.exit(1); }, 10000);
      window.once('closed', () => {
        clearTimeout(closing);
        clearTimeout(timeout);
        console.log('Default close passed. Electron smoke passed.');
      });
      if (process.platform === 'win32') {
        const { execFile } = require('node:child_process');
        const script = [
          '$app = [System.Diagnostics.Process]::GetProcessById([int]$env:SMOKE_PID)',
          'if ($app.MainWindowHandle -ne [IntPtr][long]$env:SMOKE_WINDOW) { throw "Unexpected Windows handle: $($app.MainWindowHandle) / $env:SMOKE_WINDOW" }',
          'if (!$app.CloseMainWindow()) { throw "Could not send WM_CLOSE" }',
        ].join('\n');
        const env = { ...process.env, SMOKE_PID: String(process.pid),
          SMOKE_WINDOW: String(window.getNativeWindowHandle().readUInt32LE()) };
        await require('node:util').promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
          { windowsHide: true, env });
      } else window.close();
    } catch (error) {
      console.error(error);
      app.exit(1);
    }
  });
});
require('./out/main.cjs');
