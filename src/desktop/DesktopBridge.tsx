import { useEffect, useState } from 'react';
import { toHijri } from '@/domain/hijri';
import { PRAYER_IDS } from '@/domain/prayer/types';
import { civilDateInZone, civilDateKey, sameCivilDate } from '@/domain/time';
import { TOTAL_AYAHS } from '@/domain/quran/types';
import { usePrayerState, useToday } from '@/hooks/usePrayerTimes';
import { useI18n } from '@/i18n';
import { formatHijri, formatLocation, formatTime } from '@/i18n/format';
import { useJournal, dailyPortion } from '@/stores/journal';
import { adhanPlayer } from '@/services/adhanPlayer';
import { useSavedLocation } from '@/stores/location';
import { useSettings } from '@/stores/settings';
import type { DesktopAPI, Destination } from '../../desktop/contracts.cjs';

const destinations: Record<Destination, string> = {
  home: '/',
  quran: '/quran',
  khatma: '/khatma',
  settings: '/settings',
  about: '/about',
  morning: '/adhkar/morning',
  evening: '/adhkar/evening',
};

function ConnectedDesktop({ api }: { api: DesktopAPI }) {
  const [now, setNow] = useState(() => new Date());
  const i18n = useI18n();
  const settings = useSettings();
  const location = useSavedLocation();
  const state = usePrayerState(now);
  const today = useToday(now);
  const { plans } = useJournal();

  useEffect(() => {
    const disconnect = [
      api.onTick(() => setNow(new Date())),
      api.onNavigate((target) => {
        window.location.hash = destinations[target];
      }),
      api.onSound((label) => adhanPlayer.play(label)),
    ];
    return () => disconnect.forEach((fn) => fn());
  }, [api]);

  useEffect(() => {
    const next = state.kind === 'ready' ? state.status.next : null;
    const date = civilDateKey(today);
    const plan = plans.find((p) => p.start <= date && p.read < TOTAL_AYAHS) ?? plans[0];
    const timeZone = location?.timeZone;
    const time = (date: Date) => formatTime(i18n, date, { timeZone, hour12: settings.hour12 });
    void api.publish({
      rtl: i18n.direction === 'rtl',
      mode: settings.theme,
      palette: settings.palette,
      location: formatLocation(i18n, location),
      hijri: formatHijri(i18n, toHijri(today, settings.hijriAdjustment)),
      scene: state.kind === 'ready' ? (state.status.current ?? 'sunrise') : 'empty',
      next: next && {
        id: next.id,
        name: i18n.dictionary.prayers[next.id],
        time: time(next.time),
        at: next.time.getTime(),
        tomorrow: !sameCivilDate(today, civilDateInZone(next.time, timeZone)),
      },
      prayers:
        state.kind === 'ready'
          ? PRAYER_IDS.map((id) => ({
              name: i18n.dictionary.prayers[id],
              time: time(state.times[id]),
            }))
          : [],
      plan: plan ? { name: plan.name, read: plan.read, today: dailyPortion(plan, date) } : null,
    });
  }, [api, i18n, settings, location, state, today, plans]);
  return null;
}

export function DesktopBridge() {
  return window.alMuslimDesktop ? <ConnectedDesktop api={window.alMuslimDesktop} /> : null;
}
