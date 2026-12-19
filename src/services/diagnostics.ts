import { storage } from './storage';

const key = 'al-muslim:diagnostics';
const types = ['render', 'schedule', 'promise', 'script', 'storage', 'playback', 'restore', 'offline'] as const;
type Kind = (typeof types)[number];
// Never capture messages, stack traces, URLs, user identifiers or content.
export function faults() {
  try {
    const list: unknown = JSON.parse(storage.get(key) ?? '[]');
    if (Array.isArray(list))
      return list
        .filter((entry) => entry && types.includes(entry.kind) && Number.isSafeInteger(entry.when))
        .map(({ kind, when }) => ({ kind, when }))
        .slice(-50);
  } catch {
    return [];
  }
  return [];
}
export function recordFault(kind: Kind) {
  storage.set(key, JSON.stringify([...faults().slice(-49), { kind, when: Date.now() }]));
}
export function clearFaults() {
  storage.remove(key);
}
