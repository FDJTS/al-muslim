import {
  app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, powerMonitor, protocol, screen, Tray,
  type MenuItemConstructorOptions,
} from 'electron';
import { join } from 'node:path';
import type { Alarm, DesktopState, Destination, Media, Snapshot, Switch } from './contracts.cjs';
import { Alarms } from './notifications.cjs';
import { directory, icon, preferences, secureRuntime, trusted } from './runtime.cjs';
import { home, validMedia, validSnapshot } from './security.cjs';
import { DesktopStore, openBackup, saveBackup, saveTimetable } from './storage.cjs';
import { Updater } from './updater.cjs';
import { Widgets } from './widgets.cjs';

app.setName('Al-Muslim');
app.setAppUserModelId('site.arabdev.almuslim');
app.enableSandbox();
protocol.registerSchemesAsPrivileged([{
  scheme: 'almuslim',
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
}]);

if (app.requestSingleInstanceLock()) void app.whenReady().then(start);
else app.quit();

function start() {
  secureRuntime();
  const store = new DesktopStore();
  const prefs = store.prefs;
  const canLaunch = app.isPackaged && !process.mas && !process.windowsStore && process.platform !== 'linux';
  if (canLaunch) prefs.launch = app.getLoginItemSettings().openAtLogin;
  const { width, height } = screen.getPrimaryDisplay().workArea;
  // Use the platform's caption, window buttons, resize handles and system menu.
  const window = new BrowserWindow({
    icon, title: 'Al-Muslim', frame: true, show: false, minWidth: 380, minHeight: 420,
    ...(store.restore('main') ?? { width: Math.min(width, 1240), height: Math.min(height, 850) }),
    backgroundColor: '#F5F6F3', autoHideMenuBar: true, webPreferences: preferences(),
  });
  store.watch(window, 'main');
  let tray: Tray | undefined;
  let quitting = false;
  let rtl = false;
  let tooltip = 'Al-Muslim';
  let boundary: NodeJS.Timeout | undefined;

  function show() {
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  }
  function navigate(target: Destination) {
    show();
    window.webContents.send('navigate', target);
  }

  // Fall back to the system sound if the local recording is missing or cannot play.
  const pending = new Map<number, (played: boolean) => void>();
  let sequence = 0;
  const alarms = new Alarms(name => new Promise(resolve => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); resolve(false); }, 3000);
    pending.set(id, played => { clearTimeout(timeout); resolve(played); });
    window.webContents.send('sound', { id, name });
  }), show);
  ipcMain.on('sound-result', (event, id, played) => {
    if (!trusted(event, window) || !Number.isSafeInteger(id) || typeof played !== 'boolean') return;
    pending.get(id)?.(played);
    pending.delete(id);
  });
  const widgets = new Widgets(window, store, changed, navigate);
  const updater = new Updater(window, changed);
  const state = (): DesktopState => ({ prefs, tray: Boolean(tray), canLaunch, ...updater.state() });
  function changed() {
    if (quitting || window.isDestroyed()) return;
    window.webContents.send('state-changed', state());
    menu();
  }
  function set(key: Switch, enabled: boolean) {
    if (typeof key !== 'string' || !Object.hasOwn(prefs, key) || typeof enabled !== 'boolean') {
      throw new Error('Invalid preference');
    }
    if (key === 'launch') {
      if (!canLaunch) throw new Error('Managed by system');
      app.setLoginItemSettings({ openAtLogin: enabled });
      enabled = app.getLoginItemSettings().openAtLogin;
    }
    if (key === 'autoCheck' && updater.updates !== 'ready') throw new Error('Updates disabled');
    if (key === 'autoCheck' && enabled) updater.daily();
    prefs[key] = enabled;
    const saved = store.save();
    widgets.sync();
    changed();
    if (!saved) throw new Error('Save failed');
  }

  function menu() {
    const entries: MenuItemConstructorOptions[] = [
      { label: rtl ? 'المسلم' : 'Al-Muslim', click: show },
      { label: rtl ? 'مواقيت الصلاة' : 'Prayer widget', type: 'checkbox',
        checked: prefs.prayers, click: () => set('prayers', !prefs.prayers) },
      { label: rtl ? 'الإعدادات' : 'Settings', accelerator: 'CmdOrCtrl+,', click: () => navigate('settings') },
      { label: rtl ? 'عن المسلم' : 'About Al-Muslim', click: () => navigate('about') },
      { type: 'separator' },
      { label: rtl ? 'خروج' : 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
    ];
    if (updater.state().status === 'available') {
      entries.splice(1, 0, { label: rtl ? 'تحديث متاح' : 'Update available', click: () => navigate('settings') });
    }
    tray?.setContextMenu(Menu.buildFromTemplate(entries));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Al-Muslim', submenu: entries },
      { role: 'editMenu' },
      { label: rtl ? 'عرض' : 'View', submenu: [
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' },
      ] },
    ]));
  }

  function snapshot(data: Snapshot) {
    if (!validSnapshot(data)) throw new Error('Invalid display data');
    const theme = data.mode === 'amoled' ? 'dark' : data.mode === 'parchment' ? 'light' : data.mode;
    if (nativeTheme.themeSource !== theme) nativeTheme.themeSource = theme;
    if (rtl !== data.rtl) { rtl = data.rtl; menu(); }
    const minutes = data.next ? Math.max(0, Math.ceil((data.next.at - Date.now()) / 60000)) : 0;
    const when = data.next?.tomorrow ? (rtl ? ' غدًا' : ' tomorrow') : '';
    tooltip = data.next ? [data.next.name + when, data.next.time, Math.floor(minutes / 60) + ':' +
      String(minutes % 60).padStart(2, '0')].join(' · ') : 'Al-Muslim';
    tray?.setToolTip(tooltip);
    clearTimeout(boundary);
    if (data.next && data.next.at > Date.now() && data.next.at <= Date.now() + 2 * 86400000) {
      boundary = setTimeout(() => tick(), data.next.at - Date.now() + 100);
    }
    widgets.publish(data);
  }

  try {
    const filename = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
    const image = nativeImage.createFromPath(join(directory, 'brand', 'desktop', filename));
    if (!image.isEmpty()) {
      tray = new Tray(image);
      tray.setToolTip(tooltip);
      tray.on('click', show);
    }
  } catch { tray = undefined; }
  menu();

  function handle<T extends unknown[]>(channel: string, task: (...args: T) => unknown) {
    ipcMain.handle(channel, async (event, ...args: T) => {
      if (!trusted(event, window)) throw new Error('Unauthorized sender');
      try { return await task(...args); }
      catch { throw new Error('Desktop operation failed'); }
    });
  }
  handle('state', state);
  handle('preference', set);
  handle('check', () => updater.check());
  handle('download', () => updater.download());
  handle('backup-write', (contents: string) => saveBackup(window, contents));
  handle('timetable-csv', (contents: string) => saveTimetable(window, 'csv', contents));
  handle('timetable-pdf', () => saveTimetable(window, 'pdf'));
  handle('backup-read', () => openBackup(window));
  handle('publish', snapshot);
  handle('media', (track: Media) => {
    if (!validMedia(track)) throw new Error('Invalid media');
    widgets.media(track);
  });
  handle('alarms', () => alarms.status());
  handle('schedule', (items: Alarm[]) => alarms.replace(items));
  handle('test', (item: Alarm) => alarms.test(item));

  let lastTick = Date.now();
  let zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  let lastRefresh = lastTick;
  function tick(force = false) {
    if (quitting || window.isDestroyed()) return;
    const now = Date.now();
    const current = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    alarms.tick();
    window.webContents.send('tick');
    if (force || now < lastTick || now - lastTick > 75_000 || current !== zone || now - lastRefresh > 3600_000) {
      window.webContents.send('refresh');
      lastRefresh = now;
      zone = current;
    }
    lastTick = now;
    if (prefs.autoCheck) updater.daily();
  }
  const timer = setInterval(tick, 30_000);
  powerMonitor.on('resume', () => tick(true));
  powerMonitor.on('unlock-screen', () => tick(true));
  app.on('activate', show);
  app.on('second-instance', show);
  app.on('before-quit', () => {
    quitting = true;
    clearInterval(timer);
    clearTimeout(boundary);
    widgets.stop();
    store.save();
    tray?.destroy();
  });
  window.on('minimize', () => {
    if (tray && prefs.minimizeToTray) window.hide();
  });
  window.on('close', event => {
    if (quitting) return;
    event.preventDefault();
    if (tray && prefs.closeToTray) window.hide();
    // app.quit() requests another close. Finish cancelling the native request
    // before starting that shutdown path, including the widgets and tray.
    else setImmediate(() => { if (!quitting) app.quit(); });
  });
  window.once('ready-to-show', () => {
    window.show();
    tick();
  });
  void window.loadURL(home);
}
