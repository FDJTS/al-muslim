import { useState } from 'react';
import {
  download,
  exportData,
  legacyKey,
  previewData,
  resetData,
  restoreData,
  restoreLegacy,
  sections,
  type Section,
} from '@/services/backup';
import { clearFaults, faults, recordFault } from '@/services/diagnostics';
import { storage } from '@/services/storage';
import { setSound } from '@/services/adhanPlayer';
import { useCopy } from './Page';
import { useI18n } from '@/i18n';
import { isNative } from '@/services/platform';
import { nativeFilesAvailable, saveNativeFile } from '@/services/nativeFiles';
export function BackupSettings() {
  const c = useCopy(),
    { t } = useI18n();
  const [selected, choose] = useState<Section[]>([...sections]),
    [password, change] = useState('');
  const [preview, show] = useState<Awaited<ReturnType<typeof previewData>> | null>(null);
  const [message, say] = useState(''),
    [busy, wait] = useState(false);
  const labels = {
    settings: t('nav.settings'),
    quran: c('Bookmarks & reading', 'العلامات والقراءة'),
    adhkar: t('nav.adhkar'),
    location: t('location.title'),
    journal: c('Plans, goals, history, queue & places', 'الخطط والأهداف والسجل والقائمة والأماكن'),
  };
  const desktop = window.alMuslimDesktop;
  const run = async (operation: () => Promise<void>) => {
    wait(true);
    say('');
    try {
      await operation();
    } catch {
      recordFault('restore');
      say(
        c(
          'Cannot complete this action. Check the file, password and available storage.',
          'تعذّر إتمام العملية. راجع الملف وكلمة المرور والمساحة المتاحة.',
        ),
      );
    } finally {
      wait(false);
    }
  };
  const save = async (text: string, file: string) => {
    if (desktop) {
      await desktop.saveBackup(text);
      return;
    }
    if (isNative) {
      await saveNativeFile(file, text);
      return;
    }
    download(text, file);
  };
  const canSave = !isNative || nativeFilesAvailable;
  const open = async (input: File | string | null) => {
    show(null);
    if (!input) return;
    if (typeof input !== 'string' && input.size > 8000000) throw new Error('size');
    show(await previewData(typeof input === 'string' ? input : await input.text(), password));
  };
  const confirmMessage = c(
    'Replace the listed local data? This reloads the app.',
    'استبدال البيانات المحلية المحددة وإعادة تحميل التطبيق؟',
  );
  return (
    <>
      <div className="stack">
        {!storage.persistent ? (
          <p role="alert">{c('Storage unavailable', 'التخزين غير متاح')}</p>
        ) : (
          <>
            <small>
              {c(
                'A backup can contain location and private history. Set a password to encrypt it. Audio files and desktop preferences are excluded.',
                'قد تتضمن النسخة الموقع والسجل الخاص. أدخل كلمة مرور لتشفيرها. لا تشمل الملفات الصوتية وتفضيلات سطح المكتب.',
              )}
            </small>
            <div className="row">
              {sections.map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    onChange={(e) =>
                      choose(e.target.checked ? [...selected, key] : selected.filter((k) => k !== key))
                    }
                  />{' '}
                  {labels[key]}
                </label>
              ))}
            </div>
            <label className="stack small">
              {c('Optional password', 'كلمة مرور اختيارية')}
              <input
                autoComplete="new-password"
                type="password"
                value={password}
                onChange={(e) => {
                  change(e.target.value);
                  show(null);
                }}
              />
            </label>
            {canSave ? (
              <button
                disabled={!selected.length || busy}
                onClick={() =>
                  void run(async () =>
                    save(await exportData(localStorage, selected, password), 'al-muslim-backup.json'),
                  )
                }
              >
                {c('Export selected data', 'تصدير المحدد')}
              </button>
            ) : (
              <small>
                {c('File sharing is unavailable in this app.', 'مشاركة الملفات غير متاحة على هذا الجهاز.')}
              </small>
            )}
            {desktop ? (
              <button disabled={busy} onClick={() => void run(async () => open(await desktop.openBackup()))}>
                {c('Open backup', 'فتح نسخة')}
              </button>
            ) : (
              <label className="stack small">
                {c('Preview backup', 'معاينة نسخة')}
                <input
                  type="file"
                  accept=".json"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void run(() => open(file));
                  }}
                />
              </label>
            )}
            {preview && (
              <section className="stack">
                <p>
                  {c('Sections to replace', 'الأقسام التي ستُستبدل')} ·{' '}
                  {sections
                    .filter((k) => k in preview)
                    .map((k) => labels[k])
                    .join(' · ')}
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (confirm(confirmMessage)) {
                        restoreData(localStorage, preview);
                        location.reload();
                      }
                    })
                  }
                >
                  {c('Restore backup', 'استعادة النسخة')}
                </button>
              </section>
            )}
            {storage.get(legacyKey) && (
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (
                      confirm(
                        c(
                          'Return all app data to the pre-upgrade snapshot?',
                          'استعادة جميع البيانات إلى حالتها قبل الترقية؟',
                        ),
                      )
                    ) {
                      restoreLegacy(localStorage);
                      location.reload();
                    }
                  })
                }
              >
                {c('Restore 2.1.0 snapshot', 'استعادة نسخة 2.1.0')}
              </button>
            )}
            <button
              disabled={!selected.length || busy}
              className="danger"
              onClick={() =>
                void run(async () => {
                  const all = selected.length === sections.length;
                  if (
                    !confirm(
                      all
                        ? c(
                            'Delete ALL local app records, the migration backup and your selected sound?',
                            'حذف جميع بيانات التطبيق والنسخة السابقة والصوت المختار؟',
                          )
                        : c('Delete selected sections?', 'حذف الأقسام المحددة؟'),
                    )
                  )
                    return;
                  if (all && 'caches' in window) await setSound(null);
                  resetData(localStorage, selected);
                  location.reload();
                })
              }
            >
              {selected.length === sections.length
                ? c('Reset all data', 'حذف جميع البيانات')
                : c('Reset selection', 'مسح المحدد')}
            </button>
          </>
        )}
        <h3>{c('Local error log', 'سجل الأخطاء المحلي')}</h3>
        <small>
          {c(
            'Only timestamps and error categories are kept. Nothing is sent.',
            'يُحفظ التوقيت ونوع الخطأ فقط دون إرسال أي بيانات.',
          )}
        </small>
        <div className="row">
          {canSave && (
            <button onClick={() => void run(() => save(JSON.stringify(faults()), 'errors.json'))}>
              {c('Export log', 'تصدير السجل')}
            </button>
          )}
          <button
            onClick={() => {
              clearFaults();
              say(c('Log cleared', 'تم مسح السجل'));
            }}
          >
            {t('common.clear')}
          </button>
        </div>
        <p role="status">{message}</p>
      </div>
    </>
  );
}
