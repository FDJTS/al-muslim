import { useState } from 'react';
import { Link } from 'react-router';
import { useNotificationControls } from '@/hooks/useNotificationControls';
import { useCalculation } from '@/hooks/usePrayerTimes';
import { useAsync } from '@/hooks/useAsync';
import { useI18n } from '@/i18n';
import { formatLocation } from '@/i18n/format';
import { OBLIGATORY_PRAYER_IDS } from '@/domain/prayer/types';
import { useSettings, updateNotificationSettings, updateSettings } from '@/stores/settings';
import { useSavedLocation } from '@/stores/location';
import { notifications, notificationOptions } from '@/services/notifications';
import { hasSound, setSound, adhanPlayer } from '@/services/adhanPlayer';
import { isNative } from '@/services/platform';
import { Toggle, useCopy } from './Page';
export function Reliability() {
  const ctrl = useNotificationControls(),
    { status } = ctrl;
  const i = useI18n(),
    { t } = i,
    c = useCopy(),
    location = useSavedLocation(),
    { method } = useCalculation();
  const { notifications: prefs, leadMinutes } = useSettings(),
    { prayers } = prefs;
  const [message, say] = useState(''),
    [refresh, update] = useState(0);
  const sound = useAsync(!isNative && 'caches' in window ? String(refresh) : null, hasSound);
  const custom = sound.status === 'ready' && sound.value;
  const test = async () => {
    try {
      await notifications.sendTest(
        {
          title: t('notification.testTitle'),
          body: c('Test requested from Al-Muslim', 'تنبيه تجريبي من المسلم'),
          label: t('notification.testTitle'),
        },
        notificationOptions(i, custom || prefs.sound === 'silent' ? prefs.sound : 'default'),
      );
      say(c('Test requested. Verify delivery on your device.', 'طُلب الاختبار. تحقّق من وصوله على جهازك.'));
    } catch {
      say(t('settings.testNotificationFailed'));
    }
  };
  const pick = async (file: File | null) => {
    try {
      await setSound(file);
      update((n) => n + 1);
      updateNotificationSettings({ sound: file ? 'adhan' : 'default' });
      say('');
    } catch {
      say(c('Select a supported sound up to 20 MB.', 'اختر ملف صوت مدعومًا حتى 20 ميغابايت.'));
    }
  };
  const permission = ctrl.permission;
  const permissionText =
    permission === 'granted'
      ? t('settings.permissionGranted')
      : permission === 'denied'
        ? t('settings.permissionDenied')
        : permission === 'prompt'
          ? t('settings.permissionPrompt')
          : t('settings.statusUnavailable');
  return (
    <div className="stack">
      <p>
        {formatLocation(i, location)} · {location?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone} ·{' '}
        {i.dictionary.methods[method]}
      </p>
      {!location && <small>{t('settings.notificationsNeedLocation')}</small>}
      {permission === 'unsupported' ? (
        <p>{t('settings.notificationsUnsupported')}</p>
      ) : (
        <>
          {location && (
            <Toggle
              label={t('settings.prayerNotifications')}
              checked={prefs.enabled}
              onChange={(on) => {
                if (!on) ctrl.disable();
                else
                  void ctrl.enable().then((result) => {
                    if (result !== 'granted') say(t('settings.notificationsDenied'));
                  });
              }}
            />
          )}
          <p>
            {isNative
              ? t('settings.notificationsNativeHint')
              : c(
                  'Keep the app running. Sleep, shutdown and system restrictions can delay or suppress alerts.',
                  'أبقِ التطبيق قيد التشغيل. قد تتأخر التنبيهات أو تتوقف عند السكون أو الإغلاق أو تقييد النظام.',
                )}
          </p>
          <div className="row">
            {OBLIGATORY_PRAYER_IDS.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={prayers[k]}
                  onChange={(e) => updateNotificationSettings({ prayers: { ...prayers, [k]: e.target.checked } })}
                />{' '}
                {i.dictionary.prayers[k]}
              </label>
            ))}
          </div>
          <label className="item">
            {c(
              'Additional reminder before prayer (minutes, 0 to disable)',
              'تذكير إضافي قبل الصلاة بالدقائق، ٠ للإيقاف',
            )}
            <select value={leadMinutes} onChange={(e) => updateSettings({ leadMinutes: +e.target.value })}>
              {Array.from({ length: 61 }, (_, n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {sound.status === 'ready' && (
            <>
              <label className="stack small">
                {c('Choose a local adhan or sound (up to 20 MB)', 'اختر أذانًا أو صوتًا محليًا حتى 20 ميغابايت')}
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void pick(f);
                  }}
                />
              </label>
              {custom && (
                <>
                  <Toggle
                    label={c('Use local file instead of system sound', 'استخدام الملف المحلي بدل صوت النظام')}
                    checked={prefs.sound === 'adhan'}
                    onChange={(v) => updateNotificationSettings({ sound: v ? 'adhan' : 'default' })}
                  />
                  <div className="row">
                    <button onClick={() => void adhanPlayer.play().then((ok) => say(ok ? '' : t('adhan.failed')))}>
                      {t('quran.play')}
                    </button>
                    <button onClick={() => void pick(null)}>{t('common.clear')}</button>
                  </div>
                </>
              )}
            </>
          )}
          {!isNative && (
            <Toggle
              label={c('Silent notifications', 'تنبيهات صامتة')}
              checked={prefs.sound === 'silent'}
              onChange={(v) => updateNotificationSettings({ sound: v ? 'silent' : 'default' })}
            />
          )}
          {!custom && (isNative || prefs.sound !== 'silent') && (
            <small>
              {c(
                'System notification sound. On Android, choose sounds in system notification settings.',
                'صوت إشعارات النظام. على أندرويد يمكنك اختيار الصوت من إعدادات إشعارات النظام.',
              )}
            </small>
          )}
          {permission === 'granted' && <button onClick={test}>{t('settings.testNotification')}</button>}
        </>
      )}
      <h3>{t('settings.notificationStatus')}</h3>
      <p>
        {t('settings.statusPermission')} · {permissionText}
      </p>
      {status && (
        <>
          <p>
            {t('settings.statusPending')} · {status.pending} — {t('settings.statusNext')} ·{' '}
            {status.next?.toLocaleString(i.locale) ?? '—'}
          </p>
          <small>
            {c('Schedule updated', 'تحديث الجدول')} · {status.lastScheduled?.toLocaleString(i.locale) ?? '—'}
            <br />
            {c('Last posted to the system', 'آخر إشعار أُرسل للنظام')} ·{' '}
            {status.lastShown?.toLocaleString(i.locale) ?? '—'}
          </small>
          {status.exactTiming !== undefined && (
            <p>
              {t('settings.statusExact')} ·{' '}
              {t(status.exactTiming ? 'settings.statusAllowed' : 'settings.statusNotAllowed')}
            </p>
          )}
          {status.batteryRestricted !== undefined && (
            <p>
              {t('settings.statusBackground')} ·{' '}
              {t(status.batteryRestricted ? 'settings.statusRestricted' : 'settings.statusUnrestricted')}
            </p>
          )}
          {status.channelBlocked && <p role="alert">{t('settings.categoryMuted')}</p>}
          {status.error && (
            <p role="alert">
              {t('settings.statusError')} · {status.error}
            </p>
          )}
        </>
      )}
      <div className="row">
        <button onClick={ctrl.refresh}>{t('settings.statusRefresh')}</button>
        {notifications.openSettings && (
          <button onClick={notifications.openSettings}>{t('onboarding.openNotificationSettings')}</button>
        )}
        {status?.exactTiming === false && notifications.openExactAlarmSettings && (
          <button onClick={notifications.openExactAlarmSettings}>{t('settings.exactAlarms')}</button>
        )}
        {status?.batteryRestricted && notifications.openBatterySettings && (
          <button onClick={notifications.openBatterySettings}>{t('settings.allowBackground')}</button>
        )}
      </div>
      <p role="status">{message}</p>
      <Link to="/trust">{c('Sources & privacy', 'المصادر والخصوصية')}</Link>
    </div>
  );
}
