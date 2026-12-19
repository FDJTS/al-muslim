import { app, dialog, screen, type BrowserWindow, type Rectangle } from 'electron';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { open, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Preferences, Widget } from './contracts.cjs';
import { exportName, validTimetable } from './security.cjs';

type View = 'main' | Widget;
const defaults: Preferences = {
  closeToTray: false, minimizeToTray: false, launch: false, autoCheck: false,
  onTop: false, prayers: false, reading: false, audio: false,
};

export function clampBounds(rect: Rectangle) {
  const { workArea } = screen.getDisplayMatching(rect);
  const width = Math.min(rect.width, workArea.width);
  const height = Math.min(rect.height, workArea.height);
  return {
    width, height,
    x: Math.max(workArea.x, Math.min(rect.x, workArea.x + workArea.width - width)),
    y: Math.max(workArea.y, Math.min(rect.y, workArea.y + workArea.height - height)),
  };
}

export class DesktopStore {
  readonly prefs = { ...defaults };
  private readonly bounds: Partial<Record<View, Rectangle>> = {};
  private readonly path = join(app.getPath('userData'), 'desktop.json');
  private pending?: NodeJS.Timeout;

  constructor() {
    if (!existsSync(this.path)) return;
    try {
      const saved = JSON.parse(readFileSync(this.path, 'utf8'));
      for (const key of Object.keys(defaults) as (keyof Preferences)[]) {
        if (typeof saved.prefs?.[key] === 'boolean') this.prefs[key] = saved.prefs[key];
      }
      for (const id of ['main', 'prayers', 'reading', 'audio'] as const) {
        const rect = saved.bounds?.[id];
        if (!rect) continue;
        const { x, y, width, height } = rect;
        if ([x, y, width, height].every(n => Number.isSafeInteger(n) && Math.abs(n) < 100000) &&
          width >= 240 && height >= 100) this.bounds[id] = { x, y, width, height };
      }
    } catch { console.warn('Unreadable desktop preferences'); }
  }

  restore(id: View) {
    const saved = this.bounds[id];
    return saved ? clampBounds(saved) : undefined;
  }

  watch(window: BrowserWindow, id: View) {
    const remember = () => {
      if (window.isDestroyed() || window.isFullScreen() || window.isMinimized() || window.isMaximized()) return;
      this.bounds[id] = window.getNormalBounds();
      clearTimeout(this.pending);
      this.pending = setTimeout(() => this.save(), 400);
    };
    window.on('resize', remember).on('move', remember).on('close', remember);
  }

  save() {
    clearTimeout(this.pending);
    try {
      writeFileSync(this.path + '.tmp', JSON.stringify({ prefs: this.prefs, bounds: this.bounds }), { mode: 0o600 });
      renameSync(this.path + '.tmp', this.path);
      return true;
    } catch {
      console.warn('Could not save desktop preferences');
      return false;
    }
  }
}

const backupFilter = [{ name: 'Al-Muslim', extensions: ['json'] }];
const limit = 8 * 1024 * 1024;

export async function saveBackup(window: BrowserWindow, contents: string) {
  const defaultPath = exportName(contents);
  if (!defaultPath) return false;
  const { filePath, canceled } = await dialog.showSaveDialog(window, {
    defaultPath, filters: backupFilter,
  });
  if (canceled || !filePath?.toLowerCase().endsWith('.json')) return false;
  await writeFile(filePath, contents, { mode: 0o600 });
  return true;
}

export async function openBackup(window: BrowserWindow) {
  const result = await dialog.showOpenDialog(window, { properties: ['openFile'], filters: backupFilter });
  const file = result.filePaths[0];
  if (result.canceled || !file?.toLowerCase().endsWith('.json')) return null;
  const handle = await open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > limit) throw new Error('Invalid backup size');
    return await handle.readFile('utf8');
  } finally {
    await handle.close();
  }
}

export async function saveTimetable(window: BrowserWindow, format: 'csv' | 'pdf', csv = '') {
  const current = window.webContents.getURL();
  if (!/^#\/(?:ramadan|prayers)(?:\?|$)/.test(new URL(current).hash)) throw new Error('Expected timetable');
  if (format === 'csv' && !validTimetable(csv)) throw new Error('Invalid timetable');
  const { filePath, canceled } = await dialog.showSaveDialog(window, {
    defaultPath: 'Al-Muslim-prayers.' + format,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  });
  if (canceled) return false;
  if (!filePath?.toLowerCase().endsWith('.' + format) || current !== window.webContents.getURL()) {
    throw new Error('Invalid export');
  }
  const data = format === 'csv' ? csv : await window.webContents.printToPDF({ pageSize: 'A4', printBackground: true });
  await writeFile(filePath, data, { mode: 0o600 });
  return true;
}
