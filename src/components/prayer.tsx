import { Sunrise, Sun, Sunset, CloudSun, Moon, SunDim } from 'lucide-react';
import { PRAYER_IDS, type DayTimes } from '@/domain/prayer/types';
import { useI18n } from '@/i18n';
import { formatTime } from '@/i18n/format';
import { useSettings } from '@/stores/settings';
import { useSavedLocation } from '@/stores/location';
import { useNow } from '@/hooks/useNow';
import styles from './prayer.module.css';
const symbols = { fajr: SunDim, sunrise: Sunrise, dhuhr: Sun, asr: CloudSun, maghrib: Sunset, isha: Moon };
export function Times({ times, next, current }: { times: DayTimes; next?: Date; current?: string | null }) {
  const i = useI18n(),
    { hour12 } = useSettings(),
    timeZone = useSavedLocation()?.timeZone;
  return (
    <dl className={styles.times}>
      {PRAYER_IDS.map((id) => {
        const Icon = symbols[id],
          upcoming = next?.getTime() === +times[id];
        return (
          <div key={id} aria-current={current === id ? 'time' : undefined} data-next={upcoming}>
            <dt>
              <Icon aria-hidden />
              {i.dictionary.prayers[id]}
            </dt>
            <dd>
              <time dateTime={times[id].toISOString()}>{formatTime(i, times[id], { hour12, timeZone })}</time>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
export function Countdown({ until }: { until: Date }) {
  const seconds = Math.max(0, Math.ceil((+until - Number(useNow(1000))) / 1000));
  return (
    <bdi dir="ltr" role="timer">
      {[Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')}
    </bdi>
  );
}
