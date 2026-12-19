import { useState } from 'react';
import { Link } from 'react-router';
import {
  MapPin,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  BookOpen,
  NotebookPen,
  CalendarDays,
  BookMarked,
  Sun,
  Moon,
  BellOff,
  type LucideIcon,
} from 'lucide-react';
import { LocationDialog } from '@/components/LocationDialog';
import { Countdown, Times } from '@/components/prayer';
import { useCopy } from '@/components/Page';
import { surahDisplayName } from '@/components/quran';
import { useLivePrayerState, useToday } from '@/hooks/usePrayerTimes';
import { useNotificationControls } from '@/hooks/useNotificationControls';
import { usePageTitle } from '@/hooks/useDeviceFeatures';
import { useSettings, type HomeSection } from '@/stores/settings';
import { useQuranState } from '@/stores/quran';
import { useJournal, dailyPortion } from '@/stores/journal';
import { useI18n } from '@/i18n';
import { formatTime, formatHijri, formatGregorian, formatWeekday, formatLocation } from '@/i18n/format';
import { getSurah } from '@/services/quranRepository';
import { notableDay, toHijri } from '@/domain/hijri';
import { civilDateKey, weekdayOf, addDays, civilDateInZone, sameCivilDate } from '@/domain/time';
import styles from '@/components/prayer.module.css';

