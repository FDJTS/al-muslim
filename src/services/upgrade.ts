export const sections = ['settings', 'location', 'quran', 'adhkar', 'journal'] as const;
export type Section = (typeof sections)[number];
export type Snapshot = Partial<Record<Section, string | null>>;
export const prefix = 'al-muslim:';
export const legacyKey = prefix + 'before-v3';
const rollbackKey = prefix + 'pending-restore';
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function snapshot(db: Store, keys: readonly Section[] = sections): Snapshot {
  return Object.fromEntries(keys.map((k) => [k, db.getItem(prefix + k)]));
}
function parseSnapshot(text: string): Snapshot {
  const parsed = JSON.parse(text);
  if (
    !parsed ||
    Array.isArray(parsed) ||
    typeof parsed !== 'object' ||
    !Object.keys(parsed).length ||
    Object.entries(parsed).some(
      ([k, v]) => !sections.includes(k as Section) || (v !== null && typeof v !== 'string'),
    )
  )
    throw new Error('snapshot');
  return parsed;
}
function apply(db: Store, data: Snapshot) {
  for (const key of sections) {
    const value = data[key];
    if (value === null) db.removeItem(prefix + key);
    else if (typeof value === 'string') db.setItem(prefix + key, value);
  }
}
// This module runs before React starts. No v2 store is rewritten on first launch.
// Keep the original bytes, including unrecognized fields, until explicit deletion.
export function prepareUpgrade(db: Store) {
  const pending = db.getItem(rollbackKey);
  if (pending !== null) {
    apply(db, parseSnapshot(pending));
    db.removeItem(rollbackKey);
  }
  if (db.getItem(prefix + 'schema') === '3') return;
  const data = snapshot(db);
  if (Object.values(data).some((v) => v !== null) && db.getItem(legacyKey) === null)
    db.setItem(legacyKey, JSON.stringify(data));
  db.setItem(prefix + 'schema', '3');
}
export function transact(db: Store, next: Snapshot) {
  const before = snapshot(
    db,
    sections.filter((k) => k in next),
  );
  db.setItem(rollbackKey, JSON.stringify(before));
  try {
    apply(db, next);
    db.removeItem(rollbackKey);
  } catch (error) {
    apply(db, before);
    db.removeItem(rollbackKey);
    throw error;
  }
}
export function restoreLegacy(db: Store) {
  const previous = db.getItem(legacyKey);
  if (!previous) throw new Error('missing');
  transact(db, parseSnapshot(previous));
}
export function resetData(db: Store, keys: Section[]) {
  transact(db, Object.fromEntries(keys.map((k) => [k, null])));
  if (sections.every((k) => keys.includes(k)))
    for (const k of [legacyKey, prefix + 'diagnostics']) db.removeItem(k);
}
