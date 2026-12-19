import { useAsync } from '@/hooks/useAsync';
import { useI18n, type I18n } from '@/i18n';
import { toArabicIndic } from '@/i18n/format';
import type { SurahInfo } from '@/domain/quran/types';
import { normalizeArabic, searchAyahs } from '@/domain/quran/search';
import { loadSurah, loadSearchIndex } from '@/services/quranRepository';
import { Link } from 'react-router';
export function ayahMarker(n: number) {
  return '\u06DD' + toArabicIndic(n);
}
export function surahDisplayName(i: I18n, s: SurahInfo) {
  return i.language === 'ar' ? s.name : s.englishName;
}
export function surahMeta(i: I18n, s: SurahInfo) {
  return [i.dictionary.quran[s.revelation], i.t('quran.ayahCount', { count: s.ayahs })].join(' · ');
}
export function useSurahText(id: number, attempt = 0) {
  return useAsync(id + '-' + attempt, () => loadSurah(id));
}
export function matchesSurah(s: SurahInfo, q: string) {
  const value = q.trim().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15));
  if (!value) return true;
  if (/^\d+$/.test(value)) return s.id === Number(value);
  const arabic = normalizeArabic(value);
  return (
    (!!arabic && normalizeArabic(s.name).includes(arabic)) ||
    [s.englishName, s.meaning].join(' ').toLowerCase().includes(value.toLowerCase())
  );
}
export function VerseMatches({ query, onChoose }: { query: string; onChoose?: () => void }) {
  const { t } = useI18n();
  const load = useAsync(
    /[\u0600-\u06ff]/.test(query) && normalizeArabic(query).length >= 2 ? 'search' : null,
    loadSearchIndex,
  );
  if (load.status === 'idle') return null;
  if (load.status !== 'ready')
    return <p role="status">{t(load.status === 'error' ? 'quran.searchError' : 'quran.searching')}</p>;
  const { matches, total } = searchAyahs(load.value.index, query);
  return (
    <div>
      <h2>{t('quran.ayahResults')}</h2>
      <small role="status">
        {total ? t('quran.ayahResultsCount', { shown: matches.length, total }) : t('quran.noAyahResults')}
      </small>
      {matches.map(({ surah, ayah }) => (
        <Link
          key={surah + ':' + ayah}
          className="item"
          onClick={onChoose}
          to={'/quran/' + surah + '?ayah=' + ayah}
        >
          <span className="scripture" dir="rtl" lang="ar">
            {load.value.text[surah - 1]![ayah - 1]}
          </span>
          <bdi dir="ltr">
            {surah}:{ayah}
          </bdi>
        </Link>
      ))}
    </div>
  );
}
