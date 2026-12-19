import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { Star } from 'lucide-react';
import { ADHKAR, isAdhkarCategoryId, type Dhikr } from '@/data/adhkar';
import { useAdhkarDay } from '@/hooks/useAdhkarDay';
import { useKeepAwake } from '@/hooks/useDeviceFeatures';
import { useI18n } from '@/i18n';
import { useSettings, updateSettings } from '@/stores/settings';
import { useJournal, updateJournal } from '@/stores/journal';
import { useAdhkarProgress, setDhikrCount, resetDhikrCounts } from '@/stores/adhkar';
import { Page, useCopy } from '@/components/Page';
import { haptic } from '@/services/haptics';
import { useAsync } from '@/hooks/useAsync';
import { loadSurah } from '@/services/quranRepository';
import NotFoundPage from './NotFoundPage';
function Entry({ item, translation }: { item: Dhikr; translation: boolean }) {
  const { t, language } = useI18n(),
    c = useCopy(),
    day = useAdhkarDay(),
    { counts } = useAdhkarProgress(day),
    { haptics, quranFontScale } = useSettings(),
    { favorites } = useJournal();
  const { quran, id } = item,
    n = counts[id] ?? 0,
    done = n >= item.count,
    liked = favorites.includes(id);
  const verse = useAsync(quran ? String(quran.surah) : null, () => loadSurah(quran!.surah));
  const text =
    quran && verse.status === 'ready' ? verse.value.slice(quran.from - 1, quran.to).join(' ') : item.text;
  return (
    <article className="panel" id={id}>
      <div className="between">
        <span>
          {item.source[language]} · {t('adhkar.repeat', { count: item.count })}
        </span>
        <button
          className="icon"
          aria-label={c('Favorite', 'المفضلة')}
          aria-pressed={liked}
          onClick={() =>
            updateJournal({ favorites: liked ? favorites.filter((k) => k !== id) : [...favorites, id] })
          }
        >
          <Star fill={liked ? 'currentColor' : 'none'} />
        </button>
      </div>
      <p className="scripture" style={{ fontSize: 1.55 * quranFontScale + 'rem' }} lang="ar" dir="rtl">
        {text || t(verse.status === 'error' ? 'quran.loadErrorTitle' : 'common.loading')}
      </p>
      {translation && item.translation && (
        <p lang="en" dir="ltr">
          {item.translation}
        </p>
      )}
      <div className="row">
        <button
          className="primary"
          disabled={done || !text}
          style={{ flex: 1 }}
          onClick={() => {
            setDhikrCount(day, id, n + 1);
            if (haptics) haptic(n + 1 === item.count ? 'complete' : 'tap');
          }}
        >
          {done ? t('adhkar.done') : t('adhkar.count') + ' · ' + n + ' / ' + item.count}
        </button>
        <button onClick={() => setDhikrCount(day, id, 0)} disabled={!n}>
          {t('common.reset')}
        </button>
      </div>
    </article>
  );
}
export default function AdhkarCategoryPage() {
  const { categoryId: id } = useParams(),
    {
      dictionary: { adhkar },
      t,
      language,
    } = useI18n(),
    day = useAdhkarDay();
  const [translation, show] = useState(language === 'en');
  const item = useSearchParams()[0].get('item'),
    { quranFontScale } = useSettings();
  useKeepAwake();
  useEffect(() => {
    if (item) document.getElementById(item)?.scrollIntoView();
  }, [item]);
  if (!isAdhkarCategoryId(id)) return <NotFoundPage />;
  const items = ADHKAR[id].items;
  return (
    <Page title={adhkar.categories[id]}>
      <div className="row">
        <button aria-pressed={translation} onClick={() => show(!translation)}>
          {adhkar.showTranslation}
        </button>
        <label>
          {t('quran.textSize')}
          <input
            type="range"
            min=".8"
            max="1.8"
            step=".1"
            value={quranFontScale}
            onChange={(e) => updateSettings({ quranFontScale: +e.target.value })}
          />
        </label>
        <button
          onClick={() => {
            if (confirm(adhkar.resetAllConfirm))
              resetDhikrCounts(
                day,
                items.map((x) => x.id),
              );
          }}
        >
          {adhkar.resetAll}
        </button>
      </div>
      <div className="reading stack">
        {items.map((a) => (
          <Entry key={a.id} item={a} translation={translation} />
        ))}
      </div>
    </Page>
  );
}
