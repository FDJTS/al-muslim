import { ImageDown } from 'lucide-react';
import { isNative } from '@/services/platform';
import { downloadVerse } from '@/services/verseImage';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bookmark,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Headphones,
  Maximize,
  Repeat2,
  X,
} from 'lucide-react';
import { Dialog, useCopy } from '@/components/Page';
import { ReciterChoice } from '@/components/RecitationBar';
import { surahDisplayName } from '@/components/quran';
import { LoadingState } from '@/components/states';
import { useI18n } from '@/i18n';
import { useAsync } from '@/hooks/useAsync';
import { useAdhkarDay } from '@/hooks/useAdhkarDay';
import { useRecitation } from '@/hooks/useRecitation';
import { getSurah, SURAHS } from '@/services/quranRepository';
import { loadTafsir } from '@/services/tafsirRepository';
import { TAFSIR } from '@/data/tafsir';
import { isBookmarked, useQuranState, toggleBookmark, markRead } from '@/stores/quran';
import { updateSettings, useSettings } from '@/stores/settings';
import { toggleDay, useJournal } from '@/stores/journal';
import { divisions, readingUrl, sectionAt, verseAt, type Division } from '@/domain/quran/divisions';
import { ayahOrdinal, type AyahRef, type SurahInfo } from '@/domain/quran/types';
import styles from './reader.module.css';

interface StudyProps {
  surah: SurahInfo;
  ayah: number;
  verse: string;
  onSelect: (ayah: number) => void;
  onClose: () => void;
}

