import { useMemo, useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { saveCity, saveCoordinates, useDeviceLocation } from '@/hooks/useLocationActions';
import { useI18n, type I18n } from '@/i18n';
import { countryName, loadCities, nearestCity, searchCities, type City } from '@/services/cities';
import { isValidTimeZone } from '@/domain/time';
import { Dialog, useCopy } from './Page';
import { locationStore } from '@/stores/location';
import { useJournal } from '@/stores/journal';

export { formatLocation as locationLabel } from '@/i18n/format';

function cityName(i18n: I18n, city: City): string {
  return (i18n.language === 'ar' && city.nameAr) || city.name;
}

function parseCoordinate(value: string, limit: number): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '' || !/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Math.abs(parsed) <= limit ? parsed : null;
}

interface LocationDialogProps {
  onClose(): void;
}

/**
 * Lets the user set their location: from the device, by picking a city from
 * the bundled list, or by typing coordinates. Works fully offline, and the
 * device position is never required.
 */
export function LocationDialog({ onClose }: LocationDialogProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const { places } = useJournal();
  const device = useDeviceLocation();

  const [query, setQuery] = useState('');
  const [showCoordinates, setShowCoordinates] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const c = useCopy();
  const [zoneOverride, setZone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // The city list is only fetched once the dialog is actually opened.
  const cityList = useAsync('cities', loadCities);
  const cities = cityList.status === 'ready' ? cityList.value : null;
  const citiesFailed = cityList.status === 'error';

  const results = useMemo(() => (cities ? searchCities(cities, query) : []), [cities, query]);
  const searching = query.trim().length >= 2;
  const parsedLatitude = parseCoordinate(latitude, 90);
  const parsedLongitude = parseCoordinate(longitude, 180);

  const proposal = useMemo(
    () =>
      cities && parsedLatitude !== null && parsedLongitude !== null
        ? nearestCity(cities, { latitude: parsedLatitude, longitude: parsedLongitude })
        : undefined,
    [cities, parsedLatitude, parsedLongitude],
  );
  const zone = zoneOverride || proposal?.timeZone || '';
  const zones = useMemo(() => {
    if (!showCoordinates) return [];
    const available = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    return [
      ...new Set([
        'UTC',
        Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...available,
        ...(cities ?? []).map((city) => city.timeZone),
      ]),
    ].sort();
  }, [cities, showCoordinates]);
  const close = () => {
    device.clearFailure();
    setQuery('');
    setSubmitted(false);
    onClose();
  };

  const useDevice = async () => {
    if (await device.locate()) close();
  };

  const submitCoordinates = () => {
    setSubmitted(true);
    if (parsedLatitude === null || parsedLongitude === null) return;
    if (!isValidTimeZone(zone)) return;
    saveCoordinates({ latitude: parsedLatitude, longitude: parsedLongitude }, zone, proposal);
    close();
  };

  return (
    <Dialog onClose={close} title={t('location.title')}>
      <p>{t('location.why')}</p>
      {places.map((p, n) => (
        <button
          key={n}
          onClick={() => {
            locationStore.set(p);
            close();
          }}
        >
          {(i18n.language === 'ar' && p.nameAr) || p.name || p.latitude + ', ' + p.longitude}
        </button>
      ))}
      {'geolocation' in navigator && !window.alMuslimDesktop && (
        <button onClick={useDevice} disabled={device.busy}>
          {t(device.busy ? 'location.locating' : 'location.useDevice')}
        </button>
      )}
      {device.failure && <p role="alert">{t(`location.${device.failure}`)}</p>}
      <label className="stack small">
        {t('location.chooseCity')}
        <input
          type="search"
          placeholder={t('location.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {citiesFailed ? (
        <p role="alert">{t('location.citiesError')}</p>
      ) : !searching ? (
        <small>{t('location.searchHint')}</small>
      ) : !cities ? (
        t('common.loading')
      ) : !results.length ? (
        t('location.noResults')
      ) : (
        <div>
          {results.map((city) => (
            <button
              className="item plain"
              style={{ width: '100%' }}
              key={[city.name, city.latitude, city.longitude].join()}
              onClick={() => {
                saveCity(city);
                close();
              }}
            >
              {cityName(i18n, city)}
              <small>{countryName(city.countryCode, i18n.language)}</small>
            </button>
          ))}
        </div>
      )}
      <button
        className="plain"
        aria-expanded={showCoordinates}
        onClick={() => setShowCoordinates(!showCoordinates)}
      >
        {t('location.enterCoordinates')}
      </button>
      {showCoordinates && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void submitCoordinates();
          }}
        >
          <label className="stack small">
            {t('location.latitude')}
            <input
              dir="ltr"
              value={latitude}
              onChange={(e) => {
                setLatitude(e.target.value);
                setZone('');
              }}
            />
          </label>
          {submitted && parsedLatitude === null && <p role="alert">{t('location.latitudeError')}</p>}
          <label className="stack small">
            {t('location.longitude')}
            <input
              dir="ltr"
              value={longitude}
              onChange={(e) => {
                setLongitude(e.target.value);
                setZone('');
              }}
            />
          </label>
          {submitted && parsedLongitude === null && <p role="alert">{t('location.longitudeError')}</p>}
          {parsedLatitude !== null && parsedLongitude !== null && (
            <>
              <label className="stack small">
                {c('Time zone', 'المنطقة الزمنية')}
                <select
                  dir="ltr"
                  aria-label={c('Time zone', 'المنطقة الزمنية')}
                  required
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option value="" disabled>
                    {c('Choose a time zone', 'اختر المنطقة الزمنية')}
                  </option>
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                {proposal
                  ? c(
                      'Suggested from the nearest city. Verify the time zone, especially near borders.',
                      'اقتراح من أقرب مدينة. تحقّق من المنطقة الزمنية خصوصًا قرب الحدود.',
                    ) +
                    ' ' +
                    cityName(i18n, proposal)
                  : c('Choose the time zone at these coordinates.', 'اختر المنطقة الزمنية لهذه الإحداثيات.')}
              </small>
            </>
          )}
          <button className="primary">{t('location.useCoordinates')}</button>
        </form>
      )}
    </Dialog>
  );
}
