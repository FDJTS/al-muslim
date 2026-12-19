import styles from './Daily.module.css';
import { useState } from 'react';
import { LocationDialog } from '@/components/LocationDialog';
import { useI18n } from '@/i18n';
import { formatLocation } from '@/i18n/format';
import { useSavedLocation } from '@/stores/location';
import { updateSettings } from '@/stores/settings';
import { useCopy } from '@/components/Page';
export default function OnboardingPage() {
  const i = useI18n(),
    { t, language } = i,
    c = useCopy(),
    location = useSavedLocation();
  const [city, setCity] = useState(false);
  return (
    <main className={styles.welcome}>
      <div className="between">
        <img src="./logo.svg" alt="" width="50" />
        <button onClick={() => updateSettings({ language: language === 'ar' ? 'en' : 'ar' })}>
          {language === 'ar' ? 'English' : 'العربية'}
        </button>
      </div>
      <div className={styles.intro}>
        <div className="stack">
          <h1>{t('app.name')}</h1>
          <p>
            {c(
              'Read the Quran offline. Find prayer times and the qiblah by choosing a city, without sharing your location.',
              'اقرأ القرآن دون إنترنت. اختر مدينة لمعرفة المواقيت واتجاه القبلة دون مشاركة موقعك.',
            )}
          </p>
          <div className="row">
            <button className={location ? '' : 'primary'} onClick={() => setCity(true)}>
              {location ? formatLocation(i, location) : t('location.chooseCity')}
            </button>
            <button className={location ? 'primary' : 'plain'} onClick={() => updateSettings({ onboarded: true })}>
              {t(location ? 'onboarding.finish' : 'common.skip')}
            </button>
          </div>
        </div>
        <img src="./art/onboarding.svg" alt="" />
      </div>
      {city && <LocationDialog onClose={() => setCity(false)} />}
    </main>
  );
}
