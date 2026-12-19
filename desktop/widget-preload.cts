import { contextBridge, ipcRenderer } from 'electron';
import type { Media, Snapshot, Widget } from './contracts.cjs';

contextBridge.exposeInMainWorld('widget', {
  onChange(callback: (kind: Widget, snapshot: Snapshot, media: Media) => void) {
    ipcRenderer.on('draw', (_event, kind, snapshot, media) => callback(kind, snapshot, media));
  },
  command: (command: string) => ipcRenderer.send('widget-command', command),
});
