import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Page, useCopy } from '@/components/Page';
import { Times } from '@/components/prayer';
import { useI18n } from '@/i18n';
import { formatTime, formatGregorian, formatHijri } from '@/i18n/format';
import { useToday, useCalculation, useDayTimes } from '@/hooks/usePrayerTimes';
import { useNow } from '@/hooks/useNow';
import { useSettings } from '@/stores/settings';
import { useSavedLocation } from '@/stores/location';
import { calculateDayTimes } from '@/domain/prayer/calculate';
import { PRAYER_IDS } from '@/domain/prayer/types';
import { toHijri, hijriMonthView } from '@/domain/hijri';
import { civilDateKey, addDays, weekdayOf, civilDateInZone } from '@/domain/time';
import { validDate } from '@/stores/journal';
import { download } from '@/services/backup';
import { isNative } from '@/services/platform';
import { nativeFilesAvailable, saveNativeFile } from '@/services/nativeFiles';

export default function PrayerTimesPage({ ramadan = false }: { ramadan?: boolean }) {
  const now = useNow(60000),
    today = useToday(now),
    i = useI18n(),
    { t } = i,
    c = useCopy();
  const { hour12, hijriAdjustment, offsets } = useSettings(),
    location = useSavedLocation(),
    { method, madhab } = useCalculation();
  const [params] = useSearchParams();
  const [exportError, failed] = useState(false);
  const [selected, set] = useState(params.get('date') ?? ''),
    [yearly, annual] = useState(false);
  const date = validDate(selected) ? civilDateInZone(new Date(selected + 'T12:00:00Z'), 'UTC') : today;
  const times = useDayTimes(date),
    { year, month } = date;
  const hijri = toHijri(date, hijriAdjustment);
  const rows = useMemo(() => {
    if (!location) return [];
    const start = { year, month: yearly ? 1 : month, day: 1 };
    const days = ramadan
      ? hijriMonthView(hijri.year + Number(hijri.month > 9), 9, hijriAdjustment).days.map((d) => d.civil)
      : Array.from({ length: yearly ? 366 : 31 }, (_, n) => addDays(start, n)).filter((d) =>
          yearly ? d.year === year : d.month === month,
        );
    return days.map((day) => ({
      day,
      times: calculateDayTimes({ coordinates: location, date: day, method, madhab, offsets }),
    }));
  }, [location, year, month, yearly, ramadan, hijri.year, hijri.month, hijriAdjustment, method, madhab, offsets]);
  const keys = ramadan ? (['fajr', 'maghrib'] as const) : PRAYER_IDS;
  const table = rows.map(({ day, times }, k) => [
    civilDateKey(day),
    ...(ramadan ? [String(k + 1)] : []),
    ...keys.map((key) => (times ? formatTime(i, times[key], { hour12, timeZone: location?.timeZone }) : '—')),
  ]);
  const header = [
    t('calendar.gregorian'),
    ...(ramadan ? [c('Ramadan', 'رمضان')] : []),
    ...keys.map((k) => i.dictionary.prayers[k]),
  ];
  const saveCsv = async () => {
    const csv = '\uFEFF' + [header, ...table].map((row) => row.join(',')).join('\r\n');
    const filename = 'prayers-' + year + '.csv';
    failed(false);
    try {
      if (isNative) await saveNativeFile(filename, csv);
      else if (window.alMuslimDesktop) await window.alMuslimDesktop.saveCsv(csv);
      else download(csv, filename, 'text/csv');
    } catch {
      failed(true);
    }
  };
  return (
    <Page
      title={ramadan ? c('Ramadan timetable', 'إمساكية رمضان') : t('prayerTimes.title')}
      actions={<Link to="/settings?find=prayer">{t('prayerTimes.details')}</Link>}
    >
      <div className="between noPrint">
        <label>
          {t('calendar.gregorian')}{' '}
          <input
            type="date"
            min="1900-01-01"
            max="2200-12-31"
            value={civilDateKey(date)}
            onChange={(e) => e.target.validity.valid && set(e.target.value)}
          />
        </label>
        <div className="row">
          {([-1, 0, 1] as const).map((n) => (
            <button key={n} onClick={() => set(n ? civilDateKey(addDays(date, n)) : '')}>
              {t(n === 0 ? 'common.today' : n === 1 ? 'prayerTimes.nextDay' : 'prayerTimes.previousDay')}
            </button>
          ))}
        </div>
      </div>
      <p>
        {formatGregorian(i, date, 'full')} · {formatHijri(i, hijri)}
      </p>
      {!location ? (
        <Link to="/settings?find=location">{t('home.locationNeededTitle')}</Link>
      ) : (
        <>
          {ramadan ? (
            <section className="panel">
              <img src="./art/ramadan.svg" alt="" className="heroArt" />
              <p>
                {c(
                  'Suhoor ends at Fajr. Iftar begins at Maghrib. Dates are estimates until the local sighting.',
                  'ينتهي السحور عند الفجر ويبدأ الإفطار عند المغرب. التواريخ تقديرية حتى ثبوت الرؤية.',
                )}
              </p>
              {hijri.month === 9 && (
                <p>
                  {c('Days left after today', 'الأيام المتبقية بعد اليوم')} · {rows.length - hijri.day}
                </p>
              )}
              <Link to="/khatma">{c('Plan a khatma', 'خطة الختمة')}</Link>
            </section>
          ) : (
            <>
              {times ? <Times times={times} /> : <p role="alert">{t('home.timesUnavailableTitle')}</p>}
              {weekdayOf(date) === 5 && (
                <p>{c('Ask your mosque for the Friday sermon time.', 'اسأل مسجدك عن موعد خطبة الجمعة.')}</p>
              )}
            </>
          )}
          <p>
            {i.dictionary.methods[method]} · {i.dictionary.madhab[madhab]} ·{' '}
            <bdi>{location.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}</bdi>
          </p>
          <div className="between noPrint">
            {!ramadan && (
              <label>
                <input type="checkbox" checked={yearly} onChange={(e) => annual(e.target.checked)} />{' '}
                {c('Whole year', 'السنة كاملة')}
              </label>
            )}
            <div className="row">
              {(!isNative || nativeFilesAvailable) && <button onClick={() => void saveCsv()}>CSV</button>}
              {window.alMuslimDesktop && (
                <button onClick={() => void window.alMuslimDesktop?.savePdf().catch(() => failed(true))}>
                  PDF
                </button>
              )}
              {!isNative && !window.alMuslimDesktop && typeof window.print === 'function' && (
                <button onClick={() => window.print()}>{c('Print / PDF', 'طباعة / PDF')}</button>
              )}
            </div>
          </div>
          {exportError && (
            <p role="alert">
              {c(
                'Could not save this timetable. Check available storage.',
                'تعذّر حفظ الجدول. تحقق من المساحة المتاحة.',
              )}
            </p>
          )}
          <div className="scroll" tabIndex={0} role="region" aria-label={t('prayerTimes.title')}>
            <table>
              <thead>
                <tr>
                  {header.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((row) => (
                  <tr key={row[0]} className={row[0] === civilDateKey(today) ? 'active' : ''}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Page>
  );
}
