import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopAPI } from './contracts.cjs';

function subscribe<T>(channel: string, cb: (payload: T) => void) {
  const listen = (_event: Electron.IpcRendererEvent, value: T) => cb(value);
  ipcRenderer.on(channel, listen);
  return () => ipcRenderer.removeListener(channel, listen);
}

// No event objects, WebContents IDs, paths or unrestricted channel names cross this boundary.
const api: DesktopAPI = {
  state: () => ipcRenderer.invoke('state'),
  onState: cb => subscribe('state-changed', cb),
  set: (key, value) => ipcRenderer.invoke('preference', key, value),
  check: () => ipcRenderer.invoke('check'),
  download: () => ipcRenderer.invoke('download'),
  saveBackup: text => ipcRenderer.invoke('backup-write', text),
  saveCsv: text => ipcRenderer.invoke('timetable-csv', text),
  savePdf: () => ipcRenderer.invoke('timetable-pdf'),
  openBackup: () => ipcRenderer.invoke('backup-read'),
  publish: data => ipcRenderer.invoke('publish', data),
  media: data => ipcRenderer.invoke('media', data),
  onAction: cb => subscribe('action', cb),
  onNavigate: cb => subscribe('navigate', cb),
  onRefresh: cb => subscribe('refresh', cb),
  onTick: cb => subscribe('tick', cb),
  onSound: cb => subscribe<{ id: number; name: string }>('sound', ({ id, name }) => {
    void cb(name).then(played => ipcRenderer.send('sound-result', id, played),
      () => ipcRenderer.send('sound-result', id, false));
  }),
  alarms: () => ipcRenderer.invoke('alarms'),
  schedule: items => ipcRenderer.invoke('schedule', items),
  test: item => ipcRenderer.invoke('test', item),
};
contextBridge.exposeInMainWorld('alMuslimDesktop', api);
