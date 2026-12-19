import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import type { DesktopAPI, DesktopState, Switch, UpdateState } from '../../desktop/contracts.cjs';
import styles from './DesktopSettings.module.css';

type Panel = 'general' | 'widgets' | 'updates';
function Settings({ api, panel }: { api: DesktopAPI; panel: Panel }) {
  const ar = useI18n().language === 'ar';
  const [data, setData] = useState<DesktopState | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let mounted = true;
    const disconnect = api.onState(setData);
    void api
      .state()
      .then((state) => {
        if (mounted) setData(state);
      })
      .catch(() => setError(true));
    return () => {
      mounted = false;
      disconnect();
    };
  }, [api]);

  const perform = (task: Promise<void>) => {
    setError(false);
    void task.catch(() => setError(true));
  };
  const option = (key: Switch, english: string, arabic: string) => (
    <label>
      <input
        role="switch"
        type="checkbox"
        checked={data?.prefs[key] ?? false}
        onChange={(event) => perform(api.set(key, event.target.checked))}
      />
      {ar ? arabic : english}
    </label>
  );
  const status: Record<UpdateState, string> = {
    idle: '',
    checking: ar ? 'جارٍ التحقق…' : 'Checking for updates…',
    current: ar ? 'لا يوجد إصدار مستقر أحدث.' : 'There is no newer stable release.',
    available: ar ? 'يتوفر إصدار جديد' : 'New release available',
    downloading: ar ? 'جارٍ التنزيل والتحقق…' : 'Downloading and verifying…',
    saved: ar
      ? 'تم التحقق من الملف وحفظه. افتحه لتثبيت التحديث.'
      : 'Verified and saved. Open the file to install the update.',
    failed: ar
      ? 'تعذّر إتمام التحديث والتحقق منه. لم يُثبّت أي ملف.'
      : 'The update could not be completed and verified. No files were installed.',
  };

  return (
    <section className={styles.desktop}>
      {panel === 'general' && <h3>{ar ? 'سطح المكتب' : 'Desktop'}</h3>}
      {data && (
        <>
          {panel === 'general' && (
            <>
              {data.canLaunch && option('launch', 'Start at sign-in', 'التشغيل عند تسجيل الدخول')}
              {data.tray && (
                <>
                  {option(
                    'minimizeToTray',
                    'Hide in the tray when minimized',
                    'إخفاء التطبيق في شريط النظام عند التصغير',
                  )}
                  {option(
                    'closeToTray',
                    'Keep running in the tray when closed',
                    'متابعة التشغيل في شريط النظام عند إغلاق النافذة',
                  )}
                </>
              )}
              <p>
                {ar
                  ? 'تتطلب التنبيهات بقاء التطبيق قيد التشغيل والجهاز مستيقظًا. قد يمنع النظام ظهور الإشعارات حتى مع تفعيلها هنا.'
                  : 'Alerts require the app to be running and the computer awake. Your system may silence notifications even when enabled here.'}
              </p>
            </>
          )}
          {panel === 'widgets' && (
            <>
              {option('prayers', 'Prayer times and countdown', 'مواقيت الصلاة والعد التنازلي')}
              {option('reading', 'Hijri date, reading plan and adhkar', 'التاريخ الهجري والورد والأذكار')}
              {option('audio', 'Mini recitation player', 'مشغّل التلاوة المصغّر')}
              {option('onTop', 'Keep widgets on top', 'إبقاء النوافذ المصغّرة في المقدمة')}
            </>
          )}
          {panel === 'updates' && (
            <>
              {data.updates === 'managed' && (
                <p>
                  {ar
                    ? 'استخدم المتجر أو مدير الحزم لتحديث هذا الإصدار.'
                    : 'Update through your store or package manager.'}
                </p>
              )}
              {data.updates === 'unconfigured' && (
                <p>
                  {ar
                    ? 'التحقق الموقّع غير متاح في هذه النسخة.'
                    : 'Signed update checks are unavailable in this build.'}
                </p>
              )}
              {data.updates === 'ready' && (
                <>
                  <p>
                    {ar
                      ? 'يتصل التحقق بخدمة GitHub Releases. لا يبدأ تنزيل المثبّت إلا باختيارك، ويُفحص توقيعه وبصمته قبل حفظه.'
                      : 'Checks contact GitHub Releases. Downloads start at your request. The signature and SHA-256 digest are verified before saving.'}
                  </p>
                  {option(
                    'autoCheck',
                    'Check automatically at launch and daily',
                    'التحقق تلقائيًا عند التشغيل ويوميًا',
                  )}
                  <button
                    type="button"
                    onClick={() => perform(api.check())}
                    disabled={data.status === 'checking' || data.status === 'downloading'}
                  >
                    {ar ? 'التحقق الآن' : 'Check now'}
                  </button>
                  <p role="status">
                    {status[data.status]} {data.status === 'available' && <bdi>{data.version}</bdi>}
                  </p>
                  {data.status === 'available' && (
                    <button type="button" onClick={() => perform(api.download())}>
                      {ar ? 'تنزيل المثبّت والتحقق منه' : 'Download and verify installer'}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{ar ? 'تعذّر تنفيذ الطلب.' : 'The desktop request failed.'}</p>}
    </section>
  );
}

export function DesktopSettings({ panel }: { panel: Panel }) {
  return window.alMuslimDesktop ? <Settings panel={panel} api={window.alMuslimDesktop} /> : null;
}
