import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUp, ArrowDown, Check, ChevronLeft } from 'lucide-react';
import { Choice, Page, Toggle, useCopy } from '@/components/Page';
import { usePreferences, includesQuery } from '@/components/preferences';
import { LocationDialog } from '@/components/LocationDialog';
import { Reliability } from '@/components/NotificationStatusDialog';
import { ReciterChoice } from '@/components/RecitationBar';
import { BackupSettings } from '@/components/BackupSettings';
import { useI18n } from '@/i18n';
import { formatLocation } from '@/i18n/format';
import { useCalculation } from '@/hooks/usePrayerTimes';
import { CALCULATION_METHOD_IDS } from '@/domain/prayer/methods';
import { PRAYER_IDS, MADHABS } from '@/domain/prayer/types';
import { useSettings, updateSettings, THEME_PREFERENCES, LANGUAGES, type HomeSection } from '@/stores/settings';
import { useSavedLocation, locationStore } from '@/stores/location';
import { useJournal, updateJournal } from '@/stores/journal';
import { resetReadingProgress } from '@/stores/quran';
import { pinWidget, widgetsSupported } from '@/services/widgets';
import { isNative } from '@/services/platform';
import { hapticsSupported } from '@/services/haptics';
import { wakeLockSupported } from '@/services/wakeLock';
import { DesktopSettings } from '@/desktop/DesktopSettings';
import styles from './SettingsPage.module.css';

