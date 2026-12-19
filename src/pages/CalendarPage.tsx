import styles from './Daily.module.css';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Page, useCopy } from '@/components/Page';
import { useI18n } from '@/i18n';
import { formatGregorian, formatWeekday, hijriMonthName } from '@/i18n/format';
import { useNow } from '@/hooks/useNow';
import { useToday } from '@/hooks/usePrayerTimes';
import { useSettings } from '@/stores/settings';
import { addDays, civilDateKey, sameCivilDate, weekdayOf } from '@/domain/time';
import { toHijri, hijriMonthView, notableDay, shiftHijriMonth, usesUmmAlQura } from '@/domain/hijri';
export default function CalendarPage() {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    today = useToday(useNow(60000)),
    { hijriAdjustment: adjust } = useSettings();
  const [jump, move] = useState(0),
    [lunar, toggle] = useState(true);
  const now = toHijri(today, adjust);
  const { year, month } = shiftHijriMonth(lunar ? now.year : today.year, lunar ? now.month : today.month, jump);
  const labels = [
    c('Previous year', 'السنة السابقة'),
    c('Previous month', 'الشهر السابق'),
    t('common.today'),
    c('Next month', 'الشهر التالي'),
    c('Next year', 'السنة التالية'),
  ];
  const start = { year, month, day: 1 };
  const days = lunar
    ? hijriMonthView(year, month, adjust).days.map((d) => d.civil)
    : Array.from({ length: 31 }, (_, n) => addDays(start, n)).filter((d) => d.month === month);
  return (
    <Page
      title={t('nav.calendar')}
      actions={
        <div className="row">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              aria-pressed={lunar === b}
              onClick={() => {
                toggle(b);
                move(0);
              }}
            >
              {t(b ? 'calendar.hijri' : 'calendar.gregorian')}
            </button>
          ))}
        </div>
      }
    >
      <div className={styles.spread}>
        <div className="panel">
          <div className={styles.monthHead}>
            <h2>{lunar ? hijriMonthName(i, month) + ' ' + year : formatGregorian(i, start, 'monthYear')}</h2>
            <div dir="ltr" className="segment">
              {[-12, -1, 0, 1, 12].map((n, index) => (
                <button
                  key={n}
                  aria-label={labels[index]}
                  title={labels[index]}
                  disabled={!!n && Math.abs(jump + n) > 1200}
                  onClick={() => move(n ? jump + n : 0)}
                >
                  {[<ChevronsLeft />, <ChevronLeft />, labels[2], <ChevronRight />, <ChevronsRight />][index]}
                </button>
              ))}
            </div>
          </div>
          <div className="month">
            {days.slice(0, 7).map((_, n) => (
              <strong className="center" key={n}>
                {formatWeekday(i, addDays(today, n - weekdayOf(today)), 'narrow')}
              </strong>
            ))}
            {days.map((day, n) => {
              const h = toHijri(day, adjust),
                event = notableDay(h.month, h.day);
              return (
                <Link
                  key={n}
                  to={'/prayers?date=' + civilDateKey(day)}
                  aria-current={sameCivilDate(day, today) ? 'date' : undefined}
                  style={{ gridColumnStart: n === 0 ? weekdayOf(day) + 1 : undefined }}
                  aria-label={formatGregorian(i, day) + (event ? ' · ' + i.dictionary.calendar.events[event] : '')}
                >
                  <b>
                    {lunar ? h.day : day.day}
                    {event ? ' •' : ''}
                  </b>
                  <small>{lunar ? day.day : h.day}</small>
                </Link>
              );
            })}
          </div>
        </div>
        <section className={'stack ' + styles.notes}>
          <img src="./art/calendar.svg" alt="" />
          <h2>
            {formatGregorian(i, days[0]!)} – {formatGregorian(i, days[days.length - 1]!)}
          </h2>
          {days.map((day) => {
            const h = toHijri(day, adjust),
              event = notableDay(h.month, h.day);
            return (
              event && (
                <p key={event}>
                  {i.dictionary.calendar.events[event]} · {formatGregorian(i, day)}
                </p>
              )
            );
          })}
          <p>{t(usesUmmAlQura ? 'calendar.estimateNote' : 'calendar.estimateNoteTabular')}</p>
          <Link to="/ramadan">{c('Ramadan timetable', 'إمساكية رمضان')}</Link>
        </section>
      </div>
    </Page>
  );
}
