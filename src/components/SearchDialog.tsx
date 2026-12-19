import { usePreferences, includesQuery } from './preferences';
import { useState } from 'react';
import { Link } from 'react-router';
import { useI18n } from '@/i18n';
import { SURAHS } from '@/services/quranRepository';
import { ADHKAR_CATEGORY_IDS } from '@/data/adhkar';
import { Dialog, useCopy } from './Page';
import { useLinks } from './navigation';
import { matchesSurah, surahDisplayName, VerseMatches } from './quran';
export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const i = useI18n(),
    c = useCopy(),
    links = useLinks(),
    preferences = usePreferences();
  const [query, set] = useState('');
  const q = query.trim();
  const options = [
    ...links,
    ...ADHKAR_CATEGORY_IDS.map((key) => ({ to: '/adhkar/' + key, label: i.dictionary.adhkar.categories[key] })),
    ...preferences
      .filter((group) => group.key !== 'about' && includesQuery(q, [group.label, ...group.terms]))
      .map((group) => ({
        to: '/settings?find=' + group.key,
        label: group.label + ' · ' + i.t('nav.settings'),
        terms: group.terms,
      })),
  ];
  const found = options.filter((item) => 'terms' in item || includesQuery(q, [item.label])).slice(0, 10);
  const chapters = q ? SURAHS.filter((s) => matchesSurah(s, q)).slice(0, 8) : [];
  return (
    <Dialog title={i.t('common.search')} onClose={onClose}>
      <input
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.closest('dialog')?.querySelector('a')?.click();
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.currentTarget.closest('dialog')?.querySelector('a')?.focus();
          }
        }}
        autoFocus
        type="search"
        aria-label={i.t('common.search')}
        placeholder={c('Pages, surahs, verses or settings', 'الصفحات والسور والآيات والإعدادات')}
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      <div>
        {found.map(({ to, label }) => (
          <Link key={to} className="item" onClick={onClose} to={to}>
            {label}
          </Link>
        ))}
        {chapters.map((s) => (
          <Link key={s.id} className="item" onClick={onClose} to={'/quran/' + s.id}>
            {s.id} · {surahDisplayName(i, s)}
          </Link>
        ))}
      </div>
      {!found.length && !chapters.length && (
        <small>{c('No matching pages or surahs', 'لم يتم العثور على صفحات أو سور')}</small>
      )}
      <VerseMatches query={q} onChoose={onClose} />
    </Dialog>
  );
}
