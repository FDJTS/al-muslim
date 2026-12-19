import { it, expect } from 'vitest';
import {
  exportData,
  previewData,
  sections,
  legacyKey,
  prepareUpgrade,
  restoreLegacy,
  restoreData,
  resetData,
} from './backup';
import { clearFaults, faults, recordFault } from './diagnostics';
import { storage } from './storage';

function profile() {
  const records = new Map<string, string>();
  return {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => {
      records.set(key, value);
    },
    removeItem: (key: string) => {
      records.delete(key);
    },
  };
}
const settings = 'al-muslim:settings',
  quran = 'al-muslim:quran',
  pending = 'al-muslim:pending-restore';
it('takes an exact pre-upgrade snapshot once and restores omitted fields and absent keys', () => {
  const db = profile(),
    original = '{"theme":"dark","other":42}';
  db.setItem(settings, original);
  prepareUpgrade(db);
  db.setItem(settings, '{}');
  db.setItem(quran, '{}');
  prepareUpgrade(db);
  restoreLegacy(db);
  expect(db.getItem(settings)).toEqual(original);
  expect(db.getItem(quran)).toBeNull();
  resetData(db, ['quran']);
  expect(db.getItem(legacyKey)).not.toBeNull();
  resetData(db, [...sections]);
  expect(db.getItem(legacyKey)).toBeNull();
});
it('rolls back prior records after a quota failure halfway through applying a backup', () => {
  const db = profile();
  db.setItem(settings, 'previous');
  const save = db.setItem;
  db.setItem = (key, value) => {
    if (key === quran && value === 'new') throw new Error('quota');
    save(key, value);
  };
  expect(() => restoreData(db, { settings: 'updated', quran: 'new' })).toThrow('quota');
  expect(db.getItem(settings)).toBe('previous');
  expect(db.getItem(pending)).toBeNull();
});
it('recovers after an interrupted restore before accessing a profile, rejecting malformed records', () => {
  const db = profile();
  db.setItem(pending, JSON.stringify({ settings: 'old', quran: null }));
  db.setItem(settings, 'partial');
  prepareUpgrade(db);
  expect(db.getItem(settings)).toBe('old');
  db.setItem(pending, JSON.stringify({ settings: 'overwrite', unexpected: 'value' }));
  expect(() => prepareUpgrade(db)).toThrow('snapshot');
  expect(db.getItem(settings)).toBe('old');
});
it('exports only selected sections, refusing file changes, unsupported versions and oversized imports', async () => {
  const db = profile();
  db.setItem(settings, '{"theme":"dark"}');
  const file = await exportData(db, ['settings']);
  expect(Object.keys(await previewData(file))).toEqual(['settings']);
  await expect(previewData(file.replace('"dark"', '"light"'))).rejects.toThrow('integrity');
  await expect(previewData('{"schema":4}')).rejects.toThrow('version');
  await expect(previewData(' '.repeat(8000001))).rejects.toThrow('size');
});
it('round-trips an encrypted profile, rejects a wrong passphrase and uses fresh salt and IV', async () => {
  const db = profile(),
    password = 'حفظ البيانات';
  db.setItem(settings, '{"language":"ar"}');
  const file = await exportData(db, [...sections], password);
  expect(file).not.toContain('language');
  const next = JSON.parse(await exportData(db, [...sections], password));
  expect(next.salt).not.toBe(JSON.parse(file).salt);
  expect(next.iv).not.toBe(JSON.parse(file).iv);
  await expect(previewData(file, 'invalid')).rejects.toThrow();
  const parsed = await previewData(file, password);
  expect(Object.keys(parsed).sort()).toEqual([...sections].sort());
  expect(JSON.parse(parsed.settings!).language).toBe('ar');
});
it('exports only recognized fault codes and timestamps, bounded to 50 entries', () => {
  storage.set(
    'al-muslim:diagnostics',
    JSON.stringify([
      { kind: 'script', when: 10, text: 'sensitive' },
      { kind: 'sensitive', when: 1 },
    ]),
  );
  expect(faults()).toEqual([{ kind: 'script', when: 10 }]);
  for (let i = 0; i < 60; i++) recordFault('storage');
  expect(faults()).toHaveLength(50);
  clearFaults();
  expect(faults()).toEqual([]);
});
