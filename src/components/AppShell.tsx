import { lazy, Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { PanelLeftClose, PanelLeftOpen, Search, MoveLeft, MapPin } from 'lucide-react';
import { formatLocation } from '@/i18n/format';
import { useI18n } from '@/i18n';
import { useSavedLocation } from '@/stores/location';
import { useSettings, updateSettings } from '@/stores/settings';
import { storage } from '@/services/storage';
import { useLinks } from './navigation';
import { useCopy } from './Page';
import { LocationDialog } from './LocationDialog';
import { LoadingState } from './states';
import { PlayerProvider } from './RecitationBar';
import styles from './AppShell.module.css';
const SearchDialog = lazy(() => import('./SearchDialog'));

export function AppShell() {
  const links = useLinks(),
    i = useI18n(),
    { t } = i,
    c = useCopy();
  const [popup, setPopup] = useState<'city' | 'search' | null>(null);
  const { railCollapsed } = useSettings(),
    place = useSavedLocation();
  const nav = useNavigate(),
    { pathname } = useLocation();
  const home = pathname === '/';
  const parent = pathname.split('/').length > 2 ? '/' + pathname.split('/')[1] : null;
  const showCity = ['/prayers', '/qiblah', '/ramadan', '/calendar'].includes(pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector('main')?.focus({ preventScroll: true });
  }, [pathname]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.isComposing) return;
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') {
        e.preventDefault();
        setPopup('search');
      }
      const dest = (
        { Digit1: '/', Digit2: '/prayers', Digit3: '/quran', Digit4: '/adhkar', Digit5: '/settings' } as Record<
          string,
          string
        >
      )[e.code];
      if (e.altKey && !e.ctrlKey && dest) {
        e.preventDefault();
        void nav(dest);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [nav]);
  const link = ({ to, label, Icon }: (typeof links)[number]) => (
    <NavLink key={to} to={to} end={to === '/'} title={label} aria-label={label}>
      <Icon aria-hidden />
      <span>{label}</span>
    </NavLink>
  );
  const group = (name: string, routes: string[]) => (
    <section aria-label={name}>
      <h2>{name}</h2>
      {links.filter((l) => routes.includes(l.to)).map(link)}
    </section>
  );
  const toggle = c(
    railCollapsed ? 'Expand sidebar' : 'Collapse sidebar',
    railCollapsed ? 'توسيع الشريط الجانبي' : 'طي الشريط الجانبي',
  );
  return (
    <div className={styles.shell} data-collapsed={railCollapsed}>
      <PlayerProvider>
        <button className={styles.skip} onClick={() => document.querySelector('main')?.focus()}>
          {t('nav.skipToContent')}
        </button>
        <aside className={styles.rail}>
          <div className={styles.brand}>
            <img width="34" height="34" alt="" src="./logo.svg" />
            <span>{t('app.name')}</span>
            <button
              type="button"
              aria-label={toggle}
              title={toggle}
              className="icon"
              onClick={() => updateSettings({ railCollapsed: !railCollapsed })}
            >
              {railCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>
          <button
            className={styles.search}
            onClick={() => setPopup('search')}
            title={t('common.search')}
            aria-label={railCollapsed ? t('common.search') : undefined}
            aria-keyshortcuts="Control+k Meta+k"
          >
            <Search />
            <span>{t('common.search')}</span>
            <kbd dir="ltr">{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <nav aria-label={t('nav.label')}>
            {group(c('Daily', 'اليوم'), ['/', '/prayers', '/quran', '/adhkar', '/qiblah', '/calendar'])}
            {group(c('Personal', 'عباداتي'), ['/khatma', '/ramadan', '/day'])}
            {group(c('Settings', 'الإعدادات'), ['/settings', '/trust', '/whats-new'])}
          </nav>
        </aside>
        <div className={styles.workspace}>
          <header className={styles.top} data-city={showCity}>
            {parent ? (
              <button className="plain" onClick={() => void nav(parent)}>
                <MoveLeft />
                {links.find((item) => item.to === parent)?.label}
              </button>
            ) : showCity ? (
              <button className="plain" onClick={() => setPopup('city')}>
                <MapPin />
                {place ? formatLocation(i, place) : t('location.chooseCity')}
              </button>
            ) : (
              <div className={styles.mobileBrand}>
                <img src="./logo.svg" width="28" height="28" alt="" />
                {t('app.name')}
              </div>
            )}
            <div className="row">
              {home && (
                <NavLink to="/settings" aria-label={t('nav.settings')}>
                  {t('nav.settings')}
                </NavLink>
              )}
              <button className="icon" aria-label={t('common.search')} onClick={() => setPopup('search')}>
                <Search />
              </button>
            </div>
          </header>
          <main tabIndex={-1}>
            {!storage.persistent && (
              <p role="alert">
                {c(
                  'Persistent storage is unavailable. Changes are temporary.',
                  'التخزين غير متاح. التغييرات مؤقتة.',
                )}
              </p>
            )}
            <Suspense fallback={<LoadingState />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
        <nav className={styles.dock} aria-label={t('nav.label')}>
          {links.filter((l) => ['/', '/prayers', '/quran', '/adhkar', '/more'].includes(l.to)).map(link)}
        </nav>
        {popup === 'city' && <LocationDialog onClose={() => setPopup(null)} />}
        {popup === 'search' && (
          <Suspense fallback={<LoadingState />}>
            <SearchDialog onClose={() => setPopup(null)} />
          </Suspense>
        )}
      </PlayerProvider>
    </div>
  );
}
