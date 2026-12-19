import { useState } from 'react';
import { Navigate } from 'react-router';
import { Plus, Trash2 } from 'lucide-react';
import { Page, Toggle, useCopy } from '@/components/Page';
import { useI18n } from '@/i18n';
import { OBLIGATORY_PRAYER_IDS } from '@/domain/prayer/types';
import { useAdhkarDay } from '@/hooks/useAdhkarDay';
import { useSettings } from '@/stores/settings';
import { toggleDay, updateJournal, useJournal, validDate } from '@/stores/journal';
import styles from './Daily.module.css';

export default function MyDayPage() {
  const i = useI18n(),
    c = useCopy(),
    today = useAdhkarDay(),
    { days, goals = [] } = useJournal(),
    [selected, set] = useState(''),
    { myDay } = useSettings();
  const date = selected || today;
  const [period, change] = useState(7),
    [goal, type] = useState('');
  if (!myDay) return <Navigate to="/settings?find=home" replace />;
  const labels: Record<string, string> = {
    ...i.dictionary.prayers,
    reading: c('Daily portion', 'الورد'),
    adhkar: i.t('nav.adhkar'),
    fast: c('Fasting', 'الصيام'),
  };
  const keys = [...OBLIGATORY_PRAYER_IDS, 'reading', 'adhkar', 'fast'];
  const history = Object.keys(days)
    .filter((d) => d <= date && Date.parse(date) - Date.parse(d) < period * 86400000 && days[d]!.length)
    .sort()
    .reverse();
  const ok = goal.trim().length > 0 && !goals.includes(goal.trim()) && goals.length < 10;
  const label = (k: string) =>
    Object.hasOwn(labels, k)
      ? labels[k]
      : k.startsWith('goal ')
        ? k.slice(5)
        : k.replace(/^review /, c('Review ', 'مراجعة '));
  const remove = (item: string) => {
    if (!confirm(c('Remove this goal and its history?', 'حذف الهدف وسجله؟'))) return;
    updateJournal({
      goals: goals.filter((g) => g !== item),
      days: Object.fromEntries(
        Object.entries(days).map(([d, items]) => [d, items.filter((k) => k !== 'goal ' + item)]),
      ),
    });
  };
  return (
    <Page
      title={c('My day', 'يومي')}
      actions={
        <input
          aria-label={i.t('calendar.gregorian')}
          type="date"
          value={date}
          max={today}
          onChange={(e) => {
            if (validDate(e.target.value) && e.target.value <= today) set(e.target.value);
          }}
        />
      }
    >
      <div className={styles.spread}>
        <div className={'panel ' + styles.daily}>
          {keys.map((k) => (
            <Toggle
              key={k}
              checked={days[date]?.includes(k) ?? false}
              label={labels[k]!}
              onChange={() => toggleDay(date, k)}
            />
          ))}
          <button
            className="plain danger"
            disabled={!days[date]?.length}
            onClick={() => {
              if (confirm(c('Delete this day?', 'حذف بيانات هذا اليوم؟'))) {
                const copy = { ...days };
                delete copy[date];
                updateJournal({ days: copy });
              }
            }}
          >
            {c('Clear this day', 'مسح اليوم')}
          </button>
        </div>
        <div className="stack">
          <section className="panel">
            <h2>{c('Personal goals', 'أهداف شخصية')}</h2>
            {goals.map((g) => (
              <div className={styles.goal} key={g}>
                <Toggle
                  label={g}
                  checked={days[date]?.includes('goal ' + g) ?? false}
                  onChange={() => toggleDay(date, 'goal ' + g)}
                />
                <button className="icon danger" aria-label={c('Remove ', 'حذف ') + g} onClick={() => remove(g)}>
                  <Trash2 />
                </button>
              </div>
            ))}
            {goals.length < 10 && (
              <form
                className={styles.goal}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (ok) {
                    updateJournal({ goals: [...goals, goal.trim()] });
                    type('');
                  }
                }}
              >
                <input
                  maxLength={60}
                  value={goal}
                  onChange={(e) => type(e.target.value)}
                  placeholder={c('Add a daily goal', 'أضف هدفًا يوميًا')}
                  aria-label={c('Daily goal', 'هدف يومي')}
                />
                <button className="primary" disabled={!ok} aria-label={c('Add goal', 'إضافة هدف')}>
                  <Plus />
                </button>
              </form>
            )}
          </section>
          <section className="stack">
            <div className="between">
              <h2>{c('History', 'السجل')}</h2>
              <div className="segment">
                {[7, 30].map((n) => (
                  <button key={n} aria-pressed={period === n} onClick={() => change(n)}>
                    {n} {c('days', n === 7 ? 'أيام' : 'يومًا')}
                  </button>
                ))}
              </div>
            </div>
            {history.length === 0 && (
              <small>{c('Only the entries you record will appear here.', 'يظهر هنا ما تسجله بنفسك فقط.')}</small>
            )}
            {history.map((d) => (
              <p key={d}>
                <bdi>{d}</bdi> · {days[d]!.map(label).join(' · ')}
              </p>
            ))}
          </section>
        </div>
      </div>
    </Page>
  );
}
