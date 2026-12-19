import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { BookOpen, Check, ChevronRight, PenLine, Plus, Trash2, Undo2 } from 'lucide-react';
import { Dialog, Page, useCopy } from '@/components/Page';
import { useI18n } from '@/i18n';
import { useAdhkarDay } from '@/hooks/useAdhkarDay';
import {
  dailyPortion,
  daysInclusive,
  loggedToday,
  planEnd,
  recordPortion,
  updateJournal,
  useJournal,
  verseAt,
  validDate,
  type Plan,
  type PortionUnit,
} from '@/stores/journal';
import { TOTAL_AYAHS as total, type AyahRef } from '@/domain/quran/types';
import { divisions, readingUrl, sectionAt } from '@/domain/quran/divisions';
import { getSurah } from '@/services/quranRepository';
import { surahDisplayName } from '@/components/quran';
import styles from './khatma.module.css';

function useLabels() {
  const i = useI18n(),
    c = useCopy();
  const dates = new Intl.DateTimeFormat(i.locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const ref = (v: AyahRef) => surahDisplayName(i, getSurah(v.surah)!) + ' ' + v.ayah;
  function range(first: number, last: number) {
    const from = verseAt(first),
      to = verseAt(last);
    if (first === last) return ref(from);
    return ref(from) + ' – ' + (from.surah === to.surah ? to.ayah : ref(to));
  }
  return {
    date: (value: string) => dates.format(new Date(value)),
    range,
    units: {
      ayah: c('Ayahs', 'آيات'),
      page: c('Medina pages', 'صفحات مصحف المدينة'),
      juz: c('Juz', 'أجزاء'),
      hizb: c('Hizb', 'أحزاب'),
    },
  };
}
function PlanEditor({
  before,
  onSave,
  onClose,
  onDelete,
}: {
  before?: Plan;
  onSave: (plan: Plan) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const today = useAdhkarDay(),
    c = useCopy(),
    { t } = useI18n(),
    { units } = useLabels();
  const [name, setName] = useState(before?.name ?? '');
  const [start, setStart] = useState(before?.start ?? today);
  const [end, setEnd] = useState(before?.end ?? planEnd(today, 30));
  const [duration, setDuration] = useState(String(daysInclusive(start, end)));
  const [unit, setUnit] = useState<PortionUnit>(before?.unit ?? 'ayah');
  const valid = validDate(start) && validDate(end) && start <= end && daysInclusive(start, end) <= 3650;
  const read = before?.read ?? 0;
  const draft = { ...before, id: before?.id ?? '', name: name.trim(), start, end, unit, read };
  const portion = valid ? dailyPortion(draft, start > today ? start : today) : 0;
  function save(e: FormEvent) {
    e.preventDefault();
    if (valid && draft.name) onSave({ ...draft, id: before?.id ?? crypto.randomUUID() });
  }
  return (
    <Dialog title={before ? c('Edit plan', 'تعديل الخطة') : c('New plan', 'خطة جديدة')} onClose={onClose}>
      <form className={styles.form} onSubmit={save}>
        <label>
          {c('Plan name', 'اسم الخطة')}
          <input
            name="name"
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className={styles.pair}>
          <label>
            {c('Start', 'البداية')}
            <input
              type="date"
              required
              disabled={read > 0}
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setEnd(planEnd(e.target.value, Number(duration)));
              }}
            />
          </label>
          <label>
            {c('Finish by', 'تاريخ النهاية')}
            <input
              type="date"
              min={start}
              required
              value={end}
              onChange={(e) => {
                const value = e.target.value;
                setEnd(value);
                setDuration(
                  validDate(value) && validDate(start) && value >= start
                    ? String(daysInclusive(start, value))
                    : '',
                );
              }}
            />
          </label>
        </div>
        <div className={styles.pair}>
          <label>
            {c('Days', 'الأيام')}
            <input
              name="days"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={3650}
              value={duration}
              onChange={(e) => {
                setDuration(e.target.value);
                setEnd(planEnd(start, +e.target.value));
              }}
            />
          </label>
          <label>
            {c('Divide by', 'توزيع الورد حسب')}
            <select value={unit} onChange={(e) => setUnit(e.target.value as PortionUnit)}>
              {(Object.keys(units) as PortionUnit[]).map((k) => (
                <option key={k} value={k}>
                  {units[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {valid ? (
          <div className={styles.note}>
            {portion > 0 && (
              <strong>
                {start > today ? c('First portion', 'الورد الأول') : c('Left today', 'المتبقي اليوم')} ·{' '}
                {t('quran.ayahCount', { count: portion })}
              </strong>
            )}
            <small>
              {c(
                'Each day, the remaining reading is divided over the days left. Changing the end date redistributes it and keeps your progress.',
                'يتوزّع المتبقي على الأيام الباقية. غيّر تاريخ النهاية لإعادة التوزيع مع الاحتفاظ بما قرأت.',
              )}
            </small>
          </div>
        ) : (
          <p role="alert">{c('Choose a duration between 1 and 3,650 days.', 'اختر مدة بين يوم و٣٦٥٠ يومًا.')}</p>
        )}
        <div className="between">
          {before ? (
            <button type="button" className="plain danger" onClick={onDelete}>
              <Trash2 />
              {c('Delete plan', 'حذف الخطة')}
            </button>
          ) : (
            <button type="button" className="plain" onClick={onClose}>
              {t('common.cancel')}
            </button>
          )}
          <button className="primary" disabled={!valid || !draft.name}>
            {before ? t('common.save') : c('Create plan', 'إنشاء الخطة')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function LogReading({ plan, save, close }: { plan: Plan; save: (plan: Plan) => void; close: () => void }) {
  const c = useCopy(),
    { t } = useI18n(),
    today = useAdhkarDay(),
    { range } = useLabels();
  const [count, change] = useState('');
  const remaining = total - plan.read;
  const amount = Number(count);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= remaining;
  return (
    <Dialog title={c('Log reading', 'تسجيل القراءة')} onClose={close}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) save(recordPortion(plan, today, amount));
        }}
      >
        <div>
          <strong dir="auto">{plan.name}</strong>
          <small>
            {c('Starting at', 'بدءًا من')} {range(plan.read + 1, plan.read + 1)}
          </small>
        </div>
        <label>
          {c('How many consecutive ayahs did you read?', 'كم آية قرأت بالترتيب؟')}
          <input
            name="count"
            autoFocus
            value={count}
            autoComplete="off"
            inputMode="numeric"
            type="number"
            step="1"
            required
            min="1"
            max={remaining}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <output className={styles.note}>
          {valid
            ? range(plan.read + 1, plan.read + amount)
            : c('Enter a number from 1 to ', 'أدخل عددًا من ١ إلى ') + remaining}
        </output>
        <div className="between">
          <button type="button" onClick={close}>
            {t('common.cancel')}
          </button>
          <button className="primary" disabled={!valid}>
            {c('Confirm reading', 'تأكيد القراءة')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function PlanView({ plan }: { plan: Plan }) {
  const c = useCopy(),
    { t, language } = useI18n(),
    day = useAdhkarDay(),
    { plans } = useJournal();
  const [dialog, setDialog] = useState<'log' | 'edit' | 'delete' | 'undo' | null>(null);
  const { range, date, units } = useLabels();
  const started = day >= plan.start,
    complete = plan.read === total;
  const done = loggedToday(plan, day),
    amount = dailyPortion(plan, day);
  const progress = Math.floor((100 * plan.read) / total);
  const next = complete ? null : verseAt(plan.read + 1);
  const left = daysInclusive(day, plan.end);
  const unit = plan.unit ?? 'ayah';
  const close = () => setDialog(null);
  const save = (updated: Plan) => {
    updateJournal({ plans: plans.map((p) => (p.id === plan.id ? updated : p)) });
    close();
  };
  const remove = () => {
    updateJournal({ plans: plans.filter((p) => p.id !== plan.id) });
    close();
  };
  const undo = () => save({ ...plan, read: plan.read - done, todayRead: 0 });
  const unitEnd = plan.read + amount;
  const firstUnit = unit !== 'ayah' && amount ? sectionAt(divisions[unit], plan.read + 1) : null;
  const lastUnit = unit !== 'ayah' && amount ? sectionAt(divisions[unit], unitEnd) : null;
  return (
    <article className={styles.plan}>
      <div className={styles.heading}>
        <div>
          <h2 dir="auto">{plan.name}</h2>
          <small>
            {date(plan.start)} – {date(plan.end)}
          </small>
        </div>
        <button className="plain" onClick={() => setDialog('edit')}>
          <PenLine />
          {c('Edit plan', 'تعديل الخطة')}
        </button>
      </div>
      <div className={styles.meter}>
        <progress max={total} value={plan.read} aria-label={plan.name} />
        <div className="between">
          <span>
            <bdi>
              {plan.read.toLocaleString(language)} / {total.toLocaleString(language)}
            </bdi>{' '}
            · {progress}%
          </span>
          {!complete && started && (
            <span>
              {left <= 0
                ? c('End date passed', 'انتهت مدة الخطة')
                : left === 1
                  ? c('Final day', 'اليوم الأخير')
                  : left + ' ' + c('days left', 'أيام متبقية')}
            </span>
          )}
        </div>
      </div>
      {next ? (
        <div className={styles.portion}>
          <div className={styles.goal}>
            <span className={styles.eyebrow}>
              {!started
                ? c('Starts soon', 'تبدأ قريبًا')
                : amount
                  ? c('Today’s portion', 'ورد اليوم')
                  : c('Today’s portion complete', 'اكتمل ورد اليوم')}
            </span>
            <strong>{amount > 0 ? range(plan.read + 1, unitEnd) : range(plan.read + 1, plan.read + 1)}</strong>
            <small>
              {amount > 0 && t('quran.ayahCount', { count: amount })}
              {firstUnit && (
                <span>
                  {' '}
                  · {units[unit]} {firstUnit === lastUnit ? firstUnit : firstUnit + '–' + lastUnit}
                </span>
              )}
              {amount === 0 && c('Next reading position', 'موضع القراءة التالي')}
            </small>
          </div>
          <div className={styles.actions}>
            <Link className="button primary" to={readingUrl(next)}>
              <BookOpen />
              {t('home.continueReading')}
            </Link>
            {started && (
              <button data-log-reading onClick={() => setDialog('log')}>
                <Check />
                {c('Log reading', 'تسجيل القراءة')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="row">
          <Check />
          {c('Plan complete', 'اكتملت الختمة')}
        </div>
      )}
      <div className={styles.meta}>
        {next && (
          <span>
            {c('Remaining', 'المتبقي')} · {range(plan.read + 1, total)}
          </span>
        )}
        {done > 0 && (
          <button className="plain" onClick={() => setDialog('undo')}>
            <Undo2 />
            {c('Undo today', 'التراجع عن اليوم')} ({done})
          </button>
        )}
      </div>
      {dialog === 'log' && started && !complete && <LogReading plan={plan} save={save} close={close} />}
      {dialog === 'edit' && (
        <PlanEditor before={plan} onSave={save} onDelete={() => setDialog('delete')} onClose={close} />
      )}
      {(dialog === 'delete' || dialog === 'undo') && (
        <Dialog
          onClose={close}
          title={
            dialog === 'delete'
              ? c('Delete this plan?', 'حذف هذه الخطة؟')
              : c('Undo today’s reading?', 'التراجع عن قراءة اليوم؟')
          }
        >
          <strong dir="auto">{plan.name}</strong>
          <p>
            {dialog === 'delete'
              ? c(
                  'This removes this plan and its reading history. Your other plans and bookmarks stay saved.',
                  'سيُحذف سجل هذه الخطة فقط وتبقى الخطط الأخرى والعلامات محفوظة.',
                )
              : t('quran.ayahCount', { count: done })}
          </p>
          <div className="between">
            <button onClick={close}>{t('common.cancel')}</button>
            <button className="danger" onClick={dialog === 'delete' ? remove : undo}>
              {dialog === 'delete' ? c('Delete plan', 'حذف الخطة') : c('Undo today', 'التراجع عن اليوم')}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
export default function KhatmaPage() {
  const c = useCopy(),
    { plans } = useJournal();
  const [creating, create] = useState(false),
    [completed, show] = useState(false);
  const list = plans.filter((plan) => (plan.read === total) === completed);
  const active = plans.filter((plan) => plan.read < total).length;
  const button = (
    <button className="primary" data-new-plan onClick={() => create(true)}>
      <Plus />
      {c('New plan', 'خطة جديدة')}
    </button>
  );
  return (
    <Page title={c('Khatma', 'الختمة')} actions={plans.length > 0 ? button : null}>
      {plans.length > 0 && (
        <div className={styles.filters}>
          <button aria-pressed={!completed} onClick={() => show(false)}>
            {c('Current', 'الحالية')} · {active}
          </button>
          <button aria-pressed={completed} onClick={() => show(true)}>
            {c('Completed', 'المكتملة')} · {plans.length - active}
          </button>
        </div>
      )}
      {list.map((plan) => (
        <PlanView key={plan.id} plan={plan} />
      ))}
      {!list.length && (
        <section className={styles.empty}>
          <img src="./art/khatma.svg" alt="" width="216" height="135" />
          <div>
            <h2>
              {completed
                ? c('No completed plans yet', 'لا توجد خطط مكتملة')
                : c('Plan your reading', 'خطّط لقراءة القرآن')}
            </h2>
            <p>
              {completed
                ? c('A plan moves here once you confirm its last ayah.', 'تظهر الخطة هنا عند تأكيد قراءة آخر آية.')
                : c(
                    'Set a finish date and choose how to divide your reading. Progress changes only when you confirm what you read.',
                    'اختر موعد الختمة وكيفية توزيع الورد. يُحتسب تقدّمك عند تأكيد ما قرأته فقط.',
                  )}
            </p>
            {!plans.length ? (
              button
            ) : (
              <button className="plain" onClick={() => show(!completed)}>
                {completed ? c('Current plans', 'الخطط الحالية') : c('Completed plans', 'الخطط المكتملة')}
                <ChevronRight />
              </button>
            )}
          </div>
        </section>
      )}
      {creating && (
        <PlanEditor
          onSave={(plan) => {
            updateJournal({ plans: [plan, ...plans] });
            create(false);
            show(false);
          }}
          onClose={() => create(false)}
          onDelete={() => create(false)}
        />
      )}
    </Page>
  );
}
