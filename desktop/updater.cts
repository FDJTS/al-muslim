import { app, dialog, type BrowserWindow } from 'electron';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { findUpdate, publicKey, saveVerifiedUpdate, updateChannel, type Update } from './update.cjs';
import type { DesktopState, UpdateState } from './contracts.cjs';

function configuredKey() {
  try {
    return publicKey(readFileSync(join(__dirname, 'update-key.txt'), 'utf8'));
  } catch { return null; }
}

export class Updater {
  private readonly key = configuredKey();
  readonly updates: DesktopState['updates'] = updateChannel({
    platform: process.platform, packaged: app.isPackaged, hasKey: !!this.key,
    store: !!(process.mas || process.windowsStore), appImage: !!process.env.APPIMAGE,
  });
  private update?: Update;
  private status: UpdateState = 'idle';
  private lastCheck = 0;

  constructor(private readonly owner: BrowserWindow, private readonly changed: () => void) {}

  state() {
    return { updates: this.updates, status: this.status, version: this.update?.version };
  }

  daily() {
    if (Date.now() - this.lastCheck >= 86_400_000) void this.check();
  }

  async check() {
    if (!this.key || this.updates !== 'ready' || this.status === 'checking' || this.status === 'downloading') return;
    this.lastCheck = Date.now();
    this.status = 'checking';
    this.update = undefined;
    this.changed();
    try {
      this.update = await findUpdate(app.getVersion(), this.key) ?? undefined;
      this.status = this.update ? 'available' : 'current';
    } catch { this.status = 'failed'; }
    this.changed();
  }

  async download() {
    if (this.status !== 'available' || !this.update || this.updates !== 'ready') return;
    const update = this.update;
    this.status = 'downloading';
    this.changed();
    try {
      const { filePath, canceled } = await dialog.showSaveDialog(this.owner, {
        defaultPath: join(app.getPath('downloads'), update.file),
        filters: [{ name: 'Al-Muslim', extensions: [extname(update.file).slice(1)] }],
      });
      if (canceled) { this.status = 'available'; return; }
      if (!filePath) throw new Error('Missing installer destination');
      await saveVerifiedUpdate(update, filePath, app.getPath('temp'));
      this.status = 'saved';
    } catch { this.status = 'failed'; }
    finally { this.changed(); }
  }
}
