import { BrowserWindow, ipcMain, screen } from 'electron';
import type { Destination, Media, Snapshot, Widget } from './contracts.cjs';
import { icon, preferences, trusted } from './runtime.cjs';
import { widgetURL } from './security.cjs';
import { clampBounds, type DesktopStore } from './storage.cjs';

export const kinds = ['prayers', 'reading', 'audio'] as const;

const dimensions = {
  prayers: { width: 368, height: 454 },
  reading: { width: 368, height: 306 },
  audio: { width: 368, height: 206 },
};

export class Widgets {
  private readonly windows = new Map<Widget, BrowserWindow>();
  private snapshot?: Snapshot;
  private track: Media = null;
  private stopping = false;

  constructor(
    private readonly main: BrowserWindow,
    private readonly store: DesktopStore,
    private readonly changed: () => void,
    open: (destination: Destination) => void,
  ) {
    ipcMain.on('widget-command', (event, command: unknown) => {
      const window = BrowserWindow.fromWebContents(event.sender);
      if (!window || !trusted(event, window, true)) return;
      const kind = kinds.find(key => this.windows.get(key) === window);
      if (!kind) return;
      if (command === 'close') window.close();
      else if (command === 'home' || command === 'quran' || command === 'khatma' ||
        command === 'morning' || command === 'evening' || command === 'settings') open(command);
      else if (kind === 'audio' && this.track &&
        (command === 'play' || command === 'pause' || command === 'next' || command === 'previous')) {
        this.main.webContents.send('action', command);
      }
    });
    const relocate = () => {
      for (const window of [main, ...this.windows.values()]) {
        if (!window.isDestroyed() && !window.isMaximized() && !window.isFullScreen()) {
          window.setBounds(clampBounds(window.getBounds()));
        }
      }
    };
    screen.on('display-removed', relocate);
    screen.on('display-metrics-changed', relocate);
  }

  publish(snapshot: Snapshot) {
    this.snapshot = snapshot;
    this.sync();
    for (const key of kinds) this.draw(key);
  }

  media(track: Media) {
    this.track = track;
    this.draw('audio');
  }

  stop() {
    this.stopping = true;
    for (const window of this.windows.values()) window.close();
  }

  sync() {
    if (this.stopping || !this.snapshot) return;
    for (const key of kinds) {
      const window = this.windows.get(key);
      if (!this.store.prefs[key]) window?.close();
      else if (window) window.setAlwaysOnTop(this.store.prefs.onTop);
      else this.create(key);
    }
  }

  private draw(key: Widget) {
    const window = this.windows.get(key);
    if (!window || !this.snapshot || window.isDestroyed()) return;
    const { rtl, mode, palette, plan, hijri } = this.snapshot;
    const display = key === 'prayers' ? { ...this.snapshot, plan: null } : key === 'reading'
      ? { rtl, mode, palette, plan, hijri }
      : { rtl, mode, palette };
    window.webContents.send('draw', key, display, key === 'audio' ? this.track : null);
  }

  private create(key: Widget) {
    const area = screen.getDisplayMatching(this.main.getBounds()).workArea;
    const size = dimensions[key];
    let x = area.x + area.width - size.width - 20;
    let y = area.y + 20;
    for (const other of kinds) {
      if (other === key) break;
      y += dimensions[other].height + 16;
      if (y + size.height > area.y + area.height) {
        x -= size.width + 16;
        y = area.y + 20;
      }
    }
    const bounds = this.store.restore(key) ?? clampBounds({ ...size, x, y });
    const window = new BrowserWindow({
      ...bounds, title: 'Al-Muslim', icon, minWidth: 270, minHeight: 154, show: false,
      frame: false, resizable: true, alwaysOnTop: this.store.prefs.onTop, autoHideMenuBar: true,
      backgroundColor: '#F5F6F3', webPreferences: preferences(true),
    });
    this.windows.set(key, window);
    this.store.watch(window, key);
    window.webContents.on('did-finish-load', () => {
      this.draw(key);
      window.showInactive();
    });
    window.on('closed', () => {
      this.windows.delete(key);
      if (!this.stopping && this.store.prefs[key]) {
        this.store.prefs[key] = false;
        this.store.save();
        this.changed();
      }
    });
    void window.loadURL(widgetURL);
  }
}
