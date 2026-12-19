import { prepareUpgrade } from './upgrade';

// Every persistent store imports this module before reading its first value.
// A failed snapshot permits reads but never overwrites the previous profile.
function resolveStorage() {
  let db: Storage | null = null;
  try {
    db = window.localStorage;
    prepareUpgrade(db);
    return { db, writable: true };
  } catch {
    return { db, writable: false };
  }
}
const backing = typeof window === 'undefined' ? { db: null, writable: false } : resolveStorage();
const session = new Map<string, string | null>();

function persist(key: string, value: string | null) {
  if (backing.writable && backing.db) {
    try {
      if (value === null) backing.db.removeItem(key);
      else backing.db.setItem(key, value);
      return;
    } catch {
      backing.writable = false;
    }
  }
  session.set(key, value);
}

export const storage = {
  get persistent() {
    return backing.writable;
  },
  get(key: string): string | null {
    if (session.has(key)) return session.get(key) ?? null;
    try {
      return backing.db?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    persist(key, value);
  },
  remove(key: string) {
    persist(key, null);
  },
};