function General() {
  const s = useSettings(),
    {
      t,
      dictionary: { settings: d },
    } = useI18n(),
    c = useCopy();
  const names = {
    reading: t('nav.quran'),
    adhkar: t('nav.adhkar'),
    calendar: t('nav.calendar'),
    plans: c('Daily portion', 'ورد اليوم'),
    day: c('My day', 'يومي'),
  };
  const sections = s.order.filter((key) => key !== 'day' || s.myDay);
  const move = (key: HomeSection, offset: number) => {
    const next = [...sections],
      index = next.indexOf(key);
    next.splice(index, 1);
    next.splice(index + offset, 0, key);
    updateSettings({ order: s.myDay ? next : [...next, 'day'] });
  };
  return (
    <>
      <div className="item">
        {d.timeFormat}
        <div className="segment">
          {[true, false].map((hour12) => (
            <button
              key={String(hour12)}
              aria-pressed={hour12 === s.hour12}
              onClick={() => updateSettings({ hour12 })}
            >
              {hour12 ? d.hour12 : d.hour24}
            </button>
          ))}
        </div>
      </div>
      <Toggle
        label={names.day}
        hint={c('Keep a private, manual record of your day.', 'دوّن عباداتك يدويًا في سجل خاص.')}
        checked={s.myDay}
        onChange={(myDay) => updateSettings({ myDay })}
      />
      {hapticsSupported && (
        <Toggle label={d.hapticFeedback} checked={s.haptics} onChange={(haptics) => updateSettings({ haptics })} />
      )}
      <h3>{t('nav.home')}</h3>
      <Toggle
        label={c('Simple home', 'الرئيسية المبسطة')}
        hint={c('Keep prayer times, Quran and adhkar.', 'عرض المواقيت والقرآن والأذكار فقط.')}
        checked={s.home.simple}
        onChange={(simple) => updateSettings({ home: { ...s.home, simple } })}
      />
      {!s.home.simple &&
        sections.map((k, index) => (
          <div className="item" key={k}>
            <Toggle
              label={names[k]}
              checked={s.home[k]}
              onChange={(v) => updateSettings({ home: { ...s.home, [k]: v } })}
            />
            <div className={styles.order}>
              {[-1, 1].map((offset) => {
                const label =
                  (offset === 1 ? c('Move down', 'نقل لأسفل') : c('Move up', 'نقل لأعلى')) + ' · ' + names[k];
                return (
                  <button
                    className="icon"
                    key={offset}
                    title={label}
                    aria-label={label}
                    disabled={!sections[index + offset]}
                    onClick={() => move(k, offset)}
                  >
                    {offset === 1 ? <ArrowDown /> : <ArrowUp />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      <DesktopSettings panel="general" />
    </>
  );
}
function Appearance() {
  const { theme, palette } = useSettings(),
    {
      dictionary: { settings: d },
    } = useI18n(),
    c = useCopy();
  return (
    <>
      <div className={styles.swatches} role="group" aria-label={d.theme}>
        {THEME_PREFERENCES.map((k) => (
          <button key={k} data-theme={k} aria-pressed={theme === k} onClick={() => updateSettings({ theme: k })}>
            <span aria-hidden />
            {d.themes[k]}
            {theme === k && <Check aria-hidden />}
          </button>
        ))}
      </div>
      <h3>{c('Palette', 'الألوان')}</h3>
      <div className={styles.palette}>
        {(['forest', 'clay'] as const).map((k) => (
          <button key={k} aria-pressed={palette === k} onClick={() => updateSettings({ palette: k })}>
            {k === 'forest' ? c('Forest', 'الغابة') : c('Clay', 'الطين')}
          </button>
        ))}
      </div>
      <div className="item">
        <span>
          {c('Preview', 'معاينة')}
          <small>{d.themes[theme]}</small>
        </span>
        <Link className="button primary" to="/">
          {c('View home', 'افتح الرئيسية')}
        </Link>
      </div>
    </>
  );
}
function Places() {
  const i = useI18n(),
    c = useCopy(),
    { t } = i,
    location = useSavedLocation(),
    { places } = useJournal();
  const [city, open] = useState(false);
  return (
    <>
      <div className="item">
        <span>
          {formatLocation(i, location)}
          <small>{location && (location.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)}</small>
          {location?.source === 'manual' && !location.timeZone && (
            <small role="alert">
              {c(
                'This older location follows the device time zone. Enter the coordinates again to confirm the local time zone.',
                'هذه الإحداثيات القديمة تتبع توقيت الجهاز. أدخلها مجددًا لتأكيد المنطقة الزمنية للموقع.',
              )}
            </small>
          )}
        </span>
        <button onClick={() => open(true)}>{t('location.chooseCity')}</button>
      </div>
      <h3>{c('Travel', 'السفر')}</h3>
      <small>
        {c(
          'Save a place, then switch cities here without using GPS.',
          'احفظ موقعًا للتبديل بين المدن يدويًا دون استخدام GPS.',
        )}
      </small>
      {location &&
        !places.some(
          (p) =>
            p.latitude === location.latitude &&
            p.longitude === location.longitude &&
            p.timeZone === location.timeZone,
        ) && (
          <div className="item">
            <button onClick={() => updateJournal({ places: [...places, location] })}>
              {c('Save for travel', 'حفظ للسفر')}
            </button>
          </div>
        )}
      {places.map((p, k) => (
        <div key={k} className="item">
          <button onClick={() => locationStore.set(p)}>{formatLocation(i, p)}</button>
          <button
            className="plain danger"
            onClick={() => updateJournal({ places: places.filter((_, n) => n !== k) })}
          >
            {t('common.clear')}
          </button>
        </div>
      ))}
      {city && <LocationDialog onClose={() => open(false)} />}
    </>
  );
}
function Calculations() {
  const s = useSettings(),
    i = useI18n(),
    d = i.dictionary.settings,
    c = useCopy(),
    { method, madhab } = useCalculation();
  return (
    <>
      <Toggle
        label={d.autoCalculation}
        hint={s.autoCalculation ? i.dictionary.methods[method] + ' · ' + i.dictionary.madhab[madhab] : undefined}
        checked={s.autoCalculation}
        onChange={(autoCalculation) => updateSettings({ autoCalculation })}
      />
      {!s.autoCalculation && (
        <>
          <Choice
            label={d.method}
            value={s.method}
            options={CALCULATION_METHOD_IDS}
            text={(m) => i.dictionary.methods[m]}
            onChange={(method) => updateSettings({ method })}
          />
          <Choice
            label={d.madhab}
            value={s.madhab}
            options={MADHABS}
            text={(m) => i.dictionary.madhab[m]}
            onChange={(madhab) => updateSettings({ madhab })}
          />
        </>
      )}
      <label className="item">
        {d.hijriAdjustment}
        <select value={s.hijriAdjustment} onChange={(e) => updateSettings({ hijriAdjustment: +e.target.value })}>
          {[-2, -1, 0, 1, 2].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <h3>{c('Adjustments in minutes', 'التعديلات بالدقائق')}</h3>
      <div className={styles.offsets}>
        {PRAYER_IDS.map((k) => (
          <label key={k}>
            {i.dictionary.prayers[k]}
            <select
              value={s.offsets[k] ?? 0}
              onChange={(e) => updateSettings({ offsets: { ...s.offsets, [k]: +e.target.value } })}
            >
              {Array.from({ length: 121 }, (_, n) => (
                <option value={n - 60} key={n}>
                  {n > 60 ? '+' : ''}
                  {n - 60}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </>
  );
}
function Updates() {
  const c = useCopy(),
    [message, note] = useState('');
  const check = async () => {
    try {
      const worker = await navigator.serviceWorker.getRegistration();
      if (!worker) throw new Error();
      await worker.update();
      note(
        worker.installing || worker.waiting
          ? c('An update is being prepared.', 'يجري تجهيز تحديث.')
          : c('Check completed. No pending update.', 'اكتمل الفحص. لا يوجد تحديث معلّق.'),
      );
    } catch {
      note(c('Could not check the web app. Check your connection.', 'تعذّر فحص تحديث الويب. تحقق من اتصالك.'));
    }
  };
  return (
    <div className="stack">
      <bdi>Al-Muslim v{__APP_VERSION__}</bdi>
      {window.alMuslimDesktop ? (
        <DesktopSettings panel="updates" />
      ) : isNative ? (
        <p>
          {c(
            'Update through the same store or distribution channel you used to install the app.',
            'حدّث التطبيق من المتجر أو جهة التثبيت الأصلية.',
          )}
        </p>
      ) : (
        <>
          <p>
            {c(
              'The browser checks for new app files when you open Al-Muslim.',
              'يتحقق المتصفح من ملفات التطبيق الجديدة عند فتح المسلم.',
            )}
          </p>
          {'serviceWorker' in navigator && import.meta.env.PROD && (
            <button onClick={check}>{c('Check for updates', 'التحقق من التحديثات')}</button>
          )}
        </>
      )}
      <p role="status">{message}</p>
      <Link to="/whats-new">{c('What’s new', 'ما الجديد')}</Link>
    </div>
  );
}
export default function SettingsPage() {
  const s = useSettings(),
    i = useI18n(),
    {
      t,
      dictionary: { settings: d },
    } = i,
    c = useCopy(),
    groups = usePreferences();
  const [message, say] = useState(''),
    [query, search] = useState('');
  const [params, select] = useSearchParams(),
    target = params.get('find');
  const active = groups.find((g) => g.key === target) ?? groups[0]!;
  const visible = groups.filter((g) => includesQuery(query, [g.label, ...g.terms]));
  return (
    <Page
      title={d.title}
      actions={
        target && (
          <button className={'plain ' + styles.back} onClick={() => select({})}>
            <ChevronLeft />
            {t('common.back')}
          </button>
        )
      }
    >
      <div className={styles.preferences}>
        <div className={styles.index} data-hide={!!target}>
          <input
            type="search"
            placeholder={c('Search preferences', 'ابحث في الإعدادات')}
            aria-label={c('Search preferences', 'ابحث في الإعدادات')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {visible.map(({ key, label, Icon }) =>
            key === 'about' ? (
              <Link key={key} className="button plain" style={{ justifyContent: 'flex-start' }} to="/about">
                <Icon />
                {label}
              </Link>
            ) : (
              <button
                className="plain"
                key={key}
                data-pref={key}
                aria-pressed={key === active.key}
                onClick={() => {
                  select({ find: key }, { replace: !!target });
                  say('');
                  search('');
                  window.scrollTo(0, 0);
                }}
              >
                <Icon />
                {label}
              </button>
            ),
          )}
          {!visible.length && <small>{c('No matching settings', 'لا توجد إعدادات مطابقة')}</small>}
        </div>
        <section className={styles.body} aria-label={active.label} data-hide={!target}>
          <h2>{active.label}</h2>
          {active.key === 'home' && <General />}
          {active.key === 'appearance' && <Appearance />}
          {active.key === 'language' && (
            <div className="segment">
              {LANGUAGES.map((language) => (
                <button
                  key={language}
                  lang={language}
                  aria-pressed={language === s.language}
                  onClick={() => updateSettings({ language })}
                >
                  {d.languages[language]}
                </button>
              ))}
            </div>
          )}
          {active.key === 'location' && <Places />}
          {active.key === 'prayer' && <Calculations />}
          {active.key === 'notifications' && <Reliability />}
          {active.key === 'quran' && (
            <>
              <ReciterChoice />
              <label className="item">
                {t('quran.volume')}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={s.playbackVolume}
                  onChange={(e) => updateSettings({ playbackVolume: +e.target.value })}
                />
              </label>
              <label className="item">
                {t('quran.textSize')}
                <input
                  type="range"
                  min=".8"
                  max="1.8"
                  step=".1"
                  value={s.quranFontScale}
                  onChange={(e) => updateSettings({ quranFontScale: +e.target.value })}
                />
              </label>
              {wakeLockSupported() && (
                <Toggle
                  label={d.keepAwake}
                  hint={d.keepAwakeHint}
                  checked={s.keepAwake}
                  onChange={(keepAwake) => updateSettings({ keepAwake })}
                />
              )}
              <button
                onClick={() => {
                  if (confirm(d.resetReadingConfirm)) {
                    resetReadingProgress();
                    say(d.resetReadingDone);
                  }
                }}
              >
                {d.resetReading}
              </button>
            </>
          )}
          {active.key === 'widgets' &&
            (widgetsSupported ? (
              <div className="stack">
                {(['next', 'times'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => void pinWidget(k).then((ok) => say(ok ? '' : t('widgets.pinUnsupported')))}
                  >
                    {t(k === 'next' ? 'widgets.addNext' : 'widgets.addTimes')}
                  </button>
                ))}
                <small>{t('widgets.pinUnsupported')}</small>
              </div>
            ) : (
              <DesktopSettings panel="widgets" />
            ))}
          {active.key === 'privacy' && <BackupSettings />}
          {active.key === 'updates' && <Updates />}
          {message && <p role="status">{message}</p>}
        </section>
      </div>
    </Page>
  );
}
