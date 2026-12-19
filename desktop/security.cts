import type { Alarm, Media, Snapshot } from './contracts.cjs';

export const origin = 'almuslim://local';
export const home = origin + '/index.html';
export const widgetURL = origin + '/widget/index.html';
export const csp = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'",
  "media-src 'self' blob: https://cdn.mp3quran.net", "worker-src 'self' blob:",
  "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'", "object-src 'none'",
].join('; ');

export function ownsPage(address: string, page = home) {
  return address.split('#')[0] === page;
}

// Accept exact ASCII bundle paths only. URL decoding, slash conversion and drive
// prefixes must never turn a renderer-controlled string into a filesystem path.
export function assetPath(address: string) {
  if (!address.startsWith(origin + '/')) return null;
  const path = address.slice(origin.length + 1).split(/[?#]/)[0]!;
  if (!path.split('/').every(part => /^[\w@-][\w.@-]*$/.test(part) && !part.endsWith('.'))) return null;
  return /\.(?:html|js|css|json|txt|webmanifest|svg|png|webp|ico|woff2?|wav|mp3)$/.test(path) ? path : null;
}

const approvedSites = new Set([
  'arabdev.site', 'almuslim.arabdev.site', 'fut0r.arabdev.site', 'tanzil.net',
  'quranenc.com', 'tafsir.net', 'www.mp3quran.net', 'mp3quran.net', 'www.gnu.org', 'lucide.dev',
]);

export function externalLink(address: string) {
  try {
    const url = new URL(address);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search) return false;
    if (url.hostname === 'github.com') {
      return /^\/fut0r(?:\/al-muslim(?:\/|$)|\/?$)/i.test(url.pathname) ||
        /^\/batoulapps\/adhan-js(?:\/|$)/.test(url.pathname);
    }
    return approvedSites.has(url.hostname);
  } catch {
    return false;
  }
}

function text(value: unknown, max = 180) {
  return typeof value === 'string' && value.length <= max && !/[\x00-\x08\x0b-\x1f]/.test(value);
}

export function validMedia(value: Media) {
  return value === null || (typeof value === 'object' && text(value.title) && text(value.artist) &&
    typeof value.playing === 'boolean' && typeof value.hasNext === 'boolean');
}

export function validSnapshot(value: Snapshot) {
  const row = (item: { name: string; time: string }) => item && text(item.name) && text(item.time, 64);
  return value && typeof value.rtl === 'boolean' && ['light', 'dark', 'system', 'amoled', 'parchment'].includes(value.mode) &&
    ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'empty'].includes(value.scene) &&
    (value.palette === 'forest' || value.palette === 'clay') &&
    text(value.location) && text(value.hijri) && Array.isArray(value.prayers) && value.prayers.length <= 6 &&
    value.prayers.every(row) && (value.next === null || (row(value.next) && typeof value.next.tomorrow === 'boolean' &&
      ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(value.next.id) && Number.isSafeInteger(value.next.at))) &&
    (value.plan === null || (value.plan && text(value.plan.name) &&
      [value.plan.read, value.plan.today].every(n => Number.isInteger(n) && n >= 0 && n <= 6236)));
}

export function validAlarm(value: Alarm) {
  return value && Number.isSafeInteger(value.at) && value.at <= Date.now() + 32 * 86400000 &&
    text(value.title) && text(value.body, 512) && text(value.label) &&
    ['default', 'adhan', 'silent'].includes(value.sound);
}

export function exportName(contents: string) {
  if (typeof contents !== 'string' || Buffer.byteLength(contents) > 8 * 1024 * 1024) return null;
  try {
    const data = JSON.parse(contents);
    if (data?.schema === 3 && (typeof data.cipher === 'string' || (data.data && typeof data.sha256 === 'string'))) {
      return 'Al-Muslim-backup.json';
    }
    const categories = ['render', 'schedule', 'promise', 'script', 'storage', 'playback', 'restore', 'offline'];
    if (Array.isArray(data) && data.length <= 50 && data.every(entry =>
      entry && Object.keys(entry).length === 2 && Number.isSafeInteger(entry.when) && categories.includes(entry.kind))) {
      return 'Al-Muslim-errors.json';
    }
  } catch { return null; }
  return null;
}

export function validTimetable(text: string) {
  if (typeof text !== 'string' || text.length > 150000) return false;
  const [first, ...rows] = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const header = first?.split(',') ?? [];
  if (![4, 7].includes(header.length) || !rows.length || rows.length > 366) return false;
  if (!header.every(field => /^[\p{L}\p{M}\p{Zs}]{1,80}$/u.test(field))) return false;
  return rows.every(row => {
    const [date, ...rest] = row.split(',');
    return rest.length + 1 === header.length && /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') &&
      rest.every(cell => /^(?:—|[\p{N}\p{L}\p{M}\p{Zs}\u200e\u200f:]{1,35})$/u.test(cell));
  });
}
