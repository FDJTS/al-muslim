import { useState } from 'react';
import {
  Bookmark,
  BookMarked,
  ChevronRight,
  Headphones,
  ListMusic,
  ListPlus,
  Play,
  Search,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import { Page, useCopy } from '@/components/Page';
import { matchesSurah, surahDisplayName, surahMeta, VerseMatches } from '@/components/quran';
import { ReciterChoice } from '@/components/RecitationBar';
import { getSurah, SURAHS } from '@/services/quranRepository';
import { useRecitation } from '@/hooks/useRecitation';
import { useI18n } from '@/i18n';
import { useJournal, updateJournal } from '@/stores/journal';
import { useQuranState, ayahsRead, toggleBookmark, totalAyahsRead } from '@/stores/quran';
import { TOTAL_AYAHS } from '@/domain/quran/types';
import { divisions, verseAt, readingUrl, type Division } from '@/domain/quran/divisions';
import styles from './library.module.css';

function DivisionIndex() {
  const i = useI18n(),
    c = useCopy();
  const [unit, change] = useState<Division>('juz'),
    [page, jump] = useState(1),
    [input, setInput] = useState('1');
  function select(number: number) {
    setInput(String(number));
    jump(number);
  }
  const labels = { juz: c('Juz', 'الجزء'), hizb: c('Hizb', 'الحزب'), page: c('Page', 'الصفحة') };
  const partitions = divisions[unit];
  const start = unit === 'page' ? Math.floor((page - 1) / 24) * 24 : 0;
  const last = unit === 'page' ? Math.min(start + 24, partitions.length) : partitions.length;
  const cite = (n: number) => {
    const ref = verseAt(n);
    return surahDisplayName(i, getSurah(ref.surah)!) + ' ' + ref.ayah;
  };
  return (
    <section className="stack">
      <div className="between">
        <label className="row">
          {c('Browse by', 'تصفّح حسب')}
          <select value={unit} onChange={(e) => change(e.target.value as Division)}>
            <option value="juz">{labels.juz}</option>
            <option value="hizb">{labels.hizb}</option>
            <option value="page">{c('Medina page', 'صفحة مصحف المدينة')}</option>
          </select>
        </label>
        {unit === 'page' && (
          <label className="row">
            {c('Jump to page', 'انتقل إلى صفحة')}
            <input
              name="page"
              min={1}
              max={partitions.length}
              type="number"
              inputMode="numeric"
              value={input}
              onBlur={() => setInput(String(page))}
              onChange={(e) => {
                setInput(e.target.value);
                if (e.target.value && e.currentTarget.validity.valid) jump(e.currentTarget.valueAsNumber);
              }}
            />
          </label>
        )}
      </div>
      <div className={styles.index}>
        {partitions.slice(start, last).map((n, k) => {
          const number = start + k + 1;
          return (
            <Link
              key={n}
              to={readingUrl(verseAt(n))}
              className={styles.division}
              aria-current={unit === 'page' && page === number ? 'page' : undefined}
            >
              <strong>
                {labels[unit]} {number}
              </strong>
              <small>
                {cite(n)} – {cite((partitions[number] ?? TOTAL_AYAHS + 1) - 1)}
              </small>
            </Link>
          );
        })}
      </div>
      {unit === 'page' && (
        <div className="between">
          <button disabled={start === 0} onClick={() => select(start)}>
            {c('Previous pages', 'الصفحات السابقة')}
          </button>
          <button disabled={last === partitions.length} onClick={() => select(last + 1)}>
            {c('Next pages', 'الصفحات التالية')}
          </button>
        </div>
      )}
      <small>
        {c('Division references', 'مراجع التقسيم')} ·{' '}
        <a href="https://tanzil.net/docs/Quran_Metadata" target="_blank" rel="noreferrer">
          Tanzil.info © 2008–2009 · CC BY
        </a>
      </small>
    </section>
  );
}
export default function QuranPage() {
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    q = useQuranState(),
    { queue, lastAudio } = useJournal(),
    player = useRecitation();
  const [tab, set] = useState(0),
    [query, find] = useState('');
  const list = SURAHS.filter((s) => matchesSurah(s, query.trim()));
  const name = (id: number) => surahDisplayName(i, getSurah(id)!);
  const read = totalAyahsRead(q);
  const tabs = [t('quran.surahs'), c('Juz', 'الأجزاء'), t('quran.bookmarks'), c('Queue', 'الاستماع')];
  return (
    <Page
      title={t('quran.title')}
      actions={
        <Link className="button" to="/khatma">
          <BookMarked />
          {c('Khatma', 'الختمة')}
        </Link>
      }
    >
      <div className={styles.top}>
        <label className={styles.find}>
          <Search aria-hidden />
          <input
            type="search"
            aria-label={t('common.search')}
            value={query}
            onChange={(e) => {
              find(e.target.value);
              set(0);
            }}
            placeholder={t('quran.searchPlaceholder')}
          />
        </label>
        {q.lastRead && (
          <Link className={styles.resume} to={readingUrl(q.lastRead)}>
            <span>{t('home.continueReading')}</span>
            <bdi>
              {name(q.lastRead.surah)} {q.lastRead.ayah}
            </bdi>
            <ChevronRight />
          </Link>
        )}
      </div>
      <div className={styles.head}>
        <div className={styles.tabs}>
          {tabs.map((label, n) => (
            <button
              key={n}
              onClick={() => {
                set(n);
                find('');
              }}
              aria-pressed={n === tab}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <span
            className={styles.progress}
            title={t('settings.readingProgressValue', { read, total: TOTAL_AYAHS })}
          >
            <progress value={read} max={TOTAL_AYAHS} aria-label={t('settings.readingProgress')} />
            <bdi>
              {read} / {TOTAL_AYAHS}
            </bdi>
          </span>
        )}
      </div>
      {tab === 0 && (
        <>
          <VerseMatches query={query} />
          {!list.length && <p>{t('quran.noSurahResults')}</p>}
          <div className={styles.chapters}>
            {list.map((s) => {
              const count = ayahsRead(q, s.id);
              return (
                <div key={s.id} className={styles.chapter}>
                  <Link to={'/quran/' + s.id}>
                    <span className={styles.number}>{s.id}</span>
                    <span>
                      <strong>{name(s.id)}</strong>
                      <small>
                        {surahMeta(i, s)}
                        {count > 0 && ' · ' + Math.floor((100 * count) / s.ayahs) + '%'}
                      </small>
                    </span>
                    {i.language === 'en' && (
                      <span className={styles.script} lang="ar" dir="rtl">
                        {s.name}
                      </span>
                    )}
                  </Link>
                  <button
                    className="icon"
                    aria-label={t('quran.listen') + ' ' + name(s.id)}
                    title={t('quran.listen')}
                    onClick={() => player.start(s.id, 1)}
                  >
                    <Headphones />
                  </button>
                  <button
                    className="icon"
                    aria-label={c('Queue ', 'أضف للقائمة ') + name(s.id)}
                    title={c('Add to queue', 'أضف لقائمة الاستماع')}
                    onClick={() => {
                      updateJournal({ queue: [...queue, s.id] });
                      set(3);
                    }}
                  >
                    <ListPlus />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {tab === 1 && <DivisionIndex />}
      {tab === 2 && (
        <section className={styles.saved}>
          {!q.bookmarks.length && (
            <div className={styles.empty}>
              <Bookmark />
              <h2>{t('quran.noBookmarksTitle')}</h2>
              <p>{t('quran.noBookmarksBody')}</p>
            </div>
          )}
          {q.bookmarks.map((b) => (
            <div key={b.surah + ':' + b.ayah} className="item">
              <Link to={readingUrl(b)}>{t('quran.ayahRef', { surah: name(b.surah), ayah: b.ayah })}</Link>
              <button
                className="icon"
                onClick={() => toggleBookmark(b)}
                aria-label={t('quran.removeBookmark')}
                title={t('quran.removeBookmark')}
              >
                <Bookmark fill="currentColor" />
              </button>
            </div>
          ))}
        </section>
      )}
      {tab === 3 && (
        <section className={styles.saved}>
          <ReciterChoice />
          <small>
            {c(
              'Audio streams from cdn.mp3quran.net when you press play.',
              'عند التشغيل يتم بث التلاوة من cdn.mp3quran.net.',
            )}
          </small>
          {lastAudio && (
            <button className="plain" onClick={() => player.start(lastAudio.surah, lastAudio.ayah)}>
              <Headphones />
              {c('Resume', 'متابعة الاستماع')} · {name(lastAudio.surah)} {lastAudio.ayah}
            </button>
          )}
          {!queue.length && (
            <div className={styles.empty}>
              <ListMusic />
              <p>
                {c('Use the list icon beside a surah to add it.', 'أضف السور باستخدام رمز القائمة بجانب كل سورة.')}
              </p>
            </div>
          )}
          {queue.map((id, n) => (
            <div className="item" key={n}>
              <button
                className="plain"
                onClick={() => {
                  updateJournal({ queue: queue.slice(n + 1) });
                  player.start(id, 1);
                }}
              >
                <Play />
                {t('quran.play')} · {name(id)}
              </button>
              <button
                className="icon"
                aria-label={t('common.clear') + ' ' + name(id)}
                onClick={() => updateJournal({ queue: queue.filter((_, k) => k !== n) })}
              >
                <X />
              </button>
            </div>
          ))}
        </section>
      )}
    </Page>
  );
}
