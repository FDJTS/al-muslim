import { useEffect, useState, type KeyboardEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Headphones,
  Scan,
  Settings2,
} from 'lucide-react';
import { useKeepAwake, usePageTitle } from '@/hooks/useDeviceFeatures';
import { useRecitation } from '@/hooks/useRecitation';
import { useI18n } from '@/i18n';
import { getSurah, basmalahOf, SURAHS } from '@/services/quranRepository';
import { useCopy } from '@/components/Page';
import { ErrorState, LoadingState } from '@/components/states';
import { ayahMarker, surahDisplayName, surahMeta, useSurahText } from '@/components/quran';
import { useQuranState, setLastRead, ayahsRead } from '@/stores/quran';
import { useSettings } from '@/stores/settings';
import { divisions, sectionAt, sajdaLocations } from '@/domain/quran/divisions';
import { ayahOrdinal, type SurahInfo } from '@/domain/quran/types';
import { ReaderJump, ReaderOptions, ReviewTools, StudyPane, type ReviewRange } from './QuranStudy';
import NotFoundPage from './NotFoundPage';
import styles from './reader.module.css';

export default function QuranReaderPage() {
  const { surahId } = useParams();
  const surah = /^\d{1,3}$/.test(surahId ?? '') ? getSurah(Number(surahId)) : undefined;
  return surah ? <Reader key={surah.id} surah={surah} /> : <NotFoundPage />;
}
function element(ayah: number) {
  return document.getElementById('ayah-' + ayah);
}
function Reader({ surah }: { surah: SurahInfo }) {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    { id } = surah,
    name = surahDisplayName(i, surah);
  const { quranFontScale, lineHeight } = useSettings(),
    quran = useQuranState(),
    session = useRecitation();
  const [query, change] = useSearchParams();
  const [retry, again] = useState(0),
    text = useSurahText(id, retry);
  const requested = Number(query.get('ayah'));
  const target = Number.isInteger(requested) && requested > 0 && requested <= surah.ayahs ? requested : 1;
  const separated = query.get('mode') === 'ayah';
  const [current, position] = useState(target),
    [action, select] = useState<number | null>(null);
  const [dialog, open] = useState<'options' | 'memorize' | 'jump' | null>(null);
  const [focus, concentrate] = useState(false),
    [hidden, hide] = useState(false);
  const [range, choose] = useState<ReviewRange | null>(null);
  const playing = session.surah === id ? session.ayah : null;
  const ready = text.status === 'ready';
  const read = ayahsRead(quran, id);
  const chapterStart = ayahOrdinal({ surah: id, ayah: 1 }, SURAHS);
  const ordinal = chapterStart + current - 1;
  const bookmarks = new Set(quran.bookmarks.filter((b) => b.surah === id).map((b) => b.ayah));
  usePageTitle(name, t('app.name'));
  useKeepAwake();

  // Jump after web fonts have settled. Opening a bookmark near the end of a
  // short surah must preserve the chosen ayah, even if scrolling is impossible.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      position(target);
      if (target > 1 || query.has('ayah')) element(target)?.scrollIntoView({ block: 'center' });
    });
    return () => {
      cancelled = true;
    };
  }, [ready, target, query]);

  // Position is separate from confirmation. Only the explicit action in the
  // study pane can add an ayah to the reading history.
  useEffect(() => {
    if (!ready || hidden || action !== null || playing !== null) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = Math.min(innerHeight * 0.42, 220);
      position((previous) => {
        const here = element(previous)?.getBoundingClientRect();
        if (here && here.top < innerHeight * 0.7 && here.bottom > 110) return previous;
        let lo = 1,
          hi = surah.ayahs;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if ((element(mid)?.getBoundingClientRect().top ?? Infinity) <= line) lo = mid;
          else hi = mid - 1;
        }
        return lo;
      });
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scroll);
    };
  }, [ready, hidden, action, playing, surah.ayahs]);
  useEffect(() => {
    if (!ready || hidden) return;
    const timer = setTimeout(() => setLastRead({ surah: id, ayah: current }), 500);
    return () => clearTimeout(timer);
  }, [id, current, ready, hidden]);
  useEffect(() => {
    if (playing && ready) {
      const frame = requestAnimationFrame(() => {
        position(playing);
        element(playing)?.scrollIntoView({ block: 'center' });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [playing, ready]);
  useEffect(() => {
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (action !== null) {
        select(null);
        element(action)?.focus({ preventScroll: true });
      } else concentrate(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [action]);

  function jump(n: number) {
    position(n);
    select(null);
    change({ ...(separated ? { mode: 'ayah' } : {}), ayah: String(n) }, { replace: true });
    element(n)?.scrollIntoView({ block: 'center' });
  }
  function mode(byAyah: boolean) {
    change({ ayah: String(current), ...(byAyah ? { mode: 'ayah' } : {}) }, { replace: true });
  }
  function inspect(n: number) {
    select(n);
    position(n);
    requestAnimationFrame(() => element(n)?.scrollIntoView({ block: 'nearest' }));
  }
  function keydown(event: KeyboardEvent<HTMLSpanElement>, n: number) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      inspect(n);
      return;
    }
    // The text itself always runs right to left, independent of the UI language.
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const next = n + (event.key === 'ArrowLeft' ? 1 : -1);
    if (next >= 1 && next <= surah.ayahs) {
      position(next);
      element(next)?.focus();
    }
  }
  function verse(line: string, index: number) {
    const n = index + 1;
    const masked = hidden && range && n >= range.from && n <= range.to;
    const sajda = sajdaLocations.has(chapterStart + index);
    return (
      <span key={n} className={styles.line}>
        {separated && (
          <span className={styles.reference} lang={i.language} dir="ltr">
            {id}:{n}
          </span>
        )}
        <span
          className={styles.verse}
          tabIndex={0}
          role="button"
          id={'ayah-' + n}
          data-ayah={n}
          data-selected={action === n || undefined}
          aria-current={playing === n || undefined}
          onClick={() => (masked ? hide(false) : inspect(n))}
          onKeyDown={(e) => {
            if (masked && (e.key === ' ' || e.key === 'Enter')) {
              e.preventDefault();
              hide(false);
            } else keydown(e, n);
          }}
        >
          {masked ? (
            <span className={styles.hidden} lang={i.language}>
              {c('Reveal', 'إظهار الآيات')}
            </span>
          ) : (
            line
          )}{' '}
          <span className={styles.marker}>
            {ayahMarker(n)}
            {bookmarks.has(n) && <Bookmark aria-label={t('quran.bookmarked')} size={14} fill="currentColor" />}
          </span>
          {sajda && <span className={styles.sajda}>{c('Sajda', 'سجدة')}</span>}
        </span>{' '}
      </span>
    );
  }
  const memorize = c('Memorization & review', 'الحفظ والمراجعة');
  const close = () => open(null);
  const navigate = (n: number) => '/quran/' + n + (separated ? '?mode=ayah' : '');
  const title = c('Surah ', 'سورة ') + name;
  return (
    <div data-reader-focus={focus || undefined} className={styles.reader}>
      <div className={styles.tools}>
        <h1 aria-label={title}>
          <button className="plain" onClick={() => open('jump')} title={t('quran.goToAyah')}>
            <span>{name}</span>{' '}
            <bdi>
              {id}:{current}
            </bdi>
            <ChevronDown />
          </button>
        </h1>
        <div className={styles.buttons}>
          <button
            className="icon"
            title={t('quran.listen')}
            aria-label={t('quran.listen')}
            disabled={!ready}
            onClick={() => session.start(id, current)}
          >
            <Headphones />
          </button>
          <button
            className="icon"
            title={memorize}
            aria-label={memorize}
            disabled={!ready}
            onClick={() => open('memorize')}
          >
            <GraduationCap />
          </button>
          <button
            className="icon"
            title={t('quran.textSize')}
            aria-label={t('quran.textSize')}
            onClick={() => open('options')}
          >
            <Settings2 />
          </button>
          <button
            className="icon"
            title={c('Focus', 'تركيز')}
            aria-label={c('Focus', 'تركيز')}
            aria-pressed={focus}
            onClick={() => concentrate(!focus)}
          >
            <Scan />
          </button>
        </div>
      </div>
      <div className={styles.meta}>
        <div className="segment">
          <button aria-pressed={!separated} onClick={() => mode(false)}>
            {c('Continuous', 'متصل')}
          </button>
          <button aria-pressed={separated} onClick={() => mode(true)}>
            {c('Ayah by ayah', 'آية بآية')}
          </button>
        </div>
        <button className="plain" onClick={() => open('jump')}>
          {c('Juz', 'الجزء')} {sectionAt(divisions.juz, ordinal)} · {c('Page', 'الصفحة')}{' '}
          {sectionAt(divisions.page, ordinal)}
        </button>
      </div>
      {!ready ? (
        text.status === 'error' ? (
          <ErrorState onRetry={() => again(retry + 1)} />
        ) : (
          <LoadingState />
        )
      ) : (
        <>
          <div className={styles.layout} data-pane={!!action}>
            <article className={styles.paper} aria-label={title}>
              <div className={styles.heading}>
                <span aria-hidden />
                <h2 lang="ar" dir="rtl">
                  سورة {surah.name}
                </h2>
                <span aria-hidden />
              </div>
              <small className={styles.detail}>{surahMeta(i, surah)}</small>
              {basmalahOf(id) && (
                <div
                  lang="ar"
                  dir="rtl"
                  className={'scripture ' + styles.basmala}
                  style={{ fontSize: 1.5 * quranFontScale + 'rem' }}
                >
                  {basmalahOf(id)}
                </div>
              )}
              <div
                dir="rtl"
                lang="ar"
                className={'scripture ' + styles.text}
                data-separated={separated}
                style={{ fontSize: 1.72 * quranFontScale + 'rem', lineHeight }}
              >
                {text.value.map(verse)}
              </div>
              <div className={styles.read}>
                <small>{t('quran.readInSurah', { read, total: surah.ayahs })}</small>
                <progress max={surah.ayahs} value={read} aria-label={t('settings.readingProgress')} />
              </div>
            </article>
            {action !== null && (
              <StudyPane
                surah={surah}
                ayah={action}
                verse={text.value[action - 1]!}
                onSelect={inspect}
                onClose={() => {
                  select(null);
                  element(action)?.focus({ preventScroll: true });
                }}
              />
            )}
          </div>
          <div className={styles.links}>
            <span>
              {id > 1 && (
                <Link to={navigate(id - 1)}>
                  <ChevronLeft />
                  {t('quran.previousSurah')}
                </Link>
              )}
            </span>
            <Link to="/quran">{t('quran.surahs')}</Link>
            <span>
              {id < SURAHS.length && (
                <Link to={navigate(id + 1)}>
                  {t('quran.nextSurah')}
                  <ChevronRight />
                </Link>
              )}
            </span>
          </div>
        </>
      )}
      {dialog === 'jump' && <ReaderJump current={{ surah: id, ayah: current }} onJump={jump} onClose={close} />}
      {dialog === 'options' && <ReaderOptions onClose={close} />}
      {dialog === 'memorize' && (
        <ReviewTools
          surah={surah}
          current={current}
          range={range}
          onRange={choose}
          hidden={hidden}
          onHide={() => {
            hide(!hidden);
            select(null);
            if (!hidden && range) jump(range.from);
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
