import { useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { Link, useLocation } from 'react-router';
import { useI18n } from '@/i18n';
import { Page, useCopy } from '@/components/Page';
import { useSettings } from '@/stores/settings';
import { usesUmmAlQura } from '@/domain/hijri';
import { useCalculation } from '@/hooks/usePrayerTimes';
import { useNotificationControls } from '@/hooks/useNotificationControls';
import { PRAYER_IDS } from '@/domain/prayer/types';
const repo = 'https://github.com/fut0r/al-muslim';
export default function InfoPage() {
  const i = useI18n(),
    c = useCopy(),
    {
      dictionary: { settings: d },
    } = i,
    { pathname } = useLocation();
  const [show, open] = useState(false);
  const licenses = useAsync(show ? 'license' : null, async () => {
    const result = await fetch('./legal/third-party.txt');
    if (!result.ok) throw new Error('license');
    return result.text();
  });
  const trust = c('Sources & privacy', 'المصادر والخصوصية'),
    news = c('What’s new', 'ما الجديد');
  const { method, madhab } = useCalculation(),
    { offsets } = useSettings(),
    { status } = useNotificationControls();
  const link = (label: string, url: string) => (
    <a href={url} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
  if (pathname === '/whats-new')
    return (
      <Page title={c('What’s new in 3.0', 'ما الجديد في 3.0')}>
        <article className="panel reading">
          <h2>
            {i.t('app.name')} · <bdi>v{__APP_VERSION__}</bdi>
          </h2>
          <p>
            {c(
              'Home now shows your city, the Hijri and Gregorian dates and the countdown to the next prayer in one place. Choose Customize to reorder shortcuts or turn on My day.',
              'في أعلى الرئيسية ستجد مدينتك والتاريخين الهجري والميلادي والوقت المتبقي للصلاة القادمة. اختر «تخصيص» لترتيب الاختصارات أو تفعيل «يومي».',
            )}
          </p>
          <Link to="/khatma">
            {c('Set a khatma deadline and record what you read each day', 'حدّد موعد الختمة وسجّل ما قرأته كل يوم')}
          </Link>
          <Link to="/quran">
            {c(
              'Repeat a passage or keep listening as you switch pages',
              'كرّر تلاوة مقطع أو واصل الاستماع أثناء التنقّل بين الصفحات',
            )}
          </Link>
          <Link to="/settings?find=privacy">
            {c('Choose what to back up and encrypt it with a password', 'اختر ما تريد نسخه احتياطيًا وشفّره بكلمة مرور')}
          </Link>
          <small>
            {c(
              'After upgrading, check your alert sound. The previous adhan recording is no longer included.',
              'راجع صوت التنبيه بعد الترقية. لم يعد تسجيل الأذان السابق مرفقًا بالتطبيق.',
            )}
          </small>
          {link(c('Published releases', 'الإصدارات المنشورة'), repo + '/releases')}
        </article>
      </Page>
    );
  if (pathname === '/trust')
    return (
      <Page title={trust}>
        <article className="panel reading">
          <img className="heroArt" src="./art/privacy.svg" alt="" />
          <h2>{d.privacy}</h2>
          <p>
            {c(
              'Settings, location and worship history stay on this device until you export them. No accounts, advertising or analytics. The web app contacts its host for installation and updates. Your system may use network services when locating you.',
              'تبقى الإعدادات والموقع وسجل العبادات محليًا إلى أن تصدّرها. دون حسابات أو إعلانات أو تحليلات. يتصل تطبيق الويب بالمضيف للتثبيت والتحديث، وقد يستخدم النظام الشبكة عند تحديد الموقع.',
            )}
          </p>
          <p>
            {c(
              'Playing a recitation requests audio from cdn.mp3quran.net, which sees the network address and track. Desktop update checks, when enabled, contact GitHub. External links open the indicated websites.',
              'عند التشغيل يتلقى cdn.mp3quran.net عنوان الشبكة وطلب التسجيل. يتصل فحص تحديثات الكمبيوتر عند تفعيله بموقع GitHub. تفتح الروابط الخارجية المواقع المشار إليها.',
            )}
          </p>
          <h2>{d.quranText}</h2>
          <p>
            {d.quranTextValue} {link('Tanzil', 'https://tanzil.net/')}
          </p>
          <p>{d.tafsirValue}</p>
          <p>
            {c(
              'Adhkar list their references individually. Recitation timings come from MP3Quran. Redistribution permissions for tafsir and recordings still need verification.',
              'تظهر المراجع مع كل ذكر. توقيتات التلاوات من MP3Quran. ما زال تصريح إعادة توزيع التفسير والتسجيلات قيد المراجعة.',
            )}
          </p>
          <h2>{d.prayer}</h2>
          <p>
            adhan · {i.dictionary.methods[method]} · {i.dictionary.madhab[madhab]}
          </p>
          <p>
            {PRAYER_IDS.map((k) => i.dictionary.prayers[k] + ' ' + offsets[k]).join(' · ')} (
            {c('minutes', 'دقيقة')})
          </p>
          <p>{i.t(usesUmmAlQura ? 'calendar.estimateNote' : 'calendar.estimateNoteTabular')}</p>
          <p>{i.t('qiblah.calibrate')}</p>
          <Link to="/settings?find=notifications">
            {d.notificationStatus} · {status?.pending ?? '—'} {d.statusPending}
          </Link>
          <p>
            {c(
              'Reporting opens GitHub. No app data is attached. Review what you type before submitting.',
              'يفتح الإبلاغ موقع GitHub دون إرفاق بيانات التطبيق. راجع ما تكتبه قبل الإرسال.',
            )}
          </p>
          {link(c('Report a text or timing error', 'أبلغ عن خطأ في النص أو المواقيت'), repo + '/issues/new')}
          <Link to="/about">{d.about}</Link>
        </article>
      </Page>
    );
  return (
    <Page title={d.about}>
      <article className="panel reading">
        <div className="row">
          <img src="./logo.svg" width="80" alt="" />
          <div>
            <h2>{i.t('app.name')}</h2>
            <small>
              <bdi>v{__APP_VERSION__}</bdi>
            </small>
          </div>
        </div>
        <p>{d.openSourceValue}</p>
        <div className="item">
          <span>{d.developer}</span>
          {link('Zyad Mohamed (fut0r)', 'https://fut0r.arabdev.site')} {link('ArabDev', 'https://arabdev.site')}
        </div>
        <div className="item">
          <span>{d.license}</span>
          {link('GPL-3.0-only', repo + '/blob/main/LICENSE')}
        </div>
        <div className="row">
          {link('Al-Muslim', 'https://almuslim.arabdev.site')}
          {link(d.repository, repo)}
        </div>
        <details onToggle={(e) => open(e.currentTarget.open)}>
          <summary>{c('Third-party licenses', 'تراخيص الجهات الخارجية')}</summary>
          <pre style={{ whiteSpace: 'pre-wrap', maxHeight: '45vh', overflow: 'auto' }} dir="ltr">
            {licenses.status === 'ready'
              ? licenses.value
              : i.t(licenses.status === 'error' ? 'errors.title' : 'common.loading')}
          </pre>
        </details>
        <Link to="/whats-new">{news}</Link>
        <Link to="/trust">{trust}</Link>
        <h2>{c('Keyboard shortcuts', 'اختصارات لوحة المفاتيح')}</h2>
        <p>
          <bdi>Ctrl / ⌘ + K</bdi> · {i.t('common.search')}
        </p>
        <p>
          <bdi>Alt + 1–5</bdi> ·{' '}
          {[i.t('nav.home'), i.t('nav.prayers'), d.quran, i.t('nav.adhkar'), d.title].join(' · ')}
        </p>
      </article>
    </Page>
  );
}
