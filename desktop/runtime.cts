import { app, BrowserWindow, Menu, protocol, session, shell, type WebPreferences, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { assetPath, csp, externalLink, home, ownsPage, widgetURL } from './security.cjs';

export const directory = join(__dirname, '..', '..');
export const icon = join(directory, 'brand', 'desktop', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

export function preferences(widget = false): WebPreferences {
  return {
    preload: join(__dirname, widget ? 'widget-preload.cjs' : 'preload.cjs'),
    sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false,
    webSecurity: true, allowRunningInsecureContent: false, devTools: !app.isPackaged,
    spellcheck: false, navigateOnDragDrop: false,
  };
}

export function trusted(event: IpcMainInvokeEvent | IpcMainEvent, window: BrowserWindow, widget = false) {
  return !window.isDestroyed() && event.sender === window.webContents &&
    event.senderFrame === event.sender.mainFrame && ownsPage(event.senderFrame.url, widget ? widgetURL : home);
}

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

export function secureRuntime() {
  const web = session.defaultSession;
  const permitted = new Set(['clipboard-sanitized-write', 'screen-wake-lock', 'fullscreen']);
  web.setPermissionRequestHandler((contents, permission, respond) =>
    respond(permitted.has(permission) && ownsPage(contents.getURL())));
  web.setPermissionCheckHandler((contents, permission) =>
    permitted.has(permission) && !!contents && ownsPage(contents.getURL()));
  web.setDevicePermissionHandler(() => false);
  web.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, done) => {
    const media = details.resourceType === 'media' && details.url.startsWith('https://cdn.mp3quran.net/');
    done({ cancel: !media });
  });
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', event => event.preventDefault());
    contents.on('will-attach-webview', event => event.preventDefault());
    contents.setWindowOpenHandler(({ url }) => {
      if (ownsPage(contents.getURL()) && externalLink(url)) void shell.openExternal(url).catch(() => {});
      return { action: 'deny' };
    });
    contents.on('context-menu', (_event, input) => {
      if (input.isEditable) {
        Menu.buildFromTemplate([{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }]).popup();
      } else if (input.selectionText) Menu.buildFromTemplate([{ role: 'copy' }]).popup();
    });
  });
  const assets = readdirSync(join(directory, 'dist', 'assets'));
  const fonts = new Map<string, string>();
  for (const script of ['arabic', 'latin']) {
    const family = script === 'arabic' ? 'ibm-plex-sans-arabic' : 'ibm-plex-sans';
    for (const weight of [400, 600]) {
      const prefix = `${family}-${script}-${weight}-normal-`;
      const file = assets.find(name => name.startsWith(prefix) && name.endsWith('.woff2'));
      if (file) fonts.set(`widget/${script}-${weight}.woff2`, file);
    }
  }
  protocol.handle('almuslim', async request => {
    let path = assetPath(request.url);
    if (request.method !== 'GET' || !path) return new Response(null, { status: 403 });
    const font = fonts.get(path);
    if (font) path = 'assets/' + font;
    const root = path.startsWith('widget/') ? 'desktop' : 'dist';
    try {
      const bytes = await readFile(join(directory, root, path));
      return new Response(new Uint8Array(bytes), {
        headers: {
          'Content-Type': mime[extname(path)]!,
          'Content-Security-Policy': csp,
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
}
