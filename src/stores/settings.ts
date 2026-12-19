import { DEFAULT_RECITER, RECITER_IDS, type ReciterId } from '@/data/reciters';
import { clampVolume, isAyahRepeat, PLAYBACK_VOLUME, type AyahRepeat } from '@/domain/playback';
import {
  DEFAULT_CALCULATION_METHOD,
  isCalculationMethodId,
  type CalculationMethodId,
} from '@/domain/prayer/methods';
import {
  PRAYER_IDS,
  type PrayerId,
  MADHABS,
  OBLIGATORY_PRAYER_IDS,
  type Madhab,
  type ObligatoryPrayerId,
} from '@/domain/prayer/types';
import { asBoolean, asNumberInRange, asRecord, createPersistentStore, oneOf, useStore } from './createStore';

export const THEME_PREFERENCES = ['system', 'light', 'dark', 'amoled', 'parchment'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

export const NOTIFICATION_SOUNDS = ['adhan', 'default', 'silent'] as const;
export type NotificationSound = (typeof NOTIFICATION_SOUNDS)[number];

export const HIJRI_ADJUSTMENT_RANGE = { min: -2, max: 2 } as const;
export const QURAN_FONT_SCALE = { min: 0.8, max: 1.8, step: 0.1, default: 1 } as const;

export const HOME_SECTIONS = ['reading', 'plans', 'adhkar', 'calendar', 'day'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];
function homeOrder(raw: unknown): HomeSection[] {
  const order = Array.isArray(raw) ? raw.filter((k): k is HomeSection => HOME_SECTIONS.includes(k)) : [];
  return Array.from(new Set([...order, ...HOME_SECTIONS]));
}
export interface Settings {
  railCollapsed: boolean;
  order: HomeSection[];
  theme: ThemePreference;
  offsets: Partial<Record<PrayerId, number>>;
  leadMinutes: number;
  lineHeight: number;
  palette: 'forest' | 'clay';
  home: { simple: boolean; day: boolean; reading: boolean; adhkar: boolean; calendar: boolean; plans: boolean };
  myDay: boolean;
  language: Language;
  /**
   * Calculate prayer times the way the country of the saved location does.
   * When off, `method` and `madhab` below are used instead.
   */
  autoCalculation: boolean;
  method: CalculationMethodId;
  madhab: Madhab;
  hour12: boolean;
  notifications: {
    enabled: boolean;
    prayers: Record<ObligatoryPrayerId, boolean>;
    /** The adhan, or the device's ordinary notification sound. */
    sound: NotificationSound;
  };
  haptics: boolean;
  keepAwake: boolean;
  /** Days added to the calculated Hijri date to match a local moon sighting. */
  hijriAdjustment: number;
  quranFontScale: number;
  /** Whose recitation is played when listening to the Quran. */
  reciter: ReciterId;
  /** How many times each ayah is heard. 1 is once; 0 repeats until you move on. */
  ayahRepeat: AyahRepeat;
  /** Loudness of recitation and the adhan inside the app, from 0 to 1. */
  playbackVolume: number;
  onboarded: boolean;
}

function detectLanguage(): Language {
  try {
    const preferred = navigator.languages?.[0] ?? navigator.language ?? '';
    return preferred.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

function detectHour12(): boolean {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;
  } catch {
    return true;
  }
}

export function sanitizeSettings(raw: unknown): Settings {
  const data = asRecord(raw);
  const notifications = asRecord(data.notifications);
  const prayers = asRecord(notifications.prayers);

  const home = asRecord(data.home);
  return {
    railCollapsed: asBoolean(data.railCollapsed, false),
    order: homeOrder(data.order),
    offsets: Object.fromEntries(
      PRAYER_IDS.map((id) => [id, Math.round(asNumberInRange(asRecord(data.offsets)[id], -60, 60, 0))]),
    ),
    leadMinutes: Math.round(asNumberInRange(data.leadMinutes, 0, 60, 0)),
    lineHeight: asNumberInRange(data.lineHeight, 2, 3.4, 2.55),
    palette: oneOf(data.palette, ['forest', 'clay'], 'forest'),
    home: {
      simple: asBoolean(home.simple, false),
      day: asBoolean(home.day, true),
      reading: asBoolean(home.reading, true),
      adhkar: asBoolean(home.adhkar, true),
      calendar: asBoolean(home.calendar, true),
      plans: asBoolean(home.plans, true),
    },
    myDay: asBoolean(data.myDay, false),
    theme: oneOf(data.theme, THEME_PREFERENCES, data.theme == null ? 'light' : 'system'),
    language: oneOf(data.language, LANGUAGES, detectLanguage()),
    autoCalculation: asBoolean(data.autoCalculation, true),
    method: isCalculationMethodId(data.method) ? data.method : DEFAULT_CALCULATION_METHOD,
    madhab: oneOf(data.madhab, MADHABS, 'shafi'),
    hour12: asBoolean(data.hour12, detectHour12()),
    notifications: {
      enabled: asBoolean(notifications.enabled, false),
      prayers: Object.fromEntries(OBLIGATORY_PRAYER_IDS.map((id) => [id, asBoolean(prayers[id], true)])) as Record<
        ObligatoryPrayerId,
        boolean
      >,
      sound: oneOf(notifications.sound, NOTIFICATION_SOUNDS, 'default'),
    },
    haptics: asBoolean(data.haptics, true),
    keepAwake: asBoolean(data.keepAwake, false),
    hijriAdjustment: Math.round(
      asNumberInRange(data.hijriAdjustment, HIJRI_ADJUSTMENT_RANGE.min, HIJRI_ADJUSTMENT_RANGE.max, 0),
    ),
    quranFontScale: asNumberInRange(
      data.quranFontScale,
      QURAN_FONT_SCALE.min,
      QURAN_FONT_SCALE.max,
      QURAN_FONT_SCALE.default,
    ),
    reciter: oneOf(data.reciter, RECITER_IDS, DEFAULT_RECITER),
    ayahRepeat: isAyahRepeat(data.ayahRepeat) ? data.ayahRepeat : 1,
    playbackVolume: clampVolume(
      typeof data.playbackVolume === 'number' ? data.playbackVolume : PLAYBACK_VOLUME.default,
    ),
    onboarded: asBoolean(data.onboarded, false),
  };
}

export const settingsStore = createPersistentStore<Settings>('settings', sanitizeSettings);

export function useSettings(): Settings {
  return useStore(settingsStore);
}

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set((previous) => ({ ...previous, ...patch }));
}

export function updateNotificationSettings(patch: Partial<Settings['notifications']>): void {
  settingsStore.set((previous) => ({
    ...previous,
    notifications: { ...previous.notifications, ...patch },
  }));
}
