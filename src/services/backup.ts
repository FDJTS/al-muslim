import { prefix, sections, transact, type Section, type Snapshot, type Store } from './upgrade';
export { sections, legacyKey, prepareUpgrade, resetData, restoreLegacy, type Section } from './upgrade';
import { sanitizeSettings } from '@/stores/settings';
import { sanitizeAdhkarProgress } from '@/stores/adhkar';
import { sanitizeLocation } from '@/stores/location';
import { sanitizeQuranState } from '@/stores/quran';
import { sanitizeJournal } from '@/stores/journal';
import { asRecord } from '@/stores/createStore';

const validators = {
  settings: sanitizeSettings,
  location: sanitizeLocation,
  quran: sanitizeQuranState,
  adhkar: sanitizeAdhkarProgress,
  journal: sanitizeJournal,
};
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, entry) =>
    entry && typeof entry === 'object' && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : entry,
  );
}
async function digest(data: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
}
const encode = (bytes: ArrayBuffer | Uint8Array) => {
  const data = new Uint8Array(bytes);
  let text = '';
  for (let i = 0; i < data.length; i += 16384) text += String.fromCharCode(...data.subarray(i, i + 16384));
  return btoa(text);
};
const decode = (value: unknown) => {
  if (typeof value !== 'string') throw new Error('format');
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
};
async function backupKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function exportData(db: Store, keys: readonly Section[] = sections, password = '') {
  const data = Object.fromEntries(
    keys.map((k) => [k, validators[k](JSON.parse(db.getItem(prefix + k) ?? 'null'))]),
  );
  const plain = JSON.stringify({ schema: 3, data, sha256: await digest(canonical(data)) });
  if (!password) return plain;
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await backupKey(password, salt),
    new TextEncoder().encode(plain),
  );
  return JSON.stringify({ schema: 3, cipher: encode(cipher), salt: encode(salt), iv: encode(iv) });
}
export async function previewData(text: string, password = ''): Promise<Snapshot> {
  if (text.length > 8_000_000) throw new Error('size');
  let payload = asRecord(JSON.parse(text));
  if (payload.schema !== 3) throw new Error('version');
  if ('cipher' in payload) {
    const salt = decode(payload.salt),
      iv = decode(payload.iv);
    if (salt.length !== 16 || iv.length !== 12 || !password) throw new Error('format');
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await backupKey(password, salt),
      decode(payload.cipher),
    );
    payload = asRecord(JSON.parse(new TextDecoder().decode(plain)));
  }
  const data = asRecord(payload.data);
  if (payload.schema !== 3 || !Object.keys(data).length || payload.sha256 !== (await digest(canonical(data))))
    throw new Error('integrity');
  const result: Snapshot = {};
  for (const key of Object.keys(data)) {
    if (!Object.hasOwn(validators, key)) throw new Error('section');
    const section = key as Section;
    const checked = validators[section](data[section]);
    if (canonical(checked) !== canonical(data[section])) throw new Error('invalid');
    result[section] = JSON.stringify(checked);
  }
  return result;
}
export function restoreData(db: Store, data: Snapshot) {
  transact(db, data);
}
export function download(text: string, filename: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