export function StudyPane({ surah, ayah, verse, onSelect, onClose }: StudyProps) {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    quran = useQuranState(),
    session = useRecitation();
  const [lang, language] = useState(i.language);
  const [showTafsir, explain] = useState(false);
  const [retry, again] = useState(0);
  const [narrow, mobile] = useState(() => matchMedia('(max-width: 980px)').matches);
  const [notice, notify] = useState<{ verse: number; text: string } | null>(null);
  const bar = useRef<HTMLElement>(null);
  const tafsir = useAsync(showTafsir ? lang + surah.id + '-' + retry : null, () => loadTafsir(lang, surah.id));
  const target = { surah: surah.id, ayah };
  const chosen = isBookmarked(quran, target);
  const read = quran.read[surah.id]?.some(([from, to]) => ayah >= from && ayah <= to) ?? false;
  const title = t('quran.ayahRef', { surah: surahDisplayName(i, surah), ayah });
  useEffect(() => {
    const query = matchMedia('(max-width: 980px)');
    const resize = () => mobile(query.matches);
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    if (!narrow) bar.current?.focus({ preventScroll: true });
  }, [narrow]);
  useEffect(() => {
    bar.current?.scrollTo(0, 0);
  }, [ayah]);
  async function copyText() {
    try {
      await navigator.clipboard.writeText(verse + ' ﴿' + surah.name + ': ' + ayah + '﴾');
      notify({ verse: ayah, text: t('common.copied') });
    } catch {
      notify({ verse: ayah, text: t('errors.title') });
    }
  }
  const panel = (
    <div className={styles.study}>
      <div className={styles.actions}>
        <button aria-pressed={chosen} onClick={() => toggleBookmark(target)}>
          <Bookmark fill={chosen ? 'currentColor' : 'none'} />
          {t(chosen ? 'quran.removeBookmark' : 'quran.bookmark')}
        </button>
        <button aria-pressed={showTafsir} onClick={() => explain(!showTafsir)}>
          <BookOpenText />
          {t('quran.tafsir')}
        </button>
        <button
          onClick={() => {
            session.start(surah.id, ayah);
            onClose();
          }}
        >
          <Headphones />
          {t('quran.playFromHere')}
        </button>
        <button disabled={read} onClick={() => markRead(surah.id, ayah, ayah)}>
          <Check />
          {read ? c('Read', 'تمت القراءة') : c('Mark read', 'تأكيد القراءة')}
        </button>
        {!window.alMuslimDesktop && !isNative && 'download' in HTMLAnchorElement.prototype && (
          <button
            onClick={() =>
              void downloadVerse(verse, surah.name, surah.id, ayah).catch(() =>
                notify({ verse: ayah, text: t('errors.title') }),
              )
            }
          >
            <ImageDown />
            {c('Save verse image', 'حفظ صورة الآية')}
          </button>
        )}
        {navigator.clipboard && (
          <button onClick={copyText}>
            <Copy />
            {t('quran.copy')}
          </button>
        )}
      </div>
      {notice?.verse === ayah && <small role="status">{notice.text}</small>}
      <p className="scripture" dir="rtl" lang="ar">
        {verse}
      </p>
      {showTafsir && (
        <section className={styles.tafsir}>
          <div className="between">
            <h3>{TAFSIR.name[lang]}</h3>
            <button onClick={() => language(lang === 'ar' ? 'en' : 'ar')}>
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>
          {tafsir.status === 'ready' ? (
            <p dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
              {tafsir.value[ayah - 1] || t('quran.tafsirEmpty')}
            </p>
          ) : tafsir.status === 'error' ? (
            <button onClick={() => again(retry + 1)}>{t('common.retry')}</button>
          ) : (
            <LoadingState />
          )}
          <a href={TAFSIR.url} target="_blank" rel="noreferrer">
            {TAFSIR.publisher[lang]}
          </a>
        </section>
      )}
      <div className={'between ' + styles.stepper}>
        <button
          className="icon"
          aria-label={t('quran.previousAyah')}
          onClick={() => onSelect(ayah - 1)}
          disabled={ayah === 1}
        >
          <ChevronLeft />
        </button>
        <bdi>
          {ayah} / {surah.ayahs}
        </bdi>
        <button
          className="icon"
          aria-label={t('quran.nextAyah')}
          onClick={() => onSelect(ayah + 1)}
          disabled={ayah === surah.ayahs}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
  if (narrow)
    return (
      <Dialog title={title} onClose={onClose}>
        {panel}
      </Dialog>
    );
  return (
    <aside ref={bar} tabIndex={-1} aria-label={title} className={styles.pane}>
      <div className="between">
        <h2>{title}</h2>
        <button className="icon" aria-label={t('common.close')} onClick={onClose}>
          <X />
        </button>
      </div>
      {panel}
    </aside>
  );
}

export function ReaderOptions({ onClose }: { onClose: () => void }) {
  const { t } = useI18n(),
    c = useCopy(),
    { quranFontScale, lineHeight } = useSettings();
  return (
    <Dialog title={t('quran.textSize')} onClose={onClose}>
      <label>
        {t('quran.textSize')} · {Math.round(quranFontScale * 100)}%
        <input
          type="range"
          min=".8"
          max="1.8"
          step=".1"
          value={quranFontScale}
          onChange={(e) => updateSettings({ quranFontScale: +e.target.value })}
        />
      </label>
      <label>
        {c('Line spacing', 'تباعد الأسطر')} · {lineHeight.toFixed(2)}
        <input
          type="range"
          min="2"
          max="3.4"
          step=".05"
          value={lineHeight}
          onChange={(e) => updateSettings({ lineHeight: +e.target.value })}
        />
      </label>
      <ReciterChoice />
      {document.fullscreenEnabled && (
        <button
          onClick={() => {
            void (
              document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
            )
              .then(onClose)
              .catch(() => window.alert(t('errors.title')));
          }}
        >
          <Maximize />
          {document.fullscreenElement
            ? c('Exit full screen', 'خروج من ملء الشاشة')
            : c('Full screen', 'ملء الشاشة')}
        </button>
      )}
    </Dialog>
  );
}

interface JumpProps {
  current: AyahRef;
  onClose: () => void;
  onJump: (ayah: number) => void;
}
export function ReaderJump({ current, onClose, onJump }: JumpProps) {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    nav = useNavigate();
  const [selected, set] = useState(current);
  const info = getSurah(selected.surah)!;
  const position = ayahOrdinal(selected, SURAHS);
  const labels = { juz: c('Juz', 'الجزء'), hizb: c('Hizb', 'الحزب'), page: c('Medina page', 'صفحة مصحف المدينة') };
  return (
    <Dialog title={t('quran.goToAyah')} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
          if (current.surah === selected.surah) onJump(selected.ayah);
          else void nav(readingUrl(selected));
        }}
      >
        <label className="stack small">
          {c('Surah', 'السورة')}
          <select name="surah" value={selected.surah} onChange={(e) => set({ surah: +e.target.value, ayah: 1 })}>
            {SURAHS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {surahDisplayName(i, s)}
              </option>
            ))}
          </select>
        </label>
        <label className="stack small">
          {c('Ayah', 'الآية')}
          <select name="ayah" value={selected.ayah} onChange={(e) => set({ ...selected, ayah: +e.target.value })}>
            {Array.from({ length: info.ayahs }, (_, n) => (
              <option key={n}>{n + 1}</option>
            ))}
          </select>
        </label>
        <div className={styles.pick}>
          {(['juz', 'hizb', 'page'] as Division[]).map((unit) => (
            <label key={unit}>
              {labels[unit]}
              <select
                name={unit}
                value={sectionAt(divisions[unit], position)}
                onChange={(e) => set(verseAt(divisions[unit][+e.target.value - 1]!))}
              >
                {divisions[unit].map((v, n) => (
                  <option key={v}>{n + 1}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button className="primary">
          {t('quran.go')} · {surahDisplayName(i, info)} {selected.ayah}
        </button>
      </form>
    </Dialog>
  );
}

export interface ReviewRange {
  from: number;
  to: number;
}
export function ReviewTools({
  surah,
  current,
  range,
  onRange,
  hidden,
  onHide,
  onClose,
}: {
  surah: SurahInfo;
  current: number;
  range: ReviewRange | null;
  onRange: (range: ReviewRange) => void;
  hidden: boolean;
  onHide: () => void;
  onClose: () => void;
}) {
  const session = useRecitation(),
    c = useCopy(),
    { days } = useJournal(),
    today = useAdhkarDay();
  const { from, to } = range ?? { from: current, to: current };
  const valid = Number.isInteger(from) && from >= 1 && Number.isInteger(to) && to >= from && to <= surah.ayahs;
  const key = 'review ' + surah.id + ':' + from + '-' + to;
  const done = days[today]?.includes(key) ?? false;
  return (
    <Dialog title={c('Memorization & review', 'الحفظ والمراجعة')} onClose={onClose}>
      <div className={styles.pick}>
        <label>
          {c('From ayah', 'من آية')}
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={surah.ayahs}
            value={from || ''}
            onChange={(e) => {
              const n = +e.target.value;
              onRange({ from: n, to: Math.max(to, n) });
            }}
          />
        </label>
        <label>
          {c('To ayah', 'إلى آية')}
          <input
            type="number"
            inputMode="numeric"
            min={from}
            max={surah.ayahs}
            value={to || ''}
            onChange={(e) => onRange({ from, to: +e.target.value })}
          />
        </label>
      </div>
      <button
        disabled={!valid}
        className="primary"
        onClick={() => {
          onRange({ from, to });
          session.start(surah.id, from, to);
          onClose();
        }}
      >
        <Repeat2 />
        {c('Repeat range', 'تكرار المقطع')}
      </button>
      <button
        disabled={!valid}
        aria-pressed={hidden}
        onClick={() => {
          onRange({ from, to });
          onHide();
          onClose();
        }}
      >
        {hidden ? c('Reveal range', 'إظهار المقطع') : c('Hide range', 'إخفاء المقطع')}
      </button>
      <button disabled={!valid} aria-pressed={done} onClick={() => toggleDay(today, key)}>
        <Check />
        {c('Reviewed today', 'راجعت اليوم')}
      </button>
    </Dialog>
  );
}
