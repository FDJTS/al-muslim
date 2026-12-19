import styles from './Daily.module.css';
import { Sunrise, Sunset, Moon, Sun, Leaf } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ADHKAR, ADHKAR_CATEGORY_IDS } from '@/data/adhkar';
import { useAdhkarDay } from '@/hooks/useAdhkarDay';
import { useI18n } from '@/i18n';
import { useAdhkarProgress, setDhikrCount } from '@/stores/adhkar';
import { useSettings } from '@/stores/settings';
import { useJournal } from '@/stores/journal';
import { haptic } from '@/services/haptics';
import { normalizeArabic } from '@/domain/quran/search';
import { Page, useCopy } from '@/components/Page';
export default function AdhkarPage() {
  const {
      t,
      dictionary: { adhkar },
    } = useI18n(),
    c = useCopy(),
    day = useAdhkarDay(),
    { counts } = useAdhkarProgress(day),
    { favorites } = useJournal();
  const [q, set] = useState(''),
    [saved, filter] = useState(false);
  const { haptics } = useSettings();
  const matches = ADHKAR_CATEGORY_IDS.flatMap((id) =>
    ADHKAR[id].items
      .filter(
        (item) =>
          (!saved || favorites.includes(item.id)) &&
          normalizeArabic(
            [item.text, item.translation, item.quran?.title.ar, item.quran?.title.en].join(' ').toLowerCase(),
          ).includes(normalizeArabic(q.toLowerCase())),
      )
      .map((item) => ({ id, item })),
  );
  const icons = { morning: Sunrise, evening: Sunset, sleep: Moon, afterPrayer: Sun, general: Leaf };
  const count = counts.tasbih ?? 0;
  return (
    <Page
      title={adhkar.title}
      actions={
        <button aria-pressed={saved} onClick={() => filter(!saved)}>
          {c('Favorites', 'المفضلة')}
        </button>
      }
    >
      <div className={styles.spread}>
        <div className="stack">
          <input
            type="search"
            aria-label={t('common.search')}
            placeholder={t('common.search')}
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <div className={'panel ' + styles.collections}>
            {saved || q.trim() ? (
              matches.length ? (
                matches.map(({ id, item }) => (
                  <Link
                    className="item"
                    key={item.id}
                    to={'/adhkar/' + id + '?item=' + item.id}
                    style={{ display: 'block' }}
                    dir="auto"
                  >
                    {item.text || item.quran?.title.ar}
                  </Link>
                ))
              ) : (
                <p>{c('No matching entries', 'لا توجد نتائج')}</p>
              )
            ) : (
              ADHKAR_CATEGORY_IDS.map((id) => {
                const Icon = icons[id],
                  items = ADHKAR[id].items,
                  done = items.filter((a) => (counts[a.id] ?? 0) >= a.count).length;
                return (
                  <Link className="item" key={id} to={'/adhkar/' + id}>
                    <Icon />
                    <span className="title">
                      {adhkar.categories[id]}
                      <small>{adhkar.categoryHints[id]}</small>
                    </span>
                    <span>
                      {done} / {items.length}
                      <progress aria-label={adhkar.categories[id]} max={items.length} value={done} />
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
        <section className={'panel ' + styles.counter}>
          <h2>{c('Tasbih counter', 'السبحة')}</h2>
          <button
            className="primary"
            onClick={() => {
              if (haptics) haptic('tap');
              setDhikrCount(day, 'tasbih', count + 1);
            }}
          >
            <strong>{count}</strong>
            {t('adhkar.count')}
          </button>
          <button disabled={!count} onClick={() => setDhikrCount(day, 'tasbih', 0)}>
            {t('common.reset')}
          </button>
          <small>{adhkar.dailyReset}</small>
        </section>
      </div>
    </Page>
  );
}