function AlertNotice() {
  const { status } = useNotificationControls(),
    { t } = useI18n();
  if (!status) return null;
  const problem =
    status.permission === 'denied'
      ? t('settings.notificationsDenied')
      : status.channelBlocked
        ? t('settings.categoryMuted')
        : status.batteryRestricted
          ? t('settings.statusRestricted')
          : status.error
            ? t('settings.notificationsUnavailable')
            : null;
  return (
    problem && (
      <Link to="/settings?find=notifications" className="item">
        <BellOff />
        <span>{problem}</span>
      </Link>
    )
  );
}
export default function HomePage() {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    { home, hour12, hijriAdjustment, myDay, order, notifications } = useSettings();
  const { lastRead } = useQuranState(),
    { plans } = useJournal();
  const [city, setCity] = useState(false);
  const { now, state } = useLivePrayerState();
  const today = useToday(now),
    day = civilDateKey(today),
    hijri = toHijri(today, hijriAdjustment);
  usePageTitle(t('nav.home'), t('app.name'));
  const next = state.kind === 'ready' ? state.status.next : null;
  const current = state.kind === 'ready' ? state.status.current : null;
  const scene = current === 'dhuhr' && weekdayOf(today) === 5 ? 'friday' : (current ?? 'sunrise');
  const period =
    state.kind === 'ready'
      ? now >= state.times.asr || now < state.times.fajr
        ? 'evening'
        : 'morning'
      : now.getHours() >= 15
        ? 'evening'
        : 'morning';
  const plan = plans.find((p) => p.start <= day && p.read < 6236);
  const reading = lastRead && getSurah(lastRead.surah);
  const upcoming = Array.from({ length: 45 }, (_, offset) =>
    toHijri(addDays(today, offset), hijriAdjustment),
  ).find((d) => notableDay(d.month, d.day));
  type Activity = { to: string; Icon: LucideIcon; title: string; detail: string };
  const activities: Record<HomeSection, Activity> = {
    reading: {
      Icon: BookOpen,
      to: reading && lastRead ? '/quran/' + lastRead.surah + '?ayah=' + lastRead.ayah : '/quran',
      title: t(reading ? 'home.continueReading' : 'home.startReading'),
      detail:
        reading && lastRead
          ? t('quran.ayahRef', { surah: surahDisplayName(i, reading), ayah: lastRead.ayah })
          : t('quran.title') + ' · ' + t('quran.surahs') + ' 114',
    },
    plans: {
      Icon: BookMarked,
      to: '/khatma',
      title: c('Daily portion', 'ورد اليوم'),
      detail: plan
        ? plan.name + ' · ' + t('quran.ayahCount', { count: dailyPortion(plan, day) })
        : c('Plan a khatma', 'ضع خطة للختمة'),
    },
    adhkar: {
      Icon: period === 'morning' ? Sun : Moon,
      to: '/adhkar/' + period,
      title: c(i.dictionary.adhkar.categories[period] + ' adhkar', i.dictionary.adhkar.categories[period]),
      detail: i.dictionary.adhkar.categoryHints[period],
    },
    calendar: {
      Icon: CalendarDays,
      to: hijri.month === 9 ? '/ramadan' : '/calendar',
      title: hijri.month === 9 ? i.dictionary.hijriMonths[8]! : t('nav.calendar'),
      detail: upcoming
        ? i.dictionary.calendar.events[notableDay(upcoming.month, upcoming.day)!] +
          ' · ' +
          formatHijri(i, upcoming, false)
        : c('Browse the month', 'تصفّح أيام الشهر'),
    },
    day: {
      Icon: NotebookPen,
      to: '/day',
      title: c('My day', 'يومي'),
      detail: c('Open personal journal', 'افتح سجل العبادات'),
    },
  };
  const visible = order.filter((k) =>
    home.simple ? k === 'reading' || k === 'adhkar' : home[k] && (k !== 'day' || myDay),
  );
  const controls = (
    <>
      {state.kind !== 'no-location' && (
        <button className="plain" onClick={() => setCity(true)}>
          <MapPin />
          {formatLocation(i, state.location)}
          <ChevronDown />
        </button>
      )}
      <Link
        className="button"
        title={c('Customize', 'تخصيص')}
        aria-label={c('Customize', 'تخصيص')}
        to="/settings?find=home"
      >
        <SlidersHorizontal />
      </Link>
    </>
  );
  return (
    <div className={styles.home}>
      {state.kind === 'ready' && next ? (
        <>
          <section className={styles.scene} data-home-scene={scene}>
            <picture>
              <source media="(max-width:600px)" srcSet={'./art/mobile/' + scene + '.svg'} />
              <img src={'./art/' + scene + '.svg'} alt="" />
            </picture>
            <div className={styles.tools}>{controls}</div>
            <Link className={styles.date} to="/calendar">
              <span>{formatWeekday(i, today)}</span>
              <h1>{formatHijri(i, hijri)}</h1>
              <span>{formatGregorian(i, today)}</span>
            </Link>
            <div className={styles.next}>
              <span>
                {t('home.nextPrayer')} ·{' '}
                {sameCivilDate(today, civilDateInZone(next.time, state.timeZone))
                  ? t('common.today')
                  : c('Tomorrow', 'غدًا')}
              </span>
              <h2>
                {i.dictionary.prayers[next.id]}
                <time dateTime={next.time.toISOString()}>
                  {formatTime(i, next.time, { hour12, timeZone: state.timeZone })}
                </time>
              </h2>
              <p>
                <Countdown until={next.time} /> <span>{c('remaining', 'متبقي')}</span>
              </p>
            </div>
          </section>
          <section className={styles.schedule}>
            <div className="between">
              <h2>{t('home.todaysTimes')}</h2>
              <Link to="/prayers">
                {t('home.allTimes')} <ChevronRight />
              </Link>
            </div>
            <Times times={state.times} next={next.time} current={current} />
            {weekdayOf(today) === 5 && (
              <small>
                {c(
                  'Dhuhr is calculated. Check Friday service times with your mosque.',
                  'المعروض وقت الظهر المحسوب. راجع مسجدك لمعرفة موعد الجمعة.',
                )}
              </small>
            )}
          </section>
        </>
      ) : (
        <>
          <div className={styles.today}>
            <Link to="/calendar">
              <h1>{formatHijri(i, hijri)}</h1>
              <span>{formatGregorian(i, today, 'full')}</span>
            </Link>
            <div className="row">{controls}</div>
          </div>
          <section className={'panel ' + styles.unset}>
            <div className="stack">
              <h2>{t(state.kind === 'no-location' ? 'home.locationNeededTitle' : 'home.timesUnavailableTitle')}</h2>
              <p>
                {state.kind === 'no-location'
                  ? t('home.locationNeededBody')
                  : c('Check the city and prayer adjustments.', 'راجع المدينة وتعديلات المواقيت.')}
              </p>
              <button onClick={() => setCity(true)} className="primary">
                {t('location.chooseCity')}
              </button>
            </div>
            <img src="./art/qiblah.svg" alt="" />
          </section>
        </>
      )}
      {!!visible.length && (
        <section className={styles.actions} aria-label={t('home.shortcuts')}>
          {visible.map((key) => {
            const { Icon, to, title, detail } = activities[key];
            return (
              <Link key={key} to={to} className={styles.feature}>
                <Icon />
                <div>
                  <h3>{title}</h3>
                  <small>{detail}</small>
                </div>
                <ChevronRight />
              </Link>
            );
          })}
        </section>
      )}
      {notifications.enabled && <AlertNotice />}
      {city && <LocationDialog onClose={() => setCity(false)} />}
    </div>
  );
}
