import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { toHijri } from '@/domain/hijri';
import { TOTAL_AYAHS } from '@/domain/quran/types';
import { dailyPortion, type Plan } from '@/stores/journal';
import type { Settings } from '@/stores/settings';
import { calculateDayTimes } from '@/domain/prayer/calculate';
import type { CalculationMethodId } from '@/domain/prayer/methods';
import { PRAYER_IDS, type Coordinates, type Madhab, type PrayerId } from '@/domain/prayer/types';
import { addDays, civilDateInZone, civilDateKey } from '@/domain/time';
import type { I18n } from '@/i18n';
import { formatHijri, formatTime } from '@/i18n/format';

export type WidgetKind = 'next' | 'times';

export interface WidgetPrayer {
  id: PrayerId;
  name: string;
  /** Epoch milliseconds, for ordering and the live countdown. */
  at: number;
  /** Clock time, already formatted for display. */
  time: string;
}

export interface WidgetDay {
  /** Civil date at the user's location, YYYY-MM-DD. */
  date: string;
  hijri: string;
  prayers: WidgetPrayer[];
}

/**
 * Everything the Android home screen widgets show. The widgets calculate and
 * translate nothing themselves: the schedule is worked out here, with the same
 * code as the rest of the app, and handed over ready to display.
 */
export interface WidgetPayload {
  version: 1;
  rtl: boolean;
  theme: Settings['theme'];
  palette: Settings['palette'];
  /** IANA zone of the location, or null to use the device zone. */
  timeZone: string | null;
  location: string;
  labels: { nextPrayer: string; today: string; tomorrow: string; open: string; remaining: string };
  /** Shown instead of prayer times when there is nothing to show (no location yet). */
  message: string | null;
  days: WidgetDay[];
  /** Independent of location permission and the availability of prayer times. */
  calendar: Record<string, { hijri: string; portion?: string; progress?: string }>;
}

export interface WidgetPayloadInput {
  i18n: I18n;
  theme?: Settings['theme'];
  palette?: Settings['palette'];
  now: Date;
  location: (Coordinates & { timeZone?: string }) | null;
  locationLabel: string;
  method: CalculationMethodId;
  madhab: Madhab;
  hour12: boolean;
  hijriAdjustment: number;
  offsets?: Partial<Record<PrayerId, number>>;
  plans?: Plan[];
}

/** How far ahead the widgets can run without the app being opened. */
export const WIDGET_HORIZON_DAYS = 30;

export function buildWidgetPayload(input: WidgetPayloadInput): WidgetPayload {
  const { i18n, now, location, method, madhab, hour12, hijriAdjustment } = input;
  const payload: WidgetPayload = {
    version: 1,
    rtl: i18n.direction === 'rtl',
    theme: input.theme ?? 'system',
    palette: input.palette ?? 'forest',
    timeZone: location?.timeZone ?? null,
    location: input.locationLabel,
    labels: {
      nextPrayer: i18n.t('home.nextPrayer'),
      today: i18n.t('home.todaysTimes'),
      tomorrow: i18n.language === 'ar' ? 'غدًا' : 'Tomorrow',
      open: i18n.t('widgets.openApp'),
      remaining: i18n.t('widgets.remaining'),
    },
    message: location ? null : i18n.t('widgets.setLocation'),
    days: [],
    calendar: {},
  };

  const start = civilDateInZone(now, location?.timeZone);
  const numbers = new Intl.NumberFormat(i18n.locale, { useGrouping: false });
  for (let offset = 0; offset < WIDGET_HORIZON_DAYS; offset += 1) {
    const date = addDays(start, offset);
    const key = civilDateKey(date);
    const hijri = formatHijri(i18n, toHijri(date, hijriAdjustment));
    const plan = input.plans?.find((item) => item.start <= key && item.read < TOTAL_AYAHS);
    payload.calendar[key] = { hijri };
    if (plan) {
      payload.calendar[key].portion = i18n.t('quran.ayahCount', { count: dailyPortion(plan, key) });
    }
    const progress = plan ?? input.plans?.[0];
    if (progress) {
      payload.calendar[key].progress =
        `\u2066${numbers.format(progress.read)} / ${numbers.format(TOTAL_AYAHS)}\u2069`;
    }
    if (!location) continue;
    const times = calculateDayTimes({ date, coordinates: location, method, madhab, offsets: input.offsets });
    if (!times) continue;
    payload.days.push({
      date: key,
      hijri,
      prayers: PRAYER_IDS.map((id) => ({
        id,
        name: i18n.t(`prayers.${id}`),
        at: times[id].getTime(),
        time: formatTime(i18n, times[id], { hour12, timeZone: location.timeZone }),
      })),
    });
  }
  if (location && payload.days.length === 0) payload.message = i18n.t('home.timesUnavailableTitle');
  return payload;
}

interface PrayerWidgetsPlugin {
  addListener(eventName: 'openSection', listener: (data: { path: string }) => void): Promise<PluginListenerHandle>;
  update(options: { data: string }): Promise<void>;
  pin(options: { widget: WidgetKind }): Promise<{ supported: boolean }>;
}

const PrayerWidgets = registerPlugin<PrayerWidgetsPlugin>('PrayerWidgets');

/** Home screen widgets exist in the Android app only. */
export const widgetsSupported = Capacitor.getPlatform() === 'android';

// Widget intents can also arrive while the app is running. Only navigate to local routes.
if (widgetsSupported && typeof window !== 'undefined') {
  const destinations = new Set([
    '/prayers',
    '/quran',
    '/adhkar/morning',
    '/adhkar/evening',
    '/khatma',
    '/calendar',
  ]);
  void PrayerWidgets.addListener('openSection', ({ path }) => {
    if (destinations.has(path)) window.location.hash = path;
  }).catch(() => undefined);
}

export async function updateWidgets(payload: WidgetPayload): Promise<void> {
  if (!widgetsSupported) return;
  try {
    await PrayerWidgets.update({ data: JSON.stringify(payload) });
  } catch {
    // Widgets are an extra; a failed update must never disturb the app.
  }
}

/** Asks the launcher to place a widget. Resolves to false when the launcher cannot do that. */
export async function pinWidget(widget: WidgetKind): Promise<boolean> {
  if (!widgetsSupported) return false;
  try {
    return (await PrayerWidgets.pin({ widget })).supported;
  } catch {
    return false;
  }
}
