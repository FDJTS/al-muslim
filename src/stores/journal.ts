import { TOTAL_AYAHS } from '@/domain/quran/types';
import { divisions, sectionAt, type Division } from '@/domain/quran/divisions';
import { SURAHS } from '@/services/quranRepository';
import { asRecord, createPersistentStore, useStore } from './createStore';
import { sanitizeLocation, type SavedLocation } from './location';

export { verseAt } from '@/domain/quran/divisions';

export type PortionUnit = 'ayah' | Division;
export interface Plan {
  id: string;
  name: string;
  start: string;
  end: string;
  /** Always an inclusive count of manually confirmed, consecutive ayahs. */
  read: number;
  unit?: PortionUnit;
  lastDay?: string;
  todayRead?: number;
}
export interface Journal {
  plans: Plan[];
  goals?: string[];
  days: Record<string, string[]>;
  favorites: string[];
  places: SavedLocation[];
  queue: number[];
  lastAudio: { surah: number; ayah: number } | null;
}
export function validDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function validPlan(plan: Plan) {
  return (
    plan &&
    typeof plan.id === 'string' &&
    plan.id.length <= 64 &&
    !!plan.id.trim() &&
    typeof plan.name === 'string' &&
    plan.name.length <= 80 &&
    !!plan.name.trim() &&
    validDate(plan.start) &&
    validDate(plan.end) &&
    plan.start <= plan.end &&
    Number.isInteger(plan.read) &&
    plan.read >= 0 &&
    plan.read <= TOTAL_AYAHS &&
    (plan.unit === undefined || ['ayah', 'page', 'juz', 'hizb'].includes(plan.unit)) &&
    (plan.lastDay === undefined || validDate(plan.lastDay)) &&
    (plan.todayRead === undefined ||
      (Number.isInteger(plan.todayRead) && plan.todayRead >= 0 && plan.todayRead <= plan.read))
  );
}
const strings = (items: unknown): string[] =>
  Array.isArray(items)
    ? [...new Set(items.filter((x) => typeof x === 'string' && x.length <= 100))].slice(0, 500)
    : [];
export function sanitizeJournal(input: unknown): Journal {
  const data = asRecord(input);
  const days: Journal['days'] = {};
  for (const [day, items] of Object.entries(asRecord(data.days))) if (validDate(day)) days[day] = strings(items);
  const { surah, ayah } = asRecord(data.lastAudio);
  const plans: Plan[] = [];
  const ids = new Set<string>();
  for (const plan of Array.isArray(data.plans) ? data.plans : []) {
    if (!validPlan(plan) || ids.has(plan.id)) continue;
    const { id, name, read, start, end, lastDay, todayRead, unit } = plan;
    ids.add(id);
    plans.push({ id, name, read, start, end, lastDay, todayRead, unit });
  }
  const goals = strings(data.goals)
    .filter((g) => g.trim() === g && g.length > 0 && g.length <= 60)
    .slice(0, 10);
  return {
    plans,
    days,
    ...(goals.length ? { goals } : {}),
    favorites: strings(data.favorites),
    places: Array.isArray(data.places) ? data.places.map(sanitizeLocation).filter((x) => x !== null) : [],
    queue: Array.isArray(data.queue)
      ? data.queue.filter((n) => Number.isInteger(n) && n >= 1 && n <= SURAHS.length)
      : [],
    lastAudio:
      typeof surah === 'number' &&
      typeof ayah === 'number' &&
      Number.isInteger(surah) &&
      Number.isInteger(ayah) &&
      ayah > 0 &&
      ayah <= (SURAHS[surah - 1]?.ayahs ?? 0)
        ? { surah, ayah }
        : null,
  };
}
export const journalStore = createPersistentStore('journal', sanitizeJournal);
export function useJournal() {
  return useStore(journalStore);
}
export function updateJournal(patch: Partial<Journal>) {
  journalStore.set((prev) => sanitizeJournal({ ...prev, ...patch }));
}

export function daysInclusive(start: string, end: string) {
  return 1 + (Date.parse(end) - Date.parse(start)) / 86400000;
}
export function planEnd(start: string, days: number) {
  if (!validDate(start) || !Number.isInteger(days) || days < 1 || days > 3650) return '';
  const end = new Date(Date.parse(start) + (days - 1) * 86400000).toISOString().slice(0, 10);
  return validDate(end) ? end : '';
}
export function loggedToday(plan: Plan, today: string) {
  return plan.lastDay === today ? (plan.todayRead ?? 0) : 0;
}

/**
 * Compute the target from the start-of-day position so checking off part of
 * today's portion never moves the goal. An overdue plan catches up on the
 * selected day. Unit-based schedules finish at actual Medina boundaries.
 */
export function dailyPortion(plan: Plan, today: string) {
  if (today < plan.start || plan.read === TOTAL_AYAHS) return 0;
  const days = Math.max(1, daysInclusive(today, plan.end));
  const done = loggedToday(plan, today);
  const before = plan.read - done;
  const unit = plan.unit ?? 'ayah';
  if (unit === 'ayah') return Math.max(0, Math.ceil((TOTAL_AYAHS - before) / days) - done);
  const starts = divisions[unit];
  const first = sectionAt(starts, before + 1) - 1;
  const units = Math.ceil((starts.length - first) / days);
  const boundary = (starts[first + units] ?? TOTAL_AYAHS + 1) - 1;
  return Math.max(0, boundary - plan.read);
}

export function recordPortion(plan: Plan, today: string, count: number): Plan {
  if (
    !validDate(today) ||
    today < plan.start ||
    !Number.isInteger(count) ||
    count < 1 ||
    plan.read + count > TOTAL_AYAHS
  )
    throw new RangeError('Invalid portion');
  return { ...plan, read: plan.read + count, lastDay: today, todayRead: loggedToday(plan, today) + count };
}
export function toggleDay(day: string, key: string) {
  const { days } = journalStore.get();
  const current = days[day] ?? [];
  updateJournal({
    days: { ...days, [day]: current.includes(key) ? current.filter((k) => k !== key) : [...current, key] },
  });
}
