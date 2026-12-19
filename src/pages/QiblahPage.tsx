import styles from './Daily.module.css';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Page } from '@/components/Page';
import { QiblahCompass } from '@/components/QiblahCompass';
import { angleDelta, compassPoint, distanceToKaabaKm, qiblaBearing } from '@/domain/qibla';
import { useCompass } from '@/hooks/useCompass';
import { useKeepAwake } from '@/hooks/useDeviceFeatures';
import { useI18n } from '@/i18n';
import { formatLocation, formatNumber } from '@/i18n/format';
import { haptic } from '@/services/haptics';
import { useSavedLocation } from '@/stores/location';
import { settingsStore } from '@/stores/settings';
export default function QiblahPage() {
  const i = useI18n(),
    { t } = i,
    location = useSavedLocation(),
    compass = useCompass(location);
  useKeepAwake();
  const bearing = location ? qiblaBearing(location) : 0,
    distance = location ? distanceToKaabaKm(location) : 0;
  const status = window.alMuslimDesktop ? 'unavailable' : compass.status;
  const offset = status === 'active' && compass.heading !== null ? angleDelta(compass.heading, bearing) : null;
  const aligned = offset !== null && Math.abs(offset) <= 3;
  const was = useRef(false);
  useEffect(() => {
    if (aligned && !was.current && settingsStore.get().haptics) haptic('complete');
    was.current = aligned;
  }, [aligned]);
  const degrees = formatNumber(i, bearing, 1);
  return (
    <Page
      title={t('qiblah.title')}
      actions={location && <Link to="/settings?find=location">{formatLocation(i, location)}</Link>}
    >
      {!location ? (
        <Link to="/settings?find=location">{t('home.locationNeededTitle')}</Link>
      ) : distance < 0.3 ? (
        <p>{t('qiblah.atKaaba')}</p>
      ) : (
        <section className={'panel reading ' + styles.compass}>
          <div>
            <QiblahCompass
              bearing={bearing}
              rotation={offset === null ? null : compass.rotation}
              aligned={aligned}
              cardinal={i.dictionary.qiblah.cardinal}
              label={t('qiblah.compassLabel', { degrees })}
            />
          </div>
          <div className="stack">
            <h2>
              {t('qiblah.bearingValue', {
                degrees,
                direction: i.dictionary.qiblah.directions[compassPoint(bearing)],
              })}
            </h2>
            <p>{t('qiblah.distance', { km: formatNumber(i, distance) })}</p>
            {offset === null ? (
              <>
                <small>{t('qiblah.staticCaption')}</small>
                {status === 'needs-permission' ? (
                  <button onClick={compass.enable}>{t('qiblah.enableCompass')}</button>
                ) : (
                  <p>
                    {t(
                      status === 'denied'
                        ? 'qiblah.permissionDenied'
                        : status === 'starting'
                          ? 'qiblah.starting'
                          : 'qiblah.unavailableBody',
                    )}
                  </p>
                )}
              </>
            ) : (
              <>
                <p role="status">
                  {aligned
                    ? t('qiblah.facing')
                    : t(offset > 0 ? 'qiblah.turnRight' : 'qiblah.turnLeft', {
                        degrees: formatNumber(i, Math.abs(offset)),
                      })}
                </p>
                <p>
                  {compass.declination === null
                    ? t('qiblah.magneticOnly')
                    : t('qiblah.trueNorth', { degrees: formatNumber(i, compass.declination, 1) })}
                </p>
                {compass.tilted && <p role="alert">{t('qiblah.holdFlat')}</p>}
                <small>{t(compass.accuracy === 'low' ? 'qiblah.lowAccuracy' : 'qiblah.calibrate')}</small>
              </>
            )}
          </div>
        </section>
      )}
    </Page>
  );
}
